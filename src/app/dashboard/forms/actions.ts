"use server";

import { plainError } from "@/lib/failed";
import { clipRich } from "@/lib/rich-link";
import { trackServer } from "@/lib/posthog-server";
import { planLimitMessage } from "@/lib/plan-limits";
import { createBlockedMessage, sendBlockedMessage } from "@/lib/plan-switch-server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  cleanLook, cleanQuestions, FILES_BUCKET, FORM_SELECT, missingForms, NOT_SWITCHED_ON, questionsFromTemplate, shapeForm, slugify, slugProblem, templateByKey,
  type FileAnswer, type FormLook, type FormStatus, type Question,
} from "@/lib/forms";
import { withDone } from "@/lib/done";
import { requirePage } from "@/lib/session";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { newFormSlug } from "@/lib/form-link";
import { removeFormFiles } from "@/lib/form-files";
import { emailPref } from "@/lib/email-prefs";

// A "use server" file may only export async functions. Constants live in src/lib/forms.ts.

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; conflict?: boolean };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
// the whole dashboard: the number beside Forms and the bell count answers too
const touch = () => revalidatePath("/dashboard", "layout");

function friendly(message: string) {
  const planMsg = planLimitMessage(message);
  if (planMsg) return planMsg;
  if (missingForms(message)) return NOT_SWITCHED_ON;
  if (message.includes("rate_limit:forms")) return "You’re making forms very quickly. Please wait a little and try again.";
  if (message.includes("forms_slug_key")) return "Someone already uses that link name. Try another.";
  return plainError(message);
}

/**
 * Adds a form row with a link Rink makes. The name never decides the link, so it can never fail because of a
 * name; on the very rare chance two forms get the same link, it just tries a new one.
 */
async function insertWithLink(supabase: Awaited<ReturnType<typeof requirePage>>["supabase"], row: Record<string, unknown>) {
  let last: { message: string } | null = null;
  for (let i = 0; i < 6; i++) {
    const { data, error } = await supabase.from("forms").insert({ ...row, slug: newFormSlug() }).select("id").single();
    if (data) return { id: data.id as string, error: null };
    last = error;
    if (!error?.message.includes("forms_slug_key")) break;
  }
  return { id: null, error: last };
}

/** Makes a form from a template and opens it. Fields: template, title. The link is made for them. */
export async function createForm(formData: FormData) {
  const { supabase, user, page } = await requirePage();
  const blocked = await createBlockedMessage(supabase, user.id, "forms");
  if (blocked) redirect(`/dashboard/forms?error=${encodeURIComponent(blocked)}`);
  const t = templateByKey(String(formData.get("template") ?? "blank"));
  const title = (String(formData.get("title") ?? "").trim() || t.title).slice(0, 80);
  const made = await insertWithLink(supabase, {
    owner: user.id, title, template: t.key, questions: questionsFromTemplate(t.key),
    description: "", look: { follow: true },
    // a new form starts as a draft: it uses a slot the first time it is PUBLISHED, so drafts cost nothing (Starter: 4 published per cycle)
    status: "draft",
    // Settings → Notifications: "New answers" off means new forms start with the email switch off
    notify_email: emailPref(page.email_prefs, "form_answers"),
  });
  if (!made.id) redirect(`/dashboard/forms?error=${encodeURIComponent(friendly(made.error?.message ?? "Couldn’t make that form."))}`);
  touch();
  trackServer(user.id, "form_created");
  redirect(`/dashboard/forms/${made.id}`);
}

export interface FormPatch {
  title?: string;
  description?: string;
  slug?: string;
  status?: FormStatus;
  max_answers?: number | null;
  close_on?: string | null;
  one_per_person?: boolean;
  notify_email?: boolean;
  questions?: Question[];
  look?: FormLook;
  button_label?: string;
  thank_you?: string;
  closed_message?: string;
}

/**
 * Saves what changed. Quiet: the builder calls this as people type.
 * `expectedUpdatedAt` is when the form was last saved as this window knows it. If the stored form changed since
 * (another window or phone saved it), nothing is written and `conflict` comes back, so one window never quietly
 * overwrites another. It only says ok when a row was really changed.
 */
export async function saveForm(id: string, patch: FormPatch, expectedUpdatedAt?: string): Promise<Result<{ slug?: string; updatedAt?: string }>> {
  const { supabase, user } = await requirePage();
  const row: Record<string, unknown> = {};
  if (patch.title !== undefined) row.title = patch.title.trim().slice(0, 80) || "Untitled form";
  if (patch.description !== undefined) row.description = clipRich(patch.description, 400);
  if (patch.button_label !== undefined) row.button_label = patch.button_label.trim().slice(0, 30) || "Send";
  if (patch.thank_you !== undefined) row.thank_you = clipRich(patch.thank_you.trim(), 300) || "Thank you. Your answers are in.";
  if (patch.closed_message !== undefined) row.closed_message = clipRich(patch.closed_message.trim(), 300) || "This form is not taking answers right now.";
  if (patch.status === "draft" || patch.status === "open" || patch.status === "closed") row.status = patch.status;
  else if (patch.status !== undefined) return fail("We couldn’t change the form’s status. Refresh the page and try again.");
  if (patch.max_answers !== undefined) {
    const n = patch.max_answers === null ? null : Math.round(Number(patch.max_answers));
    // no number, zero or less means no limit
    row.max_answers = n === null || !Number.isFinite(n) || n < 1 ? null : Math.min(1_000_000, n);
  }
  if (patch.close_on !== undefined) row.close_on = patch.close_on && /^\d{4}-\d{2}-\d{2}$/.test(patch.close_on) && new Date(`${patch.close_on}T00:00:00Z`).toISOString().slice(0, 10) === patch.close_on && patch.close_on >= "1900-01-01" && patch.close_on <= "2100-12-31" ? patch.close_on : null;
  if (patch.one_per_person !== undefined) row.one_per_person = patch.one_per_person === true;
  if (patch.notify_email !== undefined) row.notify_email = patch.notify_email === true;
  // a question with no words (or only spaces) goes live as "Untitled question", never as a blank line
  if (patch.questions !== undefined) row.questions = cleanQuestions(patch.questions).map((q) => ({ ...q, label: q.label.trim() || "Untitled question" }));
  if (patch.look !== undefined) row.look = cleanLook(patch.look);
  if (patch.slug !== undefined) {
    const slug = slugify(patch.slug);
    const problem = slugProblem(slug);
    if (problem) return fail(problem);
    row.slug = slug;
  }
  if (!Object.keys(row).length) return { ok: true };
  // publishing a form for the first time uses a slot of this cycle; closing, reopening and editing never do
  if (row.status === "open") {
    const { data: cur } = await supabase.from("forms").select("status, counted_at").eq("id", id).maybeSingle();
    const c = cur as { status?: string; counted_at?: string | null } | null;
    if (c && c.status !== "open") {
      const blocked = await sendBlockedMessage(supabase, user.id, "forms", Boolean(c.counted_at) || c.status === "closed");
      if (blocked) return fail(blocked);
    }
  }
  let q = supabase.from("forms").update(row).eq("id", id);
  if (expectedUpdatedAt) q = q.eq("updated_at", expectedUpdatedAt);
  const { data, error } = await q.select("id,updated_at");
  if (error) return fail(friendly(error.message));
  if (!data?.length) {
    // nothing was changed: either the form is gone, or someone saved it after this window loaded it
    const { data: still } = await supabase.from("forms").select("id").eq("id", id).maybeSingle();
    if (!still) return fail("This form is gone. It may have been deleted in another window.");
    return { ok: false, conflict: true, error: "This form was changed in another window. Reload to see the latest." };
  }
  touch();
  return { ok: true, slug: row.slug as string | undefined, updatedAt: data[0].updated_at as string };
}

export async function setFormStatus(id: string, status: FormStatus): Promise<Result> {
  const r = await saveForm(id, { status });
  return r.ok ? { ok: true } : r;
}

export async function duplicateForm(id: string) {
  const { supabase, user } = await requirePage();
  const { data } = await supabase.from("forms").select(FORM_SELECT).eq("id", id).maybeSingle();
  if (!data) redirect("/dashboard/forms?error=" + encodeURIComponent("That form is gone."));
  const blocked = await createBlockedMessage(supabase, user.id, "forms");
  if (blocked) redirect(`/dashboard/forms?error=${encodeURIComponent(blocked)}`);
  const f = shapeForm(data as Record<string, unknown>);
  const copy = await insertWithLink(supabase, {
    owner: user.id, title: `${f.title} copy`.slice(0, 80), description: f.description,
    questions: f.questions, look: f.look, button_label: f.button_label, thank_you: f.thank_you, closed_message: f.closed_message, template: f.template,
    max_answers: f.max_answers, close_on: f.close_on, one_per_person: f.one_per_person, notify_email: f.notify_email,
    // a copy starts as a draft, never straight to open: nobody can fill it in until the owner switches it on
    status: "draft",
  });
  if (!copy.id) redirect(`/dashboard/forms?error=${encodeURIComponent(friendly(copy.error?.message ?? "Couldn’t copy that form."))}`);
  touch();
  redirect(withDone(`/dashboard/forms/${copy.id}`, "form-copied"));
}

/** Removes the files people attached, which live outside the database. Best effort: the answers go either way. */
async function removeFiles(paths: string[]) {
  if (!paths.length || !hasAdmin()) return;
  try { await createAdmin().storage.from(FILES_BUCKET).remove(paths); } catch { /* the files are private and can be cleaned up later */ }
}
const filesIn = (answers: Record<string, unknown>[]) =>
  answers.flatMap((a) => Object.values(a)).filter((v): v is FileAnswer => Boolean(v) && typeof v === "object" && !Array.isArray(v) && "path" in (v as object)).map((v) => v.path);

export async function deleteForm(id: string) {
  const { supabase } = await requirePage();
  const { data: gone, error } = await supabase.from("forms").delete().eq("id", id).select("id");
  if (error) redirect(`/dashboard/forms?error=${encodeURIComponent(friendly(error.message))}`);
  // nothing was deleted: not this person's form (or already gone). Their files must stay.
  if (!gone?.length) redirect("/dashboard/forms?error=" + encodeURIComponent("That form is gone."));
  // every file people attached to this form, however many answers it had (best effort: the form is gone either way)
  if (hasAdmin()) { try { await removeFormFiles(createAdmin(), id); } catch { /* the files are private and can be cleaned up later */ } }
  // cards on the page that showed this form have nothing to open any more
  const { data: cards } = await supabase.from("blocks").select("id").eq("kind", "form").eq("data->>form_id", id);
  if (cards?.length) await supabase.from("blocks").delete().in("id", cards.map((c) => c.id as string));
  touch();
  revalidatePath("/dashboard/editor");
  redirect(withDone("/dashboard/forms", "form-deleted"));
}

// ───────────────────────── answers
export async function markResponses(ids: string[], read: boolean): Promise<Result> {
  const { supabase } = await requirePage();
  if (!ids.length) return { ok: true };
  for (let i = 0; i < ids.length; i += 500) {
    const { error } = await supabase.from("form_responses").update({ read_at: read ? new Date().toISOString() : null }).in("id", ids.slice(i, i + 500));
    if (error) return fail(friendly(error.message));
  }
  touch();
  return { ok: true };
}

export async function deleteResponses(ids: string[]): Promise<Result> {
  const { supabase } = await requirePage();
  if (!ids.length) return { ok: true };
  for (let i = 0; i < ids.length; i += 500) {
    const list = ids.slice(i, i + 500);
    const { data: rows } = await supabase.from("form_responses").select("answers").in("id", list);
    const { error } = await supabase.from("form_responses").delete().in("id", list);
    if (error) return fail(friendly(error.message));
    await removeFiles(filesIn((rows ?? []).map((r) => r.answers as Record<string, unknown>)));
  }
  touch();
  return { ok: true };
}

/** How many answers a form has in all (the inbox only loads the newest 2,000). */
export async function countResponses(formId: string): Promise<Result<{ total: number; unread: number }>> {
  const { supabase } = await requirePage();
  const [all, fresh] = await Promise.all([
    supabase.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", formId),
    supabase.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", formId).is("read_at", null),
  ]);
  if (all.error) return fail(friendly(all.error.message));
  return { ok: true, total: all.count ?? 0, unread: fresh.count ?? 0 };
}

/**
 * Marks or deletes every answer of a form under one filter (All, New or Done), including the ones past the newest
 * 2,000 the inbox shows. Deleting also removes the files people attached to those answers.
 */
export async function bulkResponses(formId: string, op: "done" | "new" | "delete", which: "all" | "new" | "done"): Promise<Result<{ count: number }>> {
  const { supabase } = await requirePage();
  // New = never opened (no read time), Done = opened; All = both
  const only = <Q extends { filter: (column: string, operator: string, value: unknown) => Q }>(q: Q): Q =>
    which === "all" ? q : q.filter("read_at", which === "new" ? "is" : "not.is", null);
  if (op !== "delete") {
    const { data, error } = await only(supabase.from("form_responses").update({ read_at: op === "done" ? new Date().toISOString() : null }).eq("form_id", formId)).select("id");
    if (error) return fail(friendly(error.message));
    touch();
    return { ok: true, count: data?.length ?? 0 };
  }
  // the files first, a thousand answers at a time, so none are left behind in storage
  const paths: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await only(supabase.from("form_responses").select("answers").eq("form_id", formId)).order("created_at").range(from, from + 999);
    if (error) return fail(friendly(error.message));
    paths.push(...filesIn((data ?? []).map((r) => r.answers as Record<string, unknown>)));
    if (!data || data.length < 1000) break;
  }
  const { data, error } = await only(supabase.from("form_responses").delete().eq("form_id", formId)).select("id");
  if (error) return fail(friendly(error.message));
  for (let i = 0; i < paths.length; i += 1000) await removeFiles(paths.slice(i, i + 1000));
  touch();
  return { ok: true, count: data?.length ?? 0 };
}

/** Closes (or reopens) several forms from the list at once. Drafts stay drafts. */
export async function setFormsStatus(ids: string[], status: "open" | "closed"): Promise<Result<{ count: number }>> {
  const { supabase } = await requirePage();
  const list = ids.filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 200);
  if (!list.length) return { ok: true, count: 0 };
  const { data, error } = await supabase.from("forms").update({ status }).in("id", list).neq("status", "draft").select("id");
  if (error) return fail(friendly(error.message));
  touch();
  return { ok: true, count: data?.length ?? 0 };
}

/** Deletes several forms from the list at once, with their answers, files and page cards (like deleteForm, without leaving the page). */
export async function deleteForms(ids: string[]): Promise<Result<{ count: number }>> {
  const { supabase } = await requirePage();
  const list = ids.filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 200);
  if (!list.length) return { ok: true, count: 0 };
  const { data, error } = await supabase.from("forms").delete().in("id", list).select("id");
  if (error) return fail(friendly(error.message));
  const gone = (data ?? []).map((r) => r.id as string);
  if (hasAdmin()) for (const id of gone) { try { await removeFormFiles(createAdmin(), id); } catch { /* cleaned up later */ } }
  for (const id of gone) {
    const { data: cards } = await supabase.from("blocks").select("id").eq("kind", "form").eq("data->>form_id", id);
    if (cards?.length) await supabase.from("blocks").delete().in("id", cards.map((c) => c.id as string));
  }
  touch();
  revalidatePath("/dashboard/editor");
  return { ok: true, count: gone.length };
}
