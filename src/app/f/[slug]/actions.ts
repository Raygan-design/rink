"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import {
  cleanQuestions, FILES_BUCKET, fileProblem, isEmpty, problemsFor, SLUG_OK,
  type Answer, type FileAnswer,
} from "@/lib/forms";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { emailNewAnswer } from "@/lib/form-alert";

export type SubmitResult =
  | { ok: true }
  | { ok: false; error?: string; errors?: Record<string, string>; closed?: boolean };

/**
 * A visitor sends a form. Nothing here trusts the browser: the form is read again, it must be open, every answer is
 * checked against its question, and only answers to real questions are kept. A hidden "contact_pref" box catches simple
 * bots. Fields: slug, answers (JSON), contact_pref (must be empty), and one file field per file question: "file:<question id>".
 */
export async function submitForm(formData: FormData): Promise<SubmitResult> {
  const slug = String(formData.get("slug") ?? "");
  if (!hasAdmin() || !SLUG_OK.test(slug)) return { ok: false, error: "This form isn’t available right now." };
  // a bot filled the hidden box: say thanks and keep nothing
  if (String(formData.get("contact_pref") ?? "")) return { ok: true };

  const admin = createAdmin();
  const { data: form } = await admin.from("forms").select("id,owner,title,status,questions,max_answers,close_on,one_per_person,notify_email").eq("slug", slug).maybeSingle();
  if (!form) return { ok: false, error: "This form isn’t available right now." };
  if (form.status !== "open") return { ok: false, closed: true };
  // closes on a day, or after a number of answers
  if (form.close_on && new Date().toISOString().slice(0, 10) > form.close_on) return { ok: false, closed: true };
  if (form.max_answers) {
    const { count } = await admin.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", form.id);
    if ((count ?? 0) >= form.max_answers) return { ok: false, closed: true };
  }
  // one answer for each person: this phone or browser remembers it already sent
  const sentKey = `rink_sent_${String(form.id).slice(0, 8)}`;
  if (form.one_per_person && (await cookies()).get(sentKey)) return { ok: false, error: "You have already sent this form. Thank you." };

  const questions = cleanQuestions(form.questions);
  let raw: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(String(formData.get("answers") ?? "{}"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
  } catch { return { ok: false, error: "Something went wrong. Please try again." }; }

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
    if (typeof v === "string") toCheck[q.id] = v.trim();
    else if (Array.isArray(v)) toCheck[q.id] = v.filter((x): x is string => typeof x === "string");
  }

  const errors = problemsFor(questions, toCheck);
  for (const { id, file } of files) {
    const p = fileProblem(file);
    if (p) errors[id] = p;
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  for (const q of questions) {
    const v = toCheck[q.id];
    if (q.type !== "file" && !isEmpty(v)) answers[q.id] = v as Answer;
  }

  // save the files first; if the answers fail to save, take the files back out
  const saved: string[] = [];
  for (const { id, file } of files) {
    const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+/, "").slice(-80) || "file";
    const path = `${form.id}/${randomUUID()}-${safe}`;
    const { error } = await admin.storage.from(FILES_BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
    if (error) {
      if (saved.length) await admin.storage.from(FILES_BUCKET).remove(saved);
      return { ok: false, error: "We couldn’t save your file. Please try again." };
    }
    saved.push(path);
    answers[id] = { name: file.name.slice(0, 120), path, size: file.size } satisfies FileAnswer;
  }

  if (!Object.keys(answers).length) return { ok: false, error: "Please answer at least one question." };

  const { error } = await admin.from("form_responses").insert({ form_id: form.id, answers });
  if (error) {
    if (saved.length) await admin.storage.from(FILES_BUCKET).remove(saved);
    if (error.message.includes("rate_limit")) return { ok: false, error: "Lots of answers are coming in at once. Please wait a moment and send again." };
    return { ok: false, error: "We couldn’t send that. Please try again." };
  }
  if (form.notify_email !== false) await alertOwner(admin, form, questions, answers);
  if (form.one_per_person) (await cookies()).set(sentKey, "1", { maxAge: 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax", path: "/" });
  return { ok: true };
}

/**
 * Emails the owner about a new answer. Never throws: the visitor's answer is already saved. To stop one busy form
 * flooding an inbox, nothing is sent once 10 answers have come in within the last hour (the answers are all still in the dashboard).
 */
async function alertOwner(admin: ReturnType<typeof createAdmin>, form: { id: string; owner: string; title: string }, questions: ReturnType<typeof cleanQuestions>, answers: Record<string, Answer>) {
  try {
    const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
    const [{ count: recent }, { count: total }] = await Promise.all([
      admin.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", form.id).gte("created_at", hourAgo),
      admin.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", form.id),
    ]);
    if ((recent ?? 0) > 10) return;
    const { data } = await admin.auth.admin.getUserById(form.owner);
    emailNewAnswer({ to: data.user?.email, formId: form.id, title: form.title, questions, answers, total: total ?? 1 });
  } catch (e) {
    console.error("[form alert] skipped", e);
  }
}
