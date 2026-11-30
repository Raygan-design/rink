"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlignLeft, ArrowDown, ArrowUp, AtSign, Calendar, CheckSquare, ChevronDown, CircleDot, Clock, Copy, Eye, FileUp, Hash, Loader2, PenLine, Phone, Plus, QrCode,
  Star, ThumbsUp, Trash2, X,
} from "lucide-react";
import { saveForm, type FormPatch } from "@/app/dashboard/forms/actions";
import { ShareModal } from "@/components/editor/extras";
import { DeleteFormDialog } from "@/components/forms/FormRowMenu";
import { FormFill, type FillOwner } from "@/components/forms/FormFill";
import { FONTS } from "@/lib/font-stacks";
import {
  hasOptions, MAX_OPTIONS, MAX_QUESTIONS, newId, QTYPE_LABEL, QTYPES, slugify,
  type FormLook, type FormRow, type QType, type Question,
} from "@/lib/forms";
import type { FontKey, Theme } from "@/lib/types";
import { cx } from "@/lib/utils";

export type EditorTab = "questions" | "look" | "share";

const ICON: Record<QType, React.ComponentType<{ size?: number; className?: string }>> = {
  short: PenLine, long: AlignLeft, email: AtSign, phone: Phone, number: Hash, choice: CircleDot, ticks: CheckSquare, dropdown: ChevronDown,
  yesno: ThumbsUp, rating: Star, date: Calendar, time: Clock, file: FileUp,
};

type Draft = Pick<FormRow, "title" | "description" | "questions" | "look" | "button_label" | "thank_you" | "closed_message" | "status">;
const pick = (f: FormRow): Draft => ({ title: f.title, description: f.description, questions: f.questions, look: f.look, button_label: f.button_label, thank_you: f.thank_you, closed_message: f.closed_message, status: f.status });

const card = "rounded-[20px] border border-line bg-surface";
const fieldCls = "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm placeholder:text-muted/70 focus:border-ink";

export function FormEditor({ form, tab, theme, owner, siteUrl, demo }: { form: FormRow; tab: EditorTab; theme: Theme; owner: FillOwner; siteUrl: string; demo?: boolean }) {
  const [draft, setDraft] = useState<Draft>(() => pick(form));
  const [slug, setSlug] = useState(form.slug);
  const saved = useRef<Draft>(pick(form));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(form.questions[0]?.id ?? null);
  const [picker, setPicker] = useState(false);
  const [phonePreview, setPhonePreview] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(draft);
  latest.current = draft;
  const url = `${siteUrl}/f/${slug}`;

  const change = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  /** Sends only what changed since the last save. */
  const flush = useCallback(async () => {
    if (demo) return;
    const now = latest.current;
    const patch: Record<string, unknown> = {};
    for (const k of Object.keys(now) as (keyof Draft)[]) if (JSON.stringify(now[k]) !== JSON.stringify(saved.current[k])) patch[k] = now[k];
    if (!Object.keys(patch).length) return;
    setStatus("saving");
    const r = await saveForm(form.id, patch as FormPatch);
    if (r.ok) { saved.current = { ...saved.current, ...(patch as Partial<Draft>) }; setStatus("saved"); setError(""); }
    else { setStatus("error"); setError(r.error); }
  }, [form.id, demo]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [draft, flush]);
  // leaving the screen (another tab, another page) saves what is waiting
  useEffect(() => {
    const hide = () => { void flush(); };
    window.addEventListener("pagehide", hide);
    return () => { window.removeEventListener("pagehide", hide); void flush(); };
  }, [flush]);

  // ───────── questions
  const setQ = (id: string, patch: Partial<Question>) => change("questions", draft.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  const move = (id: string, by: -1 | 1) => {
    const i = draft.questions.findIndex((q) => q.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= draft.questions.length) return;
    const list = [...draft.questions];
    [list[i], list[j]] = [list[j], list[i]];
    change("questions", list);
  };
  const add = (type: QType) => {
    if (draft.questions.length >= MAX_QUESTIONS) return;
    const q: Question = { id: newId(), type, label: "", help: "", required: false, options: hasOptions(type) ? ["Option one", "Option two"] : [] };
    change("questions", [...draft.questions, q]);
    setOpen(q.id);
    setPicker(false);
  };
  const remove = (id: string) => { change("questions", draft.questions.filter((q) => q.id !== id)); if (open === id) setOpen(null); };
  const copy = (id: string) => {
    const i = draft.questions.findIndex((q) => q.id === id);
    if (i < 0 || draft.questions.length >= MAX_QUESTIONS) return;
    const c = { ...draft.questions[i], id: newId() };
    const list = [...draft.questions];
    list.splice(i + 1, 0, c);
    change("questions", list);
    setOpen(c.id);
  };

  const live = { ...draft, status: draft.status };
  const preview = (
    <div className="h-full overflow-y-auto rounded-[28px] border-[6px] border-ink bg-white [scrollbar-width:none]">
      <FormFill preview slug={slug} theme={theme} owner={owner} form={live} />
    </div>
  );

  const state = status === "saving" ? <><Loader2 size={13} className="animate-spin" /> Saving</> : status === "saved" ? "Saved" : status === "error" ? "Not saved" : "";

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] xl:gap-7">
      <div className="min-w-0">
        <div className="mb-3 flex h-5 items-center gap-2 text-xs font-medium text-muted" aria-live="polite">
          <span className={cx("inline-flex items-center gap-1.5", status === "error" && "text-danger")}>{state}</span>
          {error && <span className="text-danger">{error}</span>}
          {tab !== "share" && (
            <button type="button" onClick={() => setPhonePreview(true)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold text-ink hover:bg-subtle lg:hidden"><Eye size={14} /> Preview</button>
          )}
        </div>

        {tab === "questions" && (
          <div className="flex flex-col gap-3">
            <section className={cx(card, "flex flex-col gap-3 p-5")}>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold">Form name</span>
                <input value={draft.title} maxLength={80} onChange={(e) => change("title", e.target.value)} className={cx(fieldCls, "font-display text-lg font-bold")} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold">A line under it <span className="font-medium text-muted">(optional)</span></span>
                <textarea value={draft.description} rows={2} maxLength={400} onChange={(e) => change("description", e.target.value)} placeholder="Tell people what this is for" className={cx(fieldCls, "resize-none")} />
              </label>
            </section>

            {draft.questions.map((q, i) => {
              const Icon = ICON[q.type];
              const on = open === q.id;
              return (
                <section key={q.id} className={cx(card, "overflow-hidden", on && "border-ink/30")}>
                  <button type="button" onClick={() => setOpen(on ? null : q.id)} aria-expanded={on} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-subtle text-ink"><Icon size={17} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{q.label || "Untitled question"}{q.required && <span className="ml-1 text-danger">*</span>}</span>
                      <span className="block text-xs text-muted">{QTYPE_LABEL[q.type]}{hasOptions(q.type) ? ` · ${q.options.length} choices` : ""}</span>
                    </span>
                    <ChevronDown size={16} className={cx("shrink-0 text-muted transition-transform", on && "rotate-180")} />
                  </button>
                  {on && (
                    <div className="flex flex-col gap-3.5 border-t border-line p-4">
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-semibold">Question</span>
                        <input value={q.label} maxLength={160} autoFocus={!q.label} onChange={(e) => setQ(q.id, { label: e.target.value })} placeholder="Type your question" className={fieldCls} />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-semibold">Help text <span className="font-medium text-muted">(optional)</span></span>
                        <input value={q.help} maxLength={200} onChange={(e) => setQ(q.id, { help: e.target.value })} placeholder="A short hint under the question" className={fieldCls} />
                      </label>
                      {hasOptions(q.type) && <Options q={q} onChange={(options) => setQ(q.id, { options })} />}
                      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                        <label className="mr-auto flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-medium">
                          <Switch on={q.required} onChange={(v) => setQ(q.id, { required: v })} label="Required" /> Required
                        </label>
                        <IconBtn label="Move up" disabled={i === 0} onClick={() => move(q.id, -1)}><ArrowUp size={16} /></IconBtn>
                        <IconBtn label="Move down" disabled={i === draft.questions.length - 1} onClick={() => move(q.id, 1)}><ArrowDown size={16} /></IconBtn>
                        <IconBtn label="Copy this question" onClick={() => copy(q.id)}><Copy size={16} /></IconBtn>
                        <IconBtn label="Delete this question" danger onClick={() => remove(q.id)}><Trash2 size={16} /></IconBtn>
                      </div>
                    </div>
                  )}
                </section>
              );
            })}

            {draft.questions.length === 0 && (
              <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-sm text-muted">No questions yet. Add the first one below.</p>
            )}

            <button type="button" onClick={() => setPicker(true)} disabled={draft.questions.length >= MAX_QUESTIONS}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#D5D7DA] bg-surface text-sm font-semibold hover:bg-app disabled:opacity-50">
              <Plus size={17} /> Add a question
            </button>
            {draft.questions.length >= MAX_QUESTIONS && <p className="text-center text-xs text-muted">That is the most a form can hold ({MAX_QUESTIONS} questions).</p>}
          </div>
        )}

        {tab === "look" && <LookPanel look={draft.look} theme={theme} onChange={(l) => change("look", l)} />}

        {tab === "share" && (
          <SharePanel form={form} draft={draft} change={change} slug={slug} onSlug={setSlug} url={url} owner={owner} demo={demo} />
        )}
      </div>

      {tab !== "share" && (
        <aside className="hidden lg:block">
          <div className="sticky top-[88px] h-[min(760px,calc(100dvh-112px))]">{preview}</div>
        </aside>
      )}

      {phonePreview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-surface lg:hidden" role="dialog" aria-modal="true" aria-label="Preview">
          <div className="flex h-14 shrink-0 items-center border-b border-line px-4"><p className="flex-1 font-display text-base font-bold">Preview</p>
            <button type="button" aria-label="Close the preview" onClick={() => setPhonePreview(false)} className="grid h-11 w-11 place-items-center rounded-[10px] hover:bg-subtle"><X size={20} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto"><FormFill preview slug={slug} theme={theme} owner={owner} form={live} /></div>
        </div>
      )}

      {picker && <TypePicker onPick={add} onClose={() => setPicker(false)} />}
    </div>
  );
}

function IconBtn({ label, onClick, children, disabled, danger }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className={cx("grid h-11 w-11 place-items-center rounded-[10px] hover:bg-subtle disabled:opacity-30 md:h-9 md:w-9", danger ? "text-danger" : "text-muted hover:text-ink")}>{children}</button>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-accent" : "bg-[#D5D7DA]")}>
      <i className={cx("absolute top-0.5 block h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

function Options({ q, onChange }: { q: Question; onChange: (o: string[]) => void }) {
  const set = (i: number, v: string) => onChange(q.options.map((o, j) => (j === i ? v.slice(0, 80) : o)));
  return (
    <div>
      <span className="mb-1.5 block text-xs font-semibold">Choices</span>
      <div className="flex flex-col gap-2">
        {q.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input value={o} onChange={(e) => set(i, e.target.value)} aria-label={`Choice ${i + 1}`} className={fieldCls} />
            <IconBtn label={`Remove choice ${i + 1}`} disabled={q.options.length <= 1} onClick={() => onChange(q.options.filter((_, j) => j !== i))}><X size={16} /></IconBtn>
          </div>
        ))}
      </div>
      {q.options.length < MAX_OPTIONS && (
        <button type="button" onClick={() => onChange([...q.options, `Option ${q.options.length + 1}`])} className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-accent hover:bg-accent-soft"><Plus size={15} /> Add a choice</button>
      )}
    </div>
  );
}

/** The thirteen kinds of question, as a grid to pick from (Figma G6a). */
function TypePicker({ onPick, onClose }: { onPick: (t: QType) => void; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 md:items-center md:p-4" role="dialog" aria-modal="true" aria-label="Add a question">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/35" />
      <div className="relative flex max-h-[85dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-3xl bg-surface shadow-[0_16px_40px_rgba(0,0,0,0.14)] md:rounded-3xl">
        <div className="flex items-center border-b border-line px-5 py-4"><h2 className="flex-1 font-display text-lg font-bold">What do you want to ask?</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-[10px] hover:bg-subtle"><X size={18} /></button>
        </div>
        <div className="grid gap-2 overflow-y-auto p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:grid-cols-2">
          {QTYPES.map((t) => {
            const Icon = ICON[t.type];
            return (
              <button key={t.type} type="button" onClick={() => onPick(t.type)} className="flex min-h-14 items-center gap-3 rounded-[14px] border border-line px-3.5 text-left hover:bg-app">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-subtle"><Icon size={17} /></span>
                <span><span className="block text-sm font-semibold">{t.label}</span><span className="block text-xs text-muted">{t.hint}</span></span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── Look (Figma G7)
function LookPanel({ look, theme, onChange }: { look: FormLook; theme: Theme; onChange: (l: FormLook) => void }) {
  const set = (p: Partial<FormLook>) => onChange({ ...look, ...p });
  const colours: { key: "bg" | "text" | "accent" | "button" | "buttonText"; label: string; fallback: string }[] = [
    { key: "bg", label: "Background", fallback: theme.bg },
    { key: "text", label: "Text on the background", fallback: theme.text },
    { key: "accent", label: "Highlights", fallback: theme.accent },
    { key: "button", label: "Send button", fallback: look.accent || theme.accent },
    { key: "buttonText", label: "Send button text", fallback: "#FFFFFF" },
  ];
  return (
    <div className="flex flex-col gap-3">
      <section className={cx(card, "p-5")}>
        <label className="flex cursor-pointer items-start gap-3.5">
          <Switch on={look.follow} onChange={(v) => set({ follow: v })} label="Match my page" />
          <span>
            <span className="block text-sm font-semibold">Match my page</span>
            <span className="mt-0.5 block text-[13px] leading-[18px] text-muted">The form uses your page’s colours and font, so the two feel like one place. Switch off to change them here only.</span>
          </span>
        </label>
      </section>
      {!look.follow && (
        <>
          <section className={cx(card, "flex flex-col gap-2.5 p-5")}>
            <h3 className="text-[15px] font-semibold">Colours</h3>
            {colours.map((c) => (
              <label key={c.key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface p-2 pr-3.5">
                <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-black/10" style={{ background: look[c.key] ?? c.fallback }}>
                  <input type="color" value={look[c.key] ?? c.fallback} onChange={(e) => set({ [c.key]: e.target.value.toUpperCase() })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={c.label} />
                </span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{c.label}</span><span className="block text-xs text-muted">{(look[c.key] ?? c.fallback).toUpperCase()}</span></span>
                {look[c.key] && <button type="button" onClick={(e) => { e.preventDefault(); const { [c.key]: _x, ...rest } = look; onChange(rest as FormLook); }} className="text-xs font-semibold text-muted hover:text-ink">Reset</button>}
              </label>
            ))}
          </section>
          <section className={cx(card, "flex flex-col gap-4 p-5")}>
            <label className="block">
              <span className="mb-1.5 block text-[15px] font-semibold">Font</span>
              <select value={look.font ?? theme.font} onChange={(e) => set({ font: e.target.value as FontKey })} className={fieldCls}>
                {(Object.keys(FONTS) as FontKey[]).map((k) => <option key={k} value={k}>{FONTS[k].label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 flex items-center text-[15px] font-semibold">Rounded corners <span className="ml-auto text-xs font-medium text-muted">{look.radius ?? theme.radius ?? 18}</span></span>
              <input type="range" min={0} max={28} value={look.radius ?? theme.radius ?? 18} onChange={(e) => set({ radius: Number(e.target.value) })} className="w-full accent-[#FF5A36]" />
            </label>
          </section>
        </>
      )}
    </div>
  );
}

// ───────────────────────── Share and settings (Figma G8)
function SharePanel({ form, draft, change, slug, onSlug, url, owner, demo }: {
  form: FormRow; draft: Draft; change: <K extends keyof Draft>(k: K, v: Draft[K]) => void;
  slug: string; onSlug: (s: string) => void; url: string; owner: FillOwner; demo?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState(false);
  const [del, setDel] = useState(false);
  const [edit, setEdit] = useState(slug);
  const [slugMsg, setSlugMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const open = draft.status === "open";
  const txt = (label: string, k: "button_label" | "thank_you" | "closed_message", max: number, rows?: number) => (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold">{label}</span>
      {rows
        ? <textarea value={draft[k]} rows={rows} maxLength={max} onChange={(e) => change(k, e.target.value)} className={cx(fieldCls, "resize-none")} />
        : <input value={draft[k]} maxLength={max} onChange={(e) => change(k, e.target.value)} className={fieldCls} />}
    </label>
  );
  return (
    <div className="flex flex-col gap-3">
      <section className={cx(card, "flex flex-col gap-3 p-5")}>
        <div className="flex items-center gap-2">
          <h3 className="text-[15px] font-semibold">Your form’s link</h3>
          <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", open ? "bg-ok-soft text-ok-ink" : "bg-subtle text-muted")}>{open ? "Open" : "Closed"}</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-app p-1.5 pl-3.5">
          <a href={url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">{url.replace(/^https?:\/\//, "")}</a>
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* blocked */ } }}
            className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-subtle"><Copy size={14} /> {copied ? "Copied" : "Copy"}</button>
          <button type="button" onClick={() => setQr(true)} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-subtle" aria-label="Show the QR code"><QrCode size={14} /> QR</button>
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-semibold">Change the name in the link</span>
          <div className="flex gap-2">
            <span className="flex min-w-0 flex-1 items-center rounded-xl border border-line bg-surface focus-within:border-ink">
              <span className="select-none pl-3.5 text-sm text-muted">rinkbio.com/f/</span>
              <input value={edit} maxLength={40} onChange={(e) => { setEdit(slugify(e.target.value)); setSlugMsg(null); }} className="min-w-0 flex-1 bg-transparent py-2.5 pr-3 text-sm outline-none" aria-label="Link name" />
            </span>
            <button type="button" disabled={saving || edit === slug || demo} onClick={async () => {
              setSaving(true);
              const r = await saveForm(form.id, { slug: edit });
              setSaving(false);
              if (r.ok) { onSlug(edit); setSlugMsg({ ok: true, text: "Link changed. The old link stops working." }); } else setSlugMsg({ ok: false, text: r.error });
            }} className="inline-flex h-11 items-center rounded-[11px] border border-line px-4 text-[13px] font-semibold hover:bg-app disabled:opacity-50">{saving ? "Saving" : "Change"}</button>
          </div>
          {slugMsg && <p role="status" className={cx("mt-1.5 text-xs font-medium", slugMsg.ok ? "text-ok-ink" : "text-danger")}>{slugMsg.text}</p>}
        </div>
      </section>

      <section className={cx(card, "flex flex-col gap-3 p-5")}>
        <h3 className="text-[15px] font-semibold">Put it on your page</h3>
        <p className="text-[13px] leading-[18px] text-muted">Add a Form card to your page. Tapping it opens this form on its own page.</p>
        <Link href={`/dashboard/editor?addform=${form.id}`} className="inline-flex h-11 w-fit items-center gap-2 rounded-[11px] border border-line px-4 text-[13px] font-semibold hover:bg-app"><Plus size={15} /> Add a card to my page</Link>
      </section>

      <section className={cx(card, "flex flex-col gap-4 p-5")}>
        <label className="flex cursor-pointer items-start gap-3.5">
          <Switch on={open} onChange={(v) => change("status", v ? "open" : "closed")} label="Taking answers" />
          <span>
            <span className="block text-sm font-semibold">Taking answers</span>
            <span className="mt-0.5 block text-[13px] leading-[18px] text-muted">Switch off to stop new answers. The link then shows your closed message.</span>
          </span>
        </label>
        {txt("Send button says", "button_label", 30)}
        {txt("After someone sends it", "thank_you", 300, 2)}
        {txt("When the form is closed", "closed_message", 300, 2)}
      </section>

      <section className={cx(card, "flex flex-col gap-3 p-5")}>
        <h3 className="text-[15px] font-semibold">Delete this form</h3>
        <p className="text-[13px] leading-[18px] text-muted">This removes the form and every answer. It can’t be undone.</p>
        <button type="button" onClick={() => setDel(true)} className="inline-flex h-11 w-fit items-center gap-2 rounded-[11px] border border-[#FDA29B] px-4 text-[13px] font-semibold text-danger hover:bg-[#FEF3F2]"><Trash2 size={15} /> Delete form</button>
      </section>

      {qr && <ShareModal url={url} name={form.slug} title="Share this form" onClose={() => setQr(false)} />}
      {del && <DeleteFormDialog id={form.id} title={draft.title} demo={demo} onClose={() => setDel(false)} />}
    </div>
  );
}
