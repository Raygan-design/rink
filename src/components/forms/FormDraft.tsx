"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { saveForm, type FormPatch } from "@/app/dashboard/forms/actions";
import type { FormRow } from "@/lib/forms";

/** What the builder edits. Everything that is saved to the form row lives here. */
export type Draft = Pick<FormRow, "title" | "description" | "questions" | "look" | "button_label" | "thank_you" | "closed_message" | "status" | "max_answers" | "close_on" | "one_per_person" | "notify_email">;
const pick = (f: FormRow): Draft => ({
  title: f.title, description: f.description, questions: f.questions, look: f.look, button_label: f.button_label, thank_you: f.thank_you,
  closed_message: f.closed_message, status: f.status, max_answers: f.max_answers, close_on: f.close_on, one_per_person: f.one_per_person, notify_email: f.notify_email,
});

interface Ctx {
  form: FormRow;
  draft: Draft;
  change: <K extends keyof Draft>(k: K, v: Draft[K]) => void;
  saving: "idle" | "saving" | "saved" | "error";
  error: string;
  slug: string;
  setSlug: (s: string) => void;
  demo?: boolean;
}
const Draft = createContext<Ctx | null>(null);
export const useFormDraft = () => {
  const c = useContext(Draft);
  if (!c) throw new Error("useFormDraft needs <FormDraftProvider>");
  return c;
};

/**
 * Holds the form being edited so the top bar (its name, whether it is open) and the screen under it (questions, look, share)
 * always agree. Saves quietly 0.8 seconds after the last change, and when you leave.
 */
export function FormDraftProvider({ form, demo, children }: { form: FormRow; demo?: boolean; children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(() => pick(form));
  const [slug, setSlug] = useState(form.slug);
  const saved = useRef<Draft>(pick(form));
  const [saving, setSaving] = useState<Ctx["saving"]>("idle");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(draft);
  latest.current = draft;

  const change = useCallback(<K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v })), []);

  /** Sends only what changed since the last save. */
  const flush = useCallback(async () => {
    if (demo) return;
    const now = latest.current;
    const patch: Record<string, unknown> = {};
    for (const k of Object.keys(now) as (keyof Draft)[]) if (JSON.stringify(now[k]) !== JSON.stringify(saved.current[k])) patch[k] = now[k];
    if (!Object.keys(patch).length) return;
    setSaving("saving");
    const r = await saveForm(form.id, patch as FormPatch);
    if (r.ok) { saved.current = { ...saved.current, ...(patch as Partial<Draft>) }; setSaving("saved"); setError(""); }
    else { setSaving("error"); setError(r.error); }
  }, [form.id, demo]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [draft, flush]);
  useEffect(() => {
    const hide = () => { void flush(); };
    window.addEventListener("pagehide", hide);
    return () => { window.removeEventListener("pagehide", hide); void flush(); };
  }, [flush]);

  return <Draft.Provider value={{ form, draft, change, saving, error, slug, setSlug, demo }}>{children}</Draft.Provider>;
}
