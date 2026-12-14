"use server";

import { isPendingDeletion } from "@/lib/pending-deletion";
import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import {
  bytesMatch, cleanQuestions, pastCloseDay, plainNumber, FILES_BUCKET, fileProblem, isEmpty, safeFileName, storedType, problemsFor, SLUG_OK, TEXT_CEILING,
  type Answer, type FileAnswer,
} from "@/lib/forms";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { alertKind, emailMoreAnswers, emailNewAnswer } from "@/lib/form-alert";
import { networkBlockId, requestMeta } from "@/lib/track";
import { verifyCaptcha } from "@/lib/recaptcha";

export type SubmitResult =
  | { ok: true }
  | { ok: false; error?: string; errors?: Record<string, string>; closed?: boolean };

/**
 * A visitor sends a form. Nothing here trusts the browser: the form is read again, it must be open, every answer is
 * checked against its question, and only answers to real questions are kept. A hidden "contact_pref" box catches simple
 * bots. Fields: slug, answers (JSON), contact_pref (must be empty), and one file field per file question: "file:<question id>".
 */
export async function submitForm(formData: FormData): Promise<SubmitResult> {
  // links don't care about capitals: /f/Mini-Sessions is /f/mini-sessions
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  if (!hasAdmin() || !SLUG_OK.test(slug)) return { ok: false, error: "This form isn’t available right now." };
  // a bot filled the hidden box: say thanks and keep nothing
  if (String(formData.get("contact_pref") ?? "")) return { ok: true };

  // invisible Google check (only when both reCAPTCHA keys are set; without them forms work as before and the server logs a warning)
  const hdrs = await headers();
  const ip = (hdrs.get("x-forwarded-for") ?? "").split(",")[0].trim() || undefined;
  if (process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY) {
    const human = await verifyCaptcha(String(formData.get("captcha") ?? ""), "form_submit", ip);
    if (!human.ok) return { ok: false, error: human.reason === "missing" ? "We couldn’t check that you’re a person. Reload the page and try again." : "That looked like an automatic request. Please try again." };
  } else await verifyCaptcha("", "form_submit"); // no site key: nothing to check, but this logs the missing-key warning once

  const admin = createAdmin();
  const { data: form } = await admin.from("forms").select("id,owner,title,status,questions,max_answers,close_on,one_per_person,notify_email").eq("slug", slug).maybeSingle();
  if (!form || (await isPendingDeletion(admin, form.owner as string))) return { ok: false, error: "This form isn’t available right now." };
  if (form.status !== "open") return { ok: false, closed: true };
  // closes on a day, or after a number of answers
  if (pastCloseDay(form.close_on)) return { ok: false, closed: true };
  if (form.max_answers) {
    const { count } = await admin.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", form.id);
    if ((count ?? 0) >= form.max_answers) return { ok: false, closed: true };
  }
  // one answer for each person: this browser remembers it already sent (checked before any file is saved)
  const sentKey = `rink_sent_${String(form.id).slice(0, 8)}`;
  if (form.one_per_person && (await cookies()).get(sentKey)) return { ok: false, error: "You have already sent this form from this browser. Thank you." };

  const questions = cleanQuestions(form.questions);
  let raw: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(String(formData.get("answers") ?? "{}"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
  } catch { return { ok: false, error: "We couldn’t send your answers because of a problem on our side. Please try again in a moment." }; }

  const answers: Record<string, Answer> = {};
  const toCheck: Record<string, unknown> = {};
  const files: { id: string; file: File }[] = [];
  for (const q of questions) {
    if (q.type === "file") {
      const f = formData.get(`file:${q.id}`);
      if (f instanceof File && f.size > 0) { files.push({ id: q.id, file: f }); toCheck[q.id] = { name: f.name, path: "", size: f.size }; }
      continue;
    }
    const v = raw[q.id];
    // only tick boxes may send a list; everything else is one piece of text, never more than 3,000 letters
    if (typeof v === "string") toCheck[q.id] = q.type === "number" ? plainNumber(v) : v.trim().slice(0, TEXT_CEILING + 1);
    else if (q.type === "ticks" && Array.isArray(v)) toCheck[q.id] = v.filter((x): x is string => typeof x === "string").slice(0, 60);
  }

  const errors = problemsFor(questions, toCheck);
  for (const { id, file } of files) {
    const p = fileProblem(file);
    if (p) { errors[id] = p; continue; }
    // the first bytes must match the ending: a program or web page renamed "photo.jpg" is refused
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!bytesMatch(file.name, head)) errors[id] = "That file doesn’t look like a real picture, PDF or Word document. Choose another one.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  for (const q of questions) {
    const v = toCheck[q.id];
    if (q.type !== "file" && !isEmpty(v)) answers[q.id] = v as Answer;
  }

  // ask the database whether this form can take an answer from this visitor BEFORE uploading anything big
  const visitor = requestMeta(hdrs).visitor_hash;
  // the network (/24 or /64) as a second hourly limit: changing the browser name does not get around it
  const net = networkBlockId(hdrs);
  // the code for this send (made by the form page): a repeat of the same code saves nothing more
  const rawSubmission = String(formData.get("submission_id") ?? "");
  const submission = /^[a-f0-9-]{16,64}$/i.test(rawSubmission) ? rawSubmission.toLowerCase() : null;
  const gone = (e: { code?: string; message: string }) => e.code === "PGRST202" || e.code === "42883" || /could not find the function/i.test(e.message);
  if (files.length) {
    // (the longer call needs migration 0050; until it is run the older one is used)
    const first = await admin.rpc("form_gate", { p_form: form.id, p_visitor: visitor, p_net: net });
    const gate = first.error && gone(first.error) ? (await admin.rpc("form_gate", { p_form: form.id, p_visitor: visitor })).data : first.data;
    if (gate === "busy") return { ok: false, error: "A lot of answers were sent from this connection in the last hour. Please try again a little later." };
    if (gate === "closed" || gate === "missing") return { ok: false, closed: true };
  }

  // save the files first; if the answers fail to save, take the files back out
  const saved: string[] = [];
  for (const { id, file } of files) {
    const safe = safeFileName(file.name);
    const path = `${form.id}/${randomUUID()}-${safe}`;
    const { error } = await admin.storage.from(FILES_BUCKET).upload(path, file, { contentType: storedType(file.name), upsert: false });
    if (error) {
      if (saved.length) await admin.storage.from(FILES_BUCKET).remove(saved);
      return { ok: false, error: "We couldn’t save your file. Please try again." };
    }
    saved.push(path);
    answers[id] = { name: safe.slice(0, 120), path, size: file.size } satisfies FileAnswer;
  }

  if (!Object.keys(answers).length) return { ok: false, error: "Please answer at least one question." };

  // Save in one locked step (migration 0029): it re-checks open / full / closing day and one visitor's hourly limit
  // while holding the form, so many people pressing Send at once cannot go past "max answers".
  const undo = async () => { if (saved.length) await admin.storage.from(FILES_BUCKET).remove(saved); };
  let saveCall = await admin.rpc("form_submit", { p_form: form.id, p_visitor: visitor, p_answers: answers, p_submission: submission, p_net: net });
  // migration 0050 not run yet: the older save (no repeat check, no network limit)
  if (saveCall.error && gone(saveCall.error)) saveCall = await admin.rpc("form_submit", { p_form: form.id, p_visitor: visitor, p_answers: answers });
  const { data: res, error: rpcError } = saveCall;
  let recent: number | undefined;
  let total: number | undefined;
  let duplicate = false;
  if (rpcError && gone(rpcError)) {
    // migration 0029 isn't installed yet: the older, unlocked save
    const { error } = await admin.from("form_responses").insert({ form_id: form.id, answers });
    if (error) {
      await undo();
      if (error.message.includes("rate_limit")) return { ok: false, error: "Lots of answers are coming in at once. Please wait a moment and send again." };
      return { ok: false, error: "We couldn’t send that. Please try again." };
    }
  } else if (rpcError) {
    await undo();
    if (rpcError.message.includes("rate_limit")) return { ok: false, error: "Lots of answers are coming in at once. Please wait a moment and send again." };
    return { ok: false, error: "We couldn’t send that. Please try again." };
  } else {
    const r = (res ?? {}) as { status?: string; recent?: number; total?: number; duplicate?: boolean };
    duplicate = r.duplicate === true;
    if (r.status !== "ok") {
      await undo();
      if (r.status === "busy") return { ok: false, error: "A lot of answers were sent from this connection in the last hour. Please try again a little later." };
      return { ok: false, closed: true };
    }
    recent = r.recent; total = r.total;
  }
  // a repeat of a send that was already saved: the person sees thanks, but the owner is not emailed twice and nothing is added
  if (duplicate) await undo();
  if (form.notify_email !== false && !duplicate) await alertOwner(admin, form, questions, answers, recent, total);
  if (form.one_per_person) (await cookies()).set(sentKey, "1", { maxAge: 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax", path: "/" });
  return { ok: true };
}

/**
 * Emails the owner about a new answer. Never throws: the visitor's answer is already saved. To stop one busy form
 * flooding an inbox, the 11th answer within an hour sends one "More answers are coming in" email instead, and
 * nothing more is sent until that hour calms down (the answers are all still in the dashboard).
 */
async function alertOwner(admin: ReturnType<typeof createAdmin>, form: { id: string; owner: string; title: string }, questions: ReturnType<typeof cleanQuestions>, answers: Record<string, Answer>, knownRecent?: number, knownTotal?: number) {
  try {
    let recent = knownRecent, total = knownTotal;
    if (recent === undefined || total === undefined) {
      const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
      const [r, t] = await Promise.all([
        admin.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", form.id).gte("created_at", hourAgo),
        admin.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", form.id),
      ]);
      recent = r.count ?? 0; total = t.count ?? 1;
    }
    const kind = alertKind(recent);
    if (kind === "none") return;
    const { data } = await admin.auth.admin.getUserById(form.owner);
    if (kind === "more") emailMoreAnswers({ to: data.user?.email, formId: form.id, title: form.title, total });
    else emailNewAnswer({ to: data.user?.email, formId: form.id, title: form.title, questions, answers, total });
  } catch (e) {
    console.error("[form alert] skipped", e);
  }
}
