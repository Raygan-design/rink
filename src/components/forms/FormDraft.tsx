"use client";

import { whyFailed } from "@/lib/failed";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { saveForm, type FormPatch } from "@/app/dashboard/forms/actions";
import type { FormRow } from "@/lib/forms";

/** What the builder edits. Everything that is saved to the form row lives here. */
export type Draft = Pick<FormRow, "title" | "description" | "questions" | "look" | "button_label" | "thank_you" | "closed_message" | "status" | "max_answers" | "close_on" | "one_per_person" | "notify_email">;
const pick = (f: FormRow): Draft => ({
  title: f.title, description: f.description, questions: f.questions, look: f.look, button_label: f.button_label, thank_you: f.thank_you,
  closed_message: f.closed_message, status: f.status, max_answers: f.max_answers, close_on: f.close_on, one_per_person: f.one_per_person, notify_email: f.notify_email,
});

export const OFFLINE = "Not saved. You are offline. It saves by itself when you are back online.";

interface Ctx {
  form: FormRow;
  draft: Draft;
  change: <K extends keyof Draft>(k: K, v: Draft[K]) => void;
  /** "conflict": another window saved this form after this one loaded it; nothing more is saved until a reload */
  saving: "idle" | "saving" | "saved" | "error" | "conflict";
  error: string;
  /** try saving again now (the "Try again" button) */
  retry: () => void;
  /** save one thing straight away (the link name), in step with the quiet saves */
  saveNow: (patch: FormPatch) => Promise<{ ok: true; slug?: string } | { ok: false; error: string }>;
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
 * always agree. Saves quietly 0.8 seconds after the last change, and when you leave. One save at a time; if the
 * connection drops it says so, offers Try again, and tries again by itself when the connection comes back.
 */
export function FormDraftProvider({ form, demo, children }: { form: FormRow; demo?: boolean; children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(() => pick(form));
  const [slug, setSlug] = useState(form.slug);
  const saved = useRef<Draft>(pick(form));
  // when the stored form was last saved, as this window knows it (to spot a save from another window)
  const version = useRef(form.updated_at);
  const [saving, setSaving] = useState<Ctx["saving"]>("idle");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(draft);
  latest.current = draft;
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const stuck = useRef(false);

  const change = useCallback(<K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v })), []);

  const send = useCallback(async (patch: FormPatch) => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false as const, error: OFFLINE };
    try {
      const r = await saveForm(form.id, patch, version.current);
      if (r.ok) { if (r.updatedAt) version.current = r.updatedAt; return r; }
      if (r.conflict) stuck.current = true;
      return r;
    } catch {
      return { ok: false as const, error: whyFailed("save your form") };
    }
  }, [form.id]);

  /** Sends only what changed since the last save. */
  const flush = useCallback(async (): Promise<void> => {
    if (demo || stuck.current) return;
    if (running.current) { again.current = true; return running.current; }
    const now = latest.current;
    const patch: Record<string, unknown> = {};
    for (const k of Object.keys(now) as (keyof Draft)[]) if (JSON.stringify(now[k]) !== JSON.stringify(saved.current[k])) patch[k] = now[k];
    if (!Object.keys(patch).length) return;
    setSaving("saving");
    running.current = (async () => {
      const r = await send(patch as FormPatch);
      if (r.ok) { saved.current = { ...saved.current, ...(patch as Partial<Draft>) }; setSaving("saved"); setError(""); }
      else if ("conflict" in r && r.conflict) { setSaving("conflict"); setError(r.error); }
      else { setSaving("error"); setError(r.error); }
    })();
    try { await running.current; } finally { running.current = null; }
    if (again.current) { again.current = false; await flush(); }
  }, [demo, send]);

  const saveNow = useCallback(async (patch: FormPatch) => {
    if (running.current) await running.current;
    const r = await send(patch);
    if (!r.ok && "conflict" in r && r.conflict) { setSaving("conflict"); setError(r.error); }
    return r.ok ? { ok: true as const, slug: r.slug } : { ok: false as const, error: r.error };
  }, [send]);

  const retry = useCallback(() => { void flush(); }, [flush]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [draft, flush]);
  useEffect(() => {
    const hide = () => { void flush(); };
    // the connection came back: save what is waiting
    const online = () => { void flush(); };
    window.addEventListener("pagehide", hide);
    window.addEventListener("online", online);
    return () => { window.removeEventListener("pagehide", hide); window.removeEventListener("online", online); void flush(); };
  }, [flush]);

  return <Draft.Provider value={{ form, draft, change, saving, error, retry, saveNow, slug, setSlug, demo }}>{children}</Draft.Provider>;
}
