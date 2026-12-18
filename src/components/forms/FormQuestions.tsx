"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, ClipboardList, Copy, GripVertical, ImagePlus, Plus, Trash2, Upload, X } from "lucide-react";
import { countResponses, duplicateForm } from "@/app/dashboard/forms/actions";
import { Dialog } from "@/components/Dialog";
import { EDIT_FORM_WITH_ANSWERS } from "@/lib/form-copy";
import { useModal } from "@/components/useModal";
import { FloatingMenu } from "@/components/FloatingMenu";
import { useFormDraft } from "@/components/forms/FormDraft";
import { Cover, resolveLook } from "@/components/forms/FormFill";
import { useFormCover } from "@/components/forms/useFormCover";
import { LinkText } from "@/components/forms/LinkText";
import { AutoText, Switch, TYPE_GROUPS, TYPE_ICON } from "@/components/forms/ui";
import { currencyChoices, FORM_CURRENCIES, hasOptions, MAX_OPTIONS, MAX_QUESTIONS, newId, QTYPE_LABEL, type QType, type Question } from "@/lib/forms";
import type { Theme } from "@/lib/types";
import { cx } from "@/lib/utils";

const row = "flex h-10 items-center gap-3 px-1";
const smooth = (): ScrollBehavior => (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
/** "152/160" once a box is within 10% of what it holds, so the limit is never a surprise */
const Count = ({ n, max }: { n: number; max: number }) => (n >= max * 0.9 ? <span className={cx("shrink-0 text-xs tabular-nums", n >= max ? "font-semibold text-danger" : "text-muted")}>{n}/{max}</span> : null);
/** what is missing for a question to work on the live form (shown in red on its card) */
const missing = (q: Question) => (!q.label.trim() ? "Needs a label" : hasOptions(q.type) && !q.options.some((o) => o.trim()) ? "Add at least one option" : null);

/** What a question looks like to the person filling it in, drawn quietly (Figma "input preview"). */
function Sample({ q }: { q: Question }) {
  const box = "flex items-center gap-2 rounded-[10px] border border-line bg-app px-3.5 text-sm text-[#666C77]";
  const Icon = TYPE_ICON[q.type];
  switch (q.type) {
    case "long": return <div className={cx(box, "h-[92px] items-start pt-3")}>Add more details</div>;
    case "email": return <div className={cx(box, "h-10")}>name@example.com<span className="flex-1" /><Icon size={16} className="text-ink" /></div>;
    case "phone": return <div className={cx(box, "h-10")}>+233 24 123 4567<span className="flex-1" /><Icon size={16} className="text-ink" /></div>;
    case "url": return <div className={cx(box, "h-10")}>https://example.com<span className="flex-1" /><Icon size={16} className="text-ink" /></div>;
    case "amount": return <div className={cx(box, "h-10")}><span className="border-r border-line pr-2.5 font-medium text-ink">{currencyChoices(q)[0]}</span>0.00</div>;
    case "number": return <div className={cx(box, "h-10")}>0</div>;
    case "dropdown": return <div className={cx(box, "h-10")}>Choose one<span className="flex-1" /><ChevronDown size={16} className="text-ink" /></div>;
    case "date": return <div className={cx(box, "h-10")}>Pick a day<span className="flex-1" /><Icon size={16} className="text-ink" /></div>;
    case "time": return <div className={cx(box, "h-10")}>Pick a time<span className="flex-1" /><Icon size={16} className="text-ink" /></div>;
    case "file": return <div className={cx(box, "h-10 justify-center border-dashed text-muted")}><Icon size={16} /> Add a file</div>;
    case "rating": return <div className="flex gap-2">{[0, 1, 2, 3, 4].map((i) => <Icon key={i} size={26} strokeWidth={1.8} className="text-[#D5D7DA]" />)}</div>;
    case "yesno": return <div className="flex gap-2">{["Yes", "No"].map((t) => <span key={t} className="flex h-10 flex-1 items-center justify-center rounded-[10px] border border-line bg-app text-sm font-medium">{t}</span>)}</div>;
    case "choice": case "ticks":
      return <div className="flex flex-col">{q.options.slice(0, 4).map((o, i) => <span key={i} className={row}><i className={cx("block h-[18px] w-[18px] border-[1.5px] border-[#D5D7DA] bg-surface", q.type === "choice" ? "rounded-full" : "rounded-[5px]")} /><span className="text-[14.5px] text-ink">{o}</span></span>)}</div>;
    default: return <div className={cx(box, "h-10")}>Short answer</div>;
  }
}

/** Pick the kind of question (Figma G6a): a menu under the button on a computer, a sheet from the bottom on a phone. */
function TypePicker({ value, onPick }: { value: QType; onPick: (t: QType) => void }) {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const Icon = TYPE_ICON[value];
  const close = () => { setOpen(false); btn.current?.focus(); };
  const sheetBox = useRef<HTMLDivElement>(null);
  useModal(open && sheet, sheetBox, close);
  const list = (compact: boolean) => TYPE_GROUPS.map((g) => (
    <div key={g.label} className={g.label === "TEXT" ? "" : "mt-1"}>
      <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold leading-[13px] text-[#666C77] first:pt-1">{g.label}</p>
      {g.types.map((t) => {
        const I = TYPE_ICON[t];
        const on = t === value;
        return (
          <button key={t} type="button" role="menuitemradio" aria-checked={on} onClick={() => { onPick(t); close(); }}
            className={cx("flex w-full items-center gap-3 rounded-[10px] px-2.5 py-[7px] text-left text-sm", compact && "py-2", on ? "bg-accent-soft font-semibold" : "font-medium hover:bg-app")}>
            <span className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-lg", on ? "bg-surface" : "bg-subtle")}><I size={15} strokeWidth={1.8} /></span>
            <span className="flex-1">{QTYPE_LABEL[t]}</span>
            {on && <Check size={15} />}
          </button>
        );
      })}
    </div>
  ));
  return (
    <>
      <button ref={btn} type="button" aria-haspopup="menu" aria-expanded={open}
        onClick={() => { const phone = window.matchMedia("(max-width: 767px)").matches; setSheet(phone); setOpen((v) => !v); }}
        className="flex h-12 w-full shrink-0 items-center gap-2.5 rounded-xl border border-[#D5D7DA] bg-surface px-3.5 text-left text-sm font-medium md:w-[230px]">
        <Icon size={18} strokeWidth={1.8} /><span className="flex-1">{QTYPE_LABEL[value]}</span><ChevronDown size={16} />
      </button>
      {open && !sheet && <FloatingMenu anchorRef={btn} open onClose={close} width={286}>{list(false)}</FloatingMenu>}
      {open && sheet && (
        <div ref={sheetBox} className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Question type">
          <button type="button" aria-label="Close" onClick={close} className="absolute inset-0 bg-ink/40" />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-surface px-4 pb-6 pt-2">
            <div className="flex justify-center pb-2"><span className="h-1 w-10 rounded-full bg-[#D5D7DA]" /></div>
            <p className="px-1.5 pb-1 text-base font-semibold">What do you want to ask?</p>
            {list(true)}
          </div>
        </div>
      )}
    </>
  );
}

/** The Questions tab (Figma G6): the form's name card, each question as a card, Add question, and what people see after they send. */
export function FormQuestions({ theme, demoAnswers }: { theme: Theme; demoAnswers?: number }) {
  const { draft, change, form, demo } = useFormDraft();
  const [open, setOpen] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const qs = draft.questions;
  // answers already sent: deleting a question or changing its choices hides old answers to it, so it asks first
  const [answers, setAnswers] = useState(0);
  useEffect(() => {
    if (demo) return;
    let live = true;
    countResponses(form.id).then((r) => { if (live && r.ok) setAnswers(r.total); }).catch(() => {});
    return () => { live = false; };
  }, [form.id, demo]);
  // a published form that already has answers: ask once per visit before its questions are changed (the copy is a draft and uses no slot until it is published)
  const total = demo ? demoAnswers ?? 0 : answers;
  const [copyAsk, setCopyAsk] = useState(false);
  const [copying, setCopying] = useState(false);
  useEffect(() => {
    if (total > 0 && draft.status !== "draft" && !sessionStorage.getItem(`rink-edit-ok-${form.id}`)) setCopyAsk(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);
  const [okd, setOkd] = useState<Set<string>>(new Set());
  const [warn, setWarn] = useState<{ id: string; run: () => void } | null>(null);
  // only questions the form already had can have old answers (a question added in this visit has none)
  const old = (id: string) => answers > 0 && form.questions.some((x) => x.id === id);
  const guard = (id: string, run: () => void) => { if (old(id) && !okd.has(id)) setWarn({ id, run }); else run(); };
  const oldAnswers = `This form already has ${answers.toLocaleString("en-GB")} ${answers === 1 ? "answer" : "answers"}. Old answers to this question will be hidden from the inbox and the CSV.`;
  // a deleted question can come back for 6 seconds
  const [undo, setUndo] = useState<{ q: Question; at: number } | null>(null);
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 6000); return () => clearTimeout(t); }, [undo]);
  // choices kept aside when a question turns into one without choices, so turning it back brings them back
  const stash = useRef<Record<string, string[]>>({});
  // where focus goes after a change that redraws a card (opening one, deleting one)
  const focusNext = useRef<{ id: string; on: "label" | "card" } | null>(null);
  const [said, setSaid] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const set = (id: string, patch: Partial<Question>) => change("questions", qs.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  const add = () => {
    if (qs.length >= MAX_QUESTIONS) return;
    const q: Question = { id: newId(), type: "short", label: "", help: "", required: false, options: [] };
    change("questions", [...qs, q]);
    setOpen(q.id);
  };
  const retype = (id: string, type: QType) => {
    const q = qs.find((x) => x.id === id);
    if (!q) return;
    if (hasOptions(q.type) && q.options.length) stash.current[id] = q.options;
    set(id, { type, options: hasOptions(type) ? (q.options.length ? q.options : stash.current[id] ?? ["Option one", "Option two"]) : [] });
  };
  const remove = (id: string) => {
    const at = qs.findIndex((q) => q.id === id);
    if (at < 0) return;
    const rest = qs.filter((q) => q.id !== id);
    change("questions", rest);
    if (open === id) setOpen(null);
    setUndo({ q: qs[at], at: Date.now() });
    undoAt.current = at;
    // focus moves to the next question (or the one before, or Add question)
    const next = rest[at] ?? rest[at - 1];
    focusNext.current = next ? { id: next.id, on: "card" } : null;
    if (!next) requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>("[data-add-question]")].find((b) => b.offsetParent !== null)?.focus());
  };
  const undoAt = useRef(0);
  const bringBack = () => {
    if (!undo || qs.length >= MAX_QUESTIONS) return;
    const next = [...qs];
    next.splice(Math.min(undoAt.current, next.length), 0, undo.q);
    change("questions", next);
    setUndo(null);
    focusNext.current = { id: undo.q.id, on: "card" };
  };
  const copy = (id: string) => {
    const i = qs.findIndex((q) => q.id === id);
    if (i < 0 || qs.length >= MAX_QUESTIONS) return;
    const c = { ...qs[i], id: newId() };
    const next = [...qs];
    next.splice(i + 1, 0, c);
    change("questions", next);
    setOpen(c.id);
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= qs.length || from === to) return;
    const next = [...qs];
    next.splice(to, 0, next.splice(from, 1)[0]);
    change("questions", next);
    setSaid(`Moved to place ${to + 1} of ${qs.length}.`);
  };
  // dragging by the grip (mouse, finger or the arrow keys). Holding a question near the top or
  // bottom of the screen scrolls the page, so on a phone it can go anywhere in a long form.
  const drag = useRef<{ id: string; y: number; raf: number } | null>(null);
  const reorder = (y: number) => {
    if (!drag.current || !list.current) return;
    const cards = [...list.current.querySelectorAll<HTMLElement>("[data-q]")];
    const at = cards.findIndex((c) => { const b = c.getBoundingClientRect(); return y >= b.top && y <= b.bottom; });
    const from = qs.findIndex((q) => q.id === drag.current!.id);
    if (at >= 0 && at !== from) move(from, at);
  };
  const reorderRef = useRef(reorder);
  reorderRef.current = reorder;
  const startDrag = (e: React.PointerEvent, id: string) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const tick = () => {
      const d = drag.current;
      if (!d) return;
      const step = d.y < 150 ? -12 : d.y > window.innerHeight - 130 ? 12 : 0;
      if (step) { window.scrollBy(0, step); reorderRef.current(d.y); }
      d.raf = requestAnimationFrame(tick);
    };
    drag.current = { id, y: e.clientY, raf: requestAnimationFrame(tick) };
  };
  const overDrag = (e: React.PointerEvent) => {
    if (!drag.current) return;
    drag.current.y = e.clientY;
    reorder(e.clientY);
  };
  const stopDrag = () => { if (drag.current) cancelAnimationFrame(drag.current.raf); drag.current = null; };
  useEffect(() => () => { if (drag.current) cancelAnimationFrame(drag.current.raf); }, []);
  useEffect(() => { if (open && !qs.some((q) => q.id === open)) setOpen(null); }, [open, qs]);
  // the question just opened comes fully into view (on a phone it can open below the fold or under the bottom bar)
  useEffect(() => {
    if (!open) return;
    const el = list.current?.querySelector<HTMLElement>(`[data-q="${open}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: smooth() });
  }, [open]);
  // the card that was focused is drawn anew (opened, or the one before it deleted): keep focus on it
  useEffect(() => {
    const f = focusNext.current;
    if (!f) return;
    const el = list.current?.querySelector<HTMLElement>(`[data-q="${f.id}"]`);
    if (!el) return;
    focusNext.current = null;
    const target = f.on === "label" ? el.querySelector<HTMLElement>("textarea") : el.querySelector<HTMLElement>("[data-open-q]") ?? el.querySelector<HTMLElement>("textarea");
    target?.focus({ preventScroll: true });
  });
  const openCard = (id: string) => { setOpen(id); focusNext.current = { id, on: "label" }; };

  const accentBar = draft.look.accent ?? "#FF5A36";
  const L = resolveLook(theme, draft.look);
  const cover = useFormCover();
  const grip = (id: string, i: number) => (
    <button type="button" aria-label="Drag to move this question" onPointerDown={(e) => startDrag(e, id)} onPointerMove={overDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => { if (e.key === "ArrowUp") { e.preventDefault(); move(i, i - 1); } if (e.key === "ArrowDown") { e.preventDefault(); move(i, i + 1); } }}
      className="hit grid h-6 w-6 shrink-0 cursor-grab touch-none place-items-center text-[#8A9099] active:cursor-grabbing pointer-coarse:h-11 pointer-coarse:w-9"><GripVertical size={16} /></button>
  );

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-3 px-4 pb-24 pt-3.5 md:gap-3.5 md:px-0 md:pb-10 md:pt-6">
      <Dialog open={copyAsk} onClose={() => { sessionStorage.setItem(`rink-edit-ok-${form.id}`, "1"); setCopyAsk(false); }} width={460} title="This form already has answers" sub={EDIT_FORM_WITH_ANSWERS(total)}>
        <p className="text-sm leading-relaxed text-muted">Answers stay with the questions they were given to. If you change a question, the old answers to it can be hard to read. A copy starts as a draft, so you can change it freely.</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => { sessionStorage.setItem(`rink-edit-ok-${form.id}`, "1"); setCopyAsk(false); }} className="hit min-h-11 rounded-xl border border-line px-4 py-2.5 text-[13px] font-semibold hover:bg-subtle">Keep editing</button>
          <button type="button" disabled={copying || demo} onClick={() => { setCopying(true); void duplicateForm(form.id); }} className="hit min-h-11 rounded-xl bg-accent px-4 py-2.5 text-[13px] font-semibold text-white hover:brightness-95 disabled:opacity-60">{copying ? "Making a copy…" : "Make a copy"}</button>
        </div>
      </Dialog>
      {/* the picture over the form, same one as on the Design tab (Figma G6) */}
      {cover.ui}
      {L.cover ? (
        <div className="relative overflow-hidden rounded-2xl border border-line">
          <Cover accent={L.accent} image={draft.look.coverImage} className="h-[120px] md:h-[180px]" />
          <div className="absolute right-3 top-3 flex gap-2">
            <button type="button" onClick={cover.choose} className="hit inline-flex h-[34px] items-center gap-[7px] rounded-[11px] bg-white px-3 text-[13px] font-semibold text-ink shadow-[0_2px_8px_rgba(0,0,0,0.16)] hover:bg-app"><Upload size={16} /> Change cover</button>
            <button type="button" onClick={cover.remove} className="hit inline-flex h-[34px] items-center rounded-[11px] bg-white px-3 text-[13px] font-semibold text-ink shadow-[0_2px_8px_rgba(0,0,0,0.16)] hover:bg-app">Remove</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={cover.choose} className="hit flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#D5D7DA] bg-surface text-[13px] font-semibold text-ink hover:bg-app"><ImagePlus size={16} /> Add a cover picture</button>
      )}
      {cover.message && <p role="alert" className="-mt-1 text-xs font-medium text-danger">{cover.message}</p>}
      {/* the name and the line under it */}
      <section className="relative z-10 rounded-2xl border border-line bg-surface px-5 pb-5 pt-[22px] md:px-7 md:pb-6 md:pt-[26px]">
        <span aria-hidden className="mb-3 grid h-9 w-9 place-items-center rounded-[10px]" style={{ background: `${accentBar}1F`, color: accentBar }}><ClipboardList size={18} strokeWidth={1.9} /></span>
        <input value={draft.title} maxLength={80} onChange={(e) => change("title", e.target.value)} aria-label="Form name" placeholder="Name your form"
          className="block w-full bg-transparent font-display text-2xl font-bold leading-[31px] md:text-[28px] md:leading-9" />
        <LinkText value={draft.description} maxLength={400} onChange={(v) => change("description", v)} aria-label="A line under the name" placeholder="Tell people what this is for"
          className="mt-2 block w-full bg-transparent text-sm leading-[17px] text-muted" />
      </section>

      <div ref={list} className="flex flex-col gap-3 md:gap-3.5">
        {qs.map((q, i) => {
          const on = open === q.id;
          const Icon = TYPE_ICON[q.type];
          if (!on) {
            return (
              <section key={q.id} data-q={q.id} className="scroll-mb-[100px] scroll-mt-[124px] rounded-2xl md:scroll-mb-6 md:scroll-mt-24 border border-line bg-surface px-5 py-[18px]" onClick={() => openCard(q.id)}>
                <div className="flex items-center gap-2.5">
                  {grip(q.id, i)}
                  <button type="button" data-open-q onClick={(e) => { e.stopPropagation(); openCard(q.id); }} className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left text-[15px] font-semibold leading-[18px]">
                    <span className="line-clamp-2 break-words">{q.label.trim() || "Untitled question"}{q.required && <span className="text-accent"> *</span>}</span>
                    {missing(q) && <span className="text-xs font-semibold text-danger">{missing(q)}</span>}
                  </button>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-subtle py-1 pl-2 pr-2.5 text-xs font-medium leading-[15px] text-muted"><Icon size={13} strokeWidth={1.8} />{QTYPE_LABEL[q.type]}</span>
                </div>
                <div className="mt-3"><Sample q={q} /></div>
              </section>
            );
          }
          return (
            <section key={q.id} data-q={q.id} className="scroll-mb-[100px] scroll-mt-[124px] md:scroll-mb-6 md:scroll-mt-24 flex flex-col gap-3.5 rounded-2xl border-[1.5px] border-ink bg-surface px-5 pb-5 pt-[18px]">
              <div className="flex items-center gap-2">
                {grip(q.id, i)}
                <span className="text-xs font-medium leading-[15px] text-[#666C77]">Question {i + 1}</span>
                <span className="flex-1" />
                <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold leading-[15px] text-accent">Selected</span>
              </div>
              {missing(q) && <p className="-mb-1.5 text-[12.5px] font-semibold text-danger">{missing(q)}{missing(q) === "Needs a label" ? ". Without one it shows as “Untitled question”." : ". Without one this question can’t be answered."}</p>}
              <div className="flex flex-col gap-2.5 md:flex-row">
                {/* grows onto more lines for a long question, so all of it shows on a phone */}
                <AutoText value={q.label} maxLength={160} autoFocus={!q.label} onChange={(v) => set(q.id, { label: v.replace(/\s*\n\s*/g, " ") })} placeholder="Type your question" aria-label="Question"
                  onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} enterKeyHint="done"
                  className="block min-h-12 w-full min-w-0 resize-none rounded-xl border-[1.5px] border-accent bg-app px-4 py-[13px] text-base font-semibold leading-[19px] md:flex-1" />
                <TypePicker value={q.type} onPick={(t) => (hasOptions(q.type) && !hasOptions(t) ? guard(q.id, () => retype(q.id, t)) : retype(q.id, t))} />
              </div>
              {q.label.length >= 144 && <p className="-mt-2 flex justify-end"><Count n={q.label.length} max={160} /></p>}
              <span className="flex items-center gap-2 border-b border-line">
                <input value={q.help} maxLength={200} onChange={(e) => set(q.id, { help: e.target.value })} placeholder="Add a short note under the question (optional)" aria-label="A short note under the question"
                  className="h-8 min-w-0 flex-1 text-ellipsis bg-transparent px-0.5 text-[13px] placeholder:text-[#666C77]" />
                <Count n={q.help.length} max={200} />
              </span>
              {hasOptions(q.type) ? (
                <div className="flex flex-col gap-1">
                  {q.options.map((o, oi) => (
                    <div key={oi} className={row}>
                      {q.type === "dropdown"
                        ? <span className="w-[18px] shrink-0 text-center text-xs font-medium text-muted">{oi + 1}</span>
                        : <i className={cx("block h-[18px] w-[18px] shrink-0 border-[1.5px] border-[#D5D7DA] bg-surface", q.type === "choice" ? "rounded-full" : "rounded-[5px]")} />}
                      <input value={o} aria-label={`Choice ${oi + 1}`} onChange={(e) => { const v = e.target.value.slice(0, 80); guard(q.id, () => set(q.id, { options: q.options.map((x, j) => (j === oi ? v : x)) })); }} className="min-w-0 flex-1 bg-transparent text-[14.5px]" />
                      <Count n={o.length} max={80} />
                      <button type="button" aria-label={`Remove choice ${oi + 1}`} disabled={q.options.length <= 1} onClick={() => guard(q.id, () => set(q.id, { options: q.options.filter((_, j) => j !== oi) }))}
                        className="hit grid h-8 w-8 shrink-0 place-items-center text-ink disabled:opacity-30"><X size={16} /></button>
                    </div>
                  ))}
                  {q.options.some((o, i) => o.trim() && q.options.findIndex((x) => x.trim().toLowerCase() === o.trim().toLowerCase()) !== i) && (
                    <p role="status" className="px-1 text-[12.5px] text-[#B54708]">Two choices say the same thing. Only one of them will be kept.</p>
                  )}
                  {q.options.length >= MAX_OPTIONS && <p role="status" className="px-1 text-[12.5px] text-muted">That is the most a question can hold ({MAX_OPTIONS} choices).</p>}
                  {q.options.length < MAX_OPTIONS && (
                    <div className={row}>
                      <i className="block h-[18px] w-[18px] shrink-0 rounded-full border-[1.5px] border-dashed border-[#D5D7DA]" />
                      <button type="button" onClick={() => set(q.id, { options: [...q.options, `Option ${q.options.length + 1}`] })} className="hit text-sm text-[#666C77]">Add option</button>
                      {!q.options.includes("Other") && <><span className="text-[13px] text-[#666C77]">or</span>
                        <button type="button" onClick={() => set(q.id, { options: [...q.options, "Other"] })} className="hit text-sm font-semibold text-accent">add “Other”</button></>}
                    </div>
                  )}
                </div>
              ) : <Sample q={q} />}
              {q.type === "date" && (
                <div className="flex items-center gap-3">
                  <span className="flex-1 text-[13.5px] font-medium">Can’t be a day in the past</span>
                  <Switch on={q.notPast === true} onChange={(v) => set(q.id, { notPast: v })} label="Can’t be a day in the past" />
                </div>
              )}
              {q.type === "amount" && (
                <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-medium">Currencies people can pick</span>
                  <div className="flex flex-wrap gap-2">
                    {FORM_CURRENCIES.map((c) => {
                      const cur = currencyChoices(q), on = cur.includes(c.code);
                      return (
                        <button key={c.code} type="button" aria-pressed={on} onClick={() => {
                          const next = on ? cur.filter((x) => x !== c.code) : FORM_CURRENCIES.map((x) => x.code).filter((x) => x === c.code || cur.includes(x));
                          if (next.length) set(q.id, { currencies: next.length === FORM_CURRENCIES.length ? undefined : next });
                        }} className={cx("h-9 rounded-[10px] border px-3 text-[13.5px] font-medium", on ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted")}>{c.symbol} {c.label}</button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted">With one currency ticked, people just type the amount. With more, they pick first. The first ticked is the one shown at the start.</p>
                </div>
              )}
              {q.type === "number" && (
                <div className="grid grid-cols-2 gap-2.5">
                  {(["min", "max"] as const).map((k) => (
                    <label key={k} className="flex flex-col gap-1 text-[13px] font-medium">{k === "min" ? "Smallest number" : "Biggest number"}
                      <input type="number" inputMode="decimal" value={q[k] ?? ""} placeholder="Any" onChange={(e) => set(q.id, { [k]: e.target.value === "" || !Number.isFinite(Number(e.target.value)) ? undefined : Number(e.target.value) })}
                        className="h-10 w-full rounded-[10px] border border-[#D5D7DA] bg-surface px-3 text-[14.5px] font-normal" />
                    </label>
                  ))}
                  <div className="col-span-2 flex items-center gap-3">
                    <span className="flex-1 text-[13.5px] font-medium">Whole numbers only (no decimals)</span>
                    <Switch on={q.whole === true} onChange={(v) => set(q.id, { whole: v })} label="Whole numbers only" />
                  </div>
                </div>
              )}
              {warn?.id === q.id && (
                <div role="alert" className="flex flex-col gap-2 rounded-[10px] bg-[#FFFAEB] px-3 py-2.5 text-[13px] leading-[18px] text-[#93370D]">
                  <p>{oldAnswers}</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setOkd((s) => new Set(s).add(q.id)); warn.run(); setWarn(null); }} className="hit inline-flex h-8 items-center rounded-[10px] bg-ink px-3 text-[13px] font-semibold text-white">Change it anyway</button>
                    <button type="button" onClick={() => setWarn(null)} className="hit inline-flex h-8 items-center rounded-[10px] border border-line bg-surface px-3 text-[13px] font-semibold text-ink">Keep it as it is</button>
                  </div>
                </div>
              )}
              {confirmDel === q.id && old(q.id) && <p role="alert" className="rounded-[10px] bg-[#FFFAEB] px-3 py-2.5 text-[13px] leading-[18px] text-[#93370D]">{oldAnswers}</p>}
              <div className="h-px bg-line" />
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Move this question up" disabled={i === 0} onClick={() => move(i, i - 1)} className="hit hidden h-9 w-9 place-items-center rounded-[10px] border border-line bg-surface disabled:opacity-30 pointer-coarse:grid"><ArrowUp size={16} /></button>
                <button type="button" aria-label="Move this question down" disabled={i === qs.length - 1} onClick={() => move(i, i + 1)} className="hit hidden h-9 w-9 place-items-center rounded-[10px] border border-line bg-surface disabled:opacity-30 pointer-coarse:grid"><ArrowDown size={16} /></button>
                <button type="button" aria-label="Copy this question" title="Copy this question" onClick={() => copy(q.id)} className="hit grid h-9 w-9 place-items-center rounded-[10px] border border-line bg-surface hover:bg-app"><Copy size={16} /></button>
                <button type="button" aria-label="Delete this question" title="Delete this question" onClick={() => { if (confirmDel === q.id) { setConfirmDel(null); remove(q.id); } else setConfirmDel(q.id); }} onBlur={(e) => { if (!e.currentTarget.closest("section")?.contains(e.relatedTarget as Node)) setConfirmDel((c) => (c === q.id ? null : c)); }} className={cx("hit grid h-9 place-items-center rounded-[10px] border border-line bg-surface text-danger hover:bg-[#FEF3F2]", confirmDel === q.id ? "w-auto px-3 text-[13px] font-semibold" : "w-9")}>{confirmDel === q.id ? "Delete it?" : <Trash2 size={16} />}</button>
                <span className="flex-1" />
                <span className="text-[13.5px] font-medium">Required</span>
                <Switch on={q.required} onChange={(v) => set(q.id, { required: v })} label="Required" />
              </div>
            </section>
          );
        })}
      </div>

      {qs.length === 0 && <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-sm text-muted">No questions yet. Add the first one below.</p>}

      <p aria-live="polite" className="sr-only">{said}</p>
      {undo && (
        <div role="status" className="fixed inset-x-4 bottom-[calc(max(env(safe-area-inset-bottom),30px)+70px)] z-40 mx-auto flex max-w-[420px] items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-[0_12px_32px_rgba(20,19,15,0.2)] md:bottom-6">
          <span className="min-w-0 flex-1">Question deleted.</span>
          <button type="button" onClick={bringBack} className="hit inline-flex h-9 items-center rounded-[10px] px-3 font-semibold text-white underline underline-offset-2">Undo</button>
        </div>
      )}
      <button type="button" data-add-question onClick={add} disabled={qs.length >= MAX_QUESTIONS}
        className="hit hidden h-11 items-center justify-center gap-[7px] rounded-[11px] border border-line bg-surface text-sm font-semibold hover:bg-app disabled:opacity-50 md:flex"><Plus size={18} /> Add question</button>
      {qs.length >= MAX_QUESTIONS && <p className="text-center text-xs text-muted">That is the most a form can hold ({MAX_QUESTIONS} questions).</p>}

      {/* what people see after they send */}
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 pb-5 pt-[18px]">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={16} /></span>
          <span>
            <span className="block text-[15px] font-semibold leading-[18px]">After they send</span>
            <span className="mt-px block text-[12.5px] leading-[15px] text-muted">What people see once the form is sent</span>
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold leading-4">Thank-you message</span>
          <LinkText value={draft.thank_you} maxLength={300} onChange={(v) => change("thank_you", v)} aria-label="Thank-you message"
            className="min-h-12 w-full rounded-xl border border-[#D5D7DA] bg-surface px-3.5 py-3.5 text-sm leading-[17px] focus:border-ink" />
        </div>
        <div className="flex items-center gap-2.5">
          <Switch on={draft.look.thanksButton !== false} onChange={(v) => change("look", { ...draft.look, thanksButton: v })} label="Show a button after sending" />
          <span className="text-[13.5px] font-medium">Show a button after sending</span>
          <span className="flex-1" />
          <span className="text-[13px] text-muted">Back to my page</span>
        </div>
      </section>

      {/* a phone: Add question stays at the bottom (Figma "Bottom bar") */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pb-[max(env(safe-area-inset-bottom),30px)] pt-3 md:hidden">
        <button type="button" data-add-question onClick={add} disabled={qs.length >= MAX_QUESTIONS} className="hit flex h-[42px] w-full items-center justify-center gap-[7px] rounded-[11px] bg-accent text-sm font-semibold text-white disabled:opacity-50"><Plus size={18} /> Add question</button>
      </div>
      <span hidden>{form.id}</span>
    </div>
  );
}
