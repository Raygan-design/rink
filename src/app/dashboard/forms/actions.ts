"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  cleanLook, cleanQuestions, FILES_BUCKET, FORM_SELECT, missingForms, NOT_SWITCHED_ON, questionsFromTemplate, shapeForm, slugify, slugProblem, templateByKey,
  type FileAnswer, type FormLook, type FormStatus, type Question,
} from "@/lib/forms";
import { withDone } from "@/lib/done";
import { requirePage } from "@/lib/session";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { randomSlug } from "@/lib/utils";

// A "use server" file may only export async functions. Constants live in src/lib/forms.ts.

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
// the whole dashboard: the number beside Forms and the bell count answers too
const touch = () => revalidatePath("/dashboard", "layout");

function friendly(message: string) {
  if (missingForms(message)) return NOT_SWITCHED_ON;
  if (message.includes("rate_limit:forms")) return "You’re making forms very quickly. Please wait a little and try again.";
  if (message.includes("forms_slug_key")) return "Someone already uses that link name. Try another.";
  return message;
}

/** Makes a form from a template and opens it. Fields: template, title, slug (optional). */
export async function createForm(formData: FormData) {
  const { supabase, user } = await requirePage();
  const t = templateByKey(String(formData.get("template") ?? "blank"));
  const title = (String(formData.get("title") ?? "").trim() || t.title).slice(0, 80);
  const wanted = slugify(String(formData.get("slug") ?? "") || title);
  let slug = wanted.length >= 3 ? wanted : `form-${randomSlug(5)}`;
  // a name that is taken or reserved gets a short ending rather than an error
  for (let i = 0; i < 4; i++) {
    const { data: clash } = await supabase.from("forms").select("id").eq("slug", slug).maybeSingle();
    if (!clash && !slugProblem(slug)) break;
    slug = `${wanted.slice(0, 33) || "form"}-${randomSlug(4)}`;
  }
  const { data, error } = await supabase.from("forms").insert({
    owner: user.id, slug, title, template: t.key, questions: questionsFromTemplate(t.key),
    description: "", look: { follow: true },
  }).select("id").single();
  if (error || !data) redirect(`/dashboard/forms?error=${encodeURIComponent(friendly(error?.message ?? "Couldn’t make that form."))}`);
  touch();
  redirect(`/dashboard/forms/${data.id}`);
}

export interface FormPatch {
  title?: string;
  description?: string;
  slug?: string;
  status?: FormStatus;
  max_answers?: number | null;
  close_on?: string | null;
  one_per_person?: boolean;
  questions?: Question[];
  look?: FormLook;
  button_label?: string;
  thank_you?: string;
  closed_message?: string;
}

/** Saves what changed. Quiet: the builder calls this as people type. */
export async function saveForm(id: string, patch: FormPatch): Promise<Result<{ slug?: string }>> {
  const { supabase } = await requirePage();
  const row: Record<string, unknown> = {};
  if (patch.title !== undefined) row.title = patch.title.trim().slice(0, 80) || "Untitled form";
  if (patch.description !== undefined) row.description = patch.description.slice(0, 400);
  if (patch.button_label !== undefined) row.button_label = patch.button_label.trim().slice(0, 30) || "Send";
  if (patch.thank_you !== undefined) row.thank_you = patch.thank_you.trim().slice(0, 300) || "Thank you. Your answers are in.";
  if (patch.closed_message !== undefined) row.closed_message = patch.closed_message.trim().slice(0, 300) || "This form is not taking answers right now.";
  if (patch.status === "draft" || patch.status === "open" || patch.status === "closed") row.status = patch.status;
  if (patch.max_answers !== undefined) row.max_answers = patch.max_answers === null ? null : Math.min(1_000_000, Math.max(1, Math.round(Number(patch.max_answers)) || 1));
  if (patch.close_on !== undefined) row.close_on = patch.close_on && /^\d{4}-\d{2}-\d{2}$/.test(patch.close_on) ? patch.close_on : null;
  if (patch.one_per_person !== undefined) row.one_per_person = patch.one_per_person === true;
  if (patch.questions !== undefined) row.questions = cleanQuestions(patch.questions);
  if (patch.look !== undefined) row.look = cleanLook(patch.look);
  if (patch.slug !== undefined) {
    const slug = slugify(patch.slug);
    const problem = slugProblem(slug);
    if (problem) return fail(problem);
    row.slug = slug;
  }
  if (!Object.keys(row).length) return { ok: true };
  const { error } = await supabase.from("forms").update(row).eq("id", id);
  if (error) return fail(friendly(error.message));
  touch();
  return { ok: true, slug: row.slug as string | undefined };
}

export async function setFormStatus(id: string, status: FormStatus): Promise<Result> {
  const r = await saveForm(id, { status });
  return r.ok ? { ok: true } : r;
}

export async function duplicateForm(id: string) {
  const { supabase, user } = await requirePage();
  const { data } = await supabase.from("forms").select(FORM_SELECT).eq("id", id).maybeSingle();
  if (!data) redirect("/dashboard/forms?error=" + encodeURIComponent("That form is gone."));
  const f = shapeForm(data as Record<string, unknown>);
  const { data: copy, error } = await supabase.from("forms").insert({
    owner: user.id, slug: `${f.slug.slice(0, 34)}-${randomSlug(4)}`, title: `${f.title} copy`.slice(0, 80), description: f.description,
    questions: f.questions, look: f.look, button_label: f.button_label, thank_you: f.thank_you, closed_message: f.closed_message, template: f.template,
    max_answers: f.max_answers, close_on: f.close_on, one_per_person: f.one_per_person, status: "draft",
  }).select("id").single();
  if (error || !copy) redirect(`/dashboard/forms?error=${encodeURIComponent(friendly(error?.message ?? "Couldn’t copy that form."))}`);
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
  const { data: rows } = await supabase.from("form_responses").select("answers").eq("form_id", id).limit(5000);
  const { error } = await supabase.from("forms").delete().eq("id", id);
  if (error) redirect(`/dashboard/forms?error=${encodeURIComponent(friendly(error.message))}`);
  await removeFiles(filesIn((rows ?? []).map((r) => r.answers as Record<string, unknown>)));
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
  const { error } = await supabase.from("form_responses").update({ read_at: read ? new Date().toISOString() : null }).in("id", ids.slice(0, 500));
  if (error) return fail(friendly(error.message));
  touch();
  return { ok: true };
}

export async function deleteResponses(ids: string[]): Promise<Result> {
  const { supabase } = await requirePage();
  if (!ids.length) return { ok: true };
  const list = ids.slice(0, 500);
  const { data: rows } = await supabase.from("form_responses").select("answers").in("id", list);
  const { error } = await supabase.from("form_responses").delete().in("id", list);
  if (error) return fail(friendly(error.message));
  await removeFiles(filesIn((rows ?? []).map((r) => r.answers as Record<string, unknown>)));
  touch();
  return { ok: true };
}
