import type { SupabaseClient } from "@supabase/supabase-js";
import { readAllRows } from "@/lib/page-all";
import { FORM_SELECT, type FormStatus, missingForms, NOT_SWITCHED_ON, shapeForm, type FormRow, type ResponseRow } from "@/lib/forms";

export interface FormListItem extends FormRow { answers: number; unread: number; last: string | null; onPage: boolean }

/**
 * Every form of the signed-in owner (newest first) with how many answers it has and how many are still unread.
 * The numbers are counted by the database (three small questions per form), so they stay right however many
 * answers there are; nothing is capped.
 */
export async function loadForms(supabase: SupabaseClient): Promise<{ forms: FormListItem[]; notice: string | null; error?: string }> {
  const [f, b, over] = await Promise.all([
    // read 1,000 at a time so a long list is never cut quietly
    readAllRows<Record<string, unknown>>((from, to) => supabase.from("forms").select(FORM_SELECT).order("created_at", { ascending: false }).order("id").range(from, to) as unknown as PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string } | null }>, 20_000)
      .then((r) => ({ data: r.data, error: r.error })),
    supabase.from("blocks").select("data").eq("kind", "form"),
    // every form's counts in one grouped call (migration 0046); the old way, one set of questions per form, is the fallback below
    supabase.rpc("forms_overview"),
  ]);
  const onPage = new Set((b.data ?? []).map((x) => (x.data as Record<string, string> | null)?.form_id).filter(Boolean));
  if (f.error) return { forms: [], notice: missingForms(f.error.message) ? NOT_SWITCHED_ON : null, error: missingForms(f.error.message) ? undefined : f.error.message };
  const rows = f.data ?? [];
  const byForm = over.error ? null : new Map(((over.data ?? []) as { form_id: string; answers: number | string; unread: number | string; last_at: string | null }[]).map((r) => [r.form_id, r]));
  const stats = byForm
    ? rows.map((row) => {
        const r = byForm.get(row.id as string);
        return { err: undefined as string | undefined, answers: Number(r?.answers ?? 0), unread: Number(r?.unread ?? 0), last: r?.last_at ?? null };
      })
    : await Promise.all(rows.map(async (row) => {
        const id = row.id as string;
        const [all, fresh, last] = await Promise.all([
          supabase.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", id),
          supabase.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", id).is("read_at", null),
          supabase.from("form_responses").select("created_at").eq("form_id", id).order("created_at", { ascending: false }).limit(1),
        ]);
        const err = all.error?.message;
        return { err, answers: all.count ?? 0, unread: fresh.count ?? 0, last: (last.data?.[0]?.created_at as string | undefined) ?? null };
      }));
  const err = stats.find((s) => s.err)?.err;
  if (err) return { forms: [], notice: missingForms(err) ? NOT_SWITCHED_ON : null, error: missingForms(err) ? undefined : err };
  return {
    forms: rows.map((row, i) => ({ ...shapeForm(row as Record<string, unknown>), answers: stats[i].answers, unread: stats[i].unread, last: stats[i].last, onPage: onPage.has(row.id as string) })),
    notice: null,
  };
}

export async function loadForm(supabase: SupabaseClient, id: string): Promise<FormRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabase.from("forms").select(FORM_SELECT).eq("id", id).maybeSingle();
  return data ? shapeForm(data as Record<string, unknown>) : null;
}

export async function loadResponses(supabase: SupabaseClient, formId: string, limit = 2000): Promise<ResponseRow[]> {
  return (await loadResponsesPaged(supabase, formId, limit)).rows;
}

/**
 * The newest answers of a form, read 1,000 at a time (the database never gives more than that in one go, whatever
 * limit is asked for), up to `limit`. `capped` is true when older answers were left behind.
 */
export async function loadResponsesPaged(supabase: SupabaseClient, formId: string, limit = 2000): Promise<{ rows: ResponseRow[]; capped: boolean }> {
  const r = await readAllRows<ResponseRow>((from, to) => supabase.from("form_responses").select("id,form_id,answers,read_at,created_at").eq("form_id", formId)
    .order("created_at", { ascending: false }).order("id").range(from, to) as unknown as PromiseLike<{ data: ResponseRow[] | null; error: { message: string } | null }>, limit);
  return { rows: r.data, capped: r.capped };
}

/** Unread answers across all forms, for the number beside Forms in the menu. 0 when Forms is not switched on yet. */
export async function unreadAnswers(supabase: SupabaseClient, formId?: string): Promise<number> {
  let q = supabase.from("form_responses").select("id", { count: "exact", head: true }).is("read_at", null);
  if (formId) q = q.eq("form_id", formId);
  const { count, error } = await q;
  return error ? 0 : count ?? 0;
}

/** Each form with answers nobody has opened, and when the newest of them came in (for the bell). Empty when Forms is not switched on. */
export async function formsWithUnread(supabase: SupabaseClient): Promise<{ id: string; title: string; unread: number; latest: string }[]> {
  const { data, error } = await readAllRows<Record<string, unknown>>((from, to) => supabase.from("form_responses").select("form_id,created_at, form:forms(title)").is("read_at", null).order("created_at", { ascending: false }).order("id").range(from, to) as unknown as PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string } | null }>, 5000);
  if (error || !data) return [];
  const by = new Map<string, { id: string; title: string; unread: number; latest: string }>();
  for (const r of data as unknown as { form_id: string; created_at: string; form: { title: string } | { title: string }[] | null }[]) {
    const title = (Array.isArray(r.form) ? r.form[0]?.title : r.form?.title) ?? "your form";
    const x = by.get(r.form_id) ?? { id: r.form_id, title, unread: 0, latest: r.created_at };
    x.unread++;
    by.set(r.form_id, x);
  }
  return [...by.values()];
}

/**
 * Fills in `form` on each Form card (looked up from the card's data.form_id) so a page can show and open it.
 * Quiet when Forms is not switched on yet: the cards just have no form, and a public page leaves them out.
 */
export async function withForms<B extends { kind: string; data: Record<string, string>; form?: { slug: string; title: string; open?: boolean } | null }>(supabase: SupabaseClient, blocks: B[]): Promise<B[]> {
  const ids = [...new Set(blocks.filter((b) => b.kind === "form" && b.data.form_id).map((b) => b.data.form_id))];
  if (!ids.length) return blocks;
  const { data, error } = await supabase.from("forms").select("id,slug,title,status,close_on").in("id", ids);
  if (error) return blocks.map((b) => (b.kind === "form" ? { ...b, form: null } : b));
  const today = new Date().toISOString().slice(0, 10);
  const by = new Map((data ?? []).map((f) => {
    const closeOn = (f as { close_on?: string | null }).close_on;
    const open = f.status === "open" && !(closeOn && closeOn < today);
    return [f.id as string, { slug: f.slug as string, title: f.title as string, open }];
  }));
  return blocks.map((b) => (b.kind === "form" ? { ...b, form: by.get(b.data.form_id) ?? null } : b));
}

/** The owner's forms, short, for the card picker on the page editor. */
export async function formChoices(supabase: SupabaseClient): Promise<{ id: string; title: string; slug: string; status: FormStatus; answers: number; unread: number }[]> {
  const [{ data, error }, r] = await Promise.all([
    supabase.from("forms").select("id,title,slug,status").order("created_at", { ascending: false }),
    // "42 answers so far · 3 new" on the form card's panel (Figma G10b)
    supabase.from("form_responses").select("form_id,read_at").limit(20000),
  ]);
  if (error) return [];
  const n = new Map<string, { answers: number; unread: number }>();
  for (const x of r.data ?? []) { const s = n.get(x.form_id as string) ?? { answers: 0, unread: 0 }; s.answers++; if (!x.read_at) s.unread++; n.set(x.form_id as string, s); }
  return ((data ?? []) as { id: string; title: string; slug: string; status: FormStatus }[]).map((f) => ({ ...f, ...(n.get(f.id) ?? { answers: 0, unread: 0 }) }));
}
