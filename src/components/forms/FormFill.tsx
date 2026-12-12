"use client";

import { useRef, useState } from "react";
import { useCaptcha } from "@/components/public/useCaptcha";
import { AlertCircle, Calendar, Check, ChevronDown, Clock, ImageIcon, Link2, Loader2, Lock, Mail, Star, Upload, X } from "lucide-react";
import { submitForm } from "@/app/f/[slug]/actions";
import { linkify } from "@/lib/linkify";
import { LogoMark } from "@/components/LogoMark";
import { FONTS } from "@/lib/font-stacks";
import { shrinkImage } from "@/lib/shrink-image";
import { fileIssue, fileProblem, FILE_HINT, FILE_SHORT, phoneAnswer, FILE_ACCEPT, MAX_FILE_BYTES, problemsFor, type FormLook, type FormStatus, type Question, amountAnswer, currencyChoices, FORM_CURRENCIES } from "@/lib/forms";
import type { Theme } from "@/lib/types";
import { cssUrl, cx, mixHex, readableOn, readableTextOn } from "@/lib/utils";

export interface FillForm {
  title: string;
  description: string;
  questions: Question[];
  status: FormStatus;
  look: FormLook;
  button_label: string;
  thank_you: string;
  closed_message: string;
  /** one answer for each person: the "Send another answer" button is left out */
  one_per_person?: boolean;
}
export interface FillOwner { name: string; username: string; avatar: string | null }

/** What the form really looks like: the page's own look, with any changes made on the Look tab on top. */
export function resolveLook(theme: Theme, look: FormLook) {
  const own = !look.follow;
  const bg = own && look.bg ? look.bg : theme.bg;
  const mode = own && look.bg ? "solid" : theme.bgMode;
  const text = own && look.text ? look.text : own && look.bg ? readableOn(look.bg) : theme.text || readableOn(theme.bg);
  const accent = own && look.accent ? look.accent : theme.accent;
  const button = own && look.button ? look.button : accent;
  const buttonText = own && look.buttonText ? look.buttonText : readableOn(button);
  const font = own && look.font ? look.font : theme.font;
  const shape = look.shape ?? "round";
  const radius = shape === "square" ? 4 : shape === "pill" ? 999 : 11;
  const field = shape === "square" ? 4 : shape === "pill" ? 16 : 12;
  const style = look.buttonStyle ?? "filled";
  return {
    bg, mode, text, accent, button, buttonText, font, radius, field, style, shape,
    cover: look.cover !== false, credit: look.credit !== false, thanksButton: look.thanksButton !== false,
    background: mode === "gradient" && theme.bg2 ? `linear-gradient(160deg, ${bg}, ${theme.bg2})` : mode === "image" && theme.bgImage ? `${bg} ${cssUrl(theme.bgImage)} center / cover` : bg,
  };
}

type Values = Record<string, string | string[]>;

/** One Tab stop per group of radio buttons; the arrow keys move between them and pick (like a real radio group). */
function radioKeys(e: React.KeyboardEvent<HTMLElement>) {
  const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
  if (!d) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not([disabled])')];
  const i = all.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const next = all[(i + d + all.length) % all.length];
  next.focus();
  next.click();
}

const bytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const CODES = ["+233", "+234", "+254", "+27", "+256", "+255", "+250", "+221", "+225", "+44", "+1", "+237", "+228", "+229", "+226", "+223", "+251", "+20", "+212", "+260", "+263"];
const RED = "#C9261A";

/** The soft picture over the form: the accent, fading into a warm tint, with two circles. */
export function Cover({ accent, image, className }: { accent: string; image?: string; className?: string }) {
  if (image) {
    return <img src={image} alt="" aria-hidden className={cx("block w-full object-cover", className)} />;
  }
  return (
    <div aria-hidden className={cx("relative overflow-hidden", className)} style={{ background: `linear-gradient(100deg, ${mixHex(accent, "#FFFFFF", 0.28)}, ${mixHex(accent, "#FFD29A", 0.72)})` }}>
      <i className="absolute right-[7.5%] top-[18px] block h-[120px] w-[120px] rounded-full bg-white/30 @max-md:right-[2%]" />
      <i className="absolute left-12 top-14 block h-[70px] w-[70px] rounded-full bg-white/30" />
    </div>
  );
}

const Owner = ({ owner, accent }: { owner: FillOwner; accent: string }) => (
  <div className="flex items-center gap-2">
    {owner.avatar
        ? <img src={owner.avatar} alt="" className="h-[26px] w-[26px] shrink-0 rounded-full object-cover" />
      : <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full text-[11px] font-bold" style={{ background: accent, color: readableOn(accent) }}>{(owner.name || "?").slice(0, 1).toUpperCase()}</span>}
    <span className="truncate text-[13px] font-medium text-[#535862]">{owner.name}</span>
  </div>
);

/** A random code for one send. randomUUID needs a secure page; older phones fall back to random bytes. */
function newSubmissionId() {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  return Array.from(c.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The form a visitor fills in (Figma G9 to G9d): the form, errors in plain words, sending, thank you, and closed.
 * Also used as the preview on the Look tab, where sending is switched off. It sizes itself to the room it is given
 * (a phone, or the computer frame), not to the screen.
 */
export function FormFill({ form, slug, theme, owner, preview = false, forceState, alreadySent = false }: { form: FillForm; slug: string; theme: Theme; owner: FillOwner; preview?: boolean; forceState?: "done" | "closed"; /** this browser sent the form before (one answer for each person) */ alreadySent?: boolean }) {
  const L = resolveLook(theme, form.look);
  const [values, setValues] = useState<Values>({});
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  // the questions named in the message at the top ("Please fix: Your email, Phone number"), each a link to its box
  const [fixList, setFixList] = useState<{ id: string; label: string }[]>([]);
  const [state, setState] = useState<"fill" | "sending" | "done" | "closed">("fill");
  const top = useRef<HTMLFormElement>(null);
  const getToken = useCaptcha();
  // one code for this filling-in session: if Send is pressed twice, or retried after a bad connection, only one answer is kept
  const submissionId = useRef<string | null>(null);

  const busy = state === "sending";
  const set = (id: string, v: string | string[]) => { if (busy) return; setValues((s) => ({ ...s, [id]: v })); setErrors((e) => { if (!e[id]) return e; const { [id]: _gone, ...rest } = e; return rest; }); };
  // what was typed in the number box, shown as typed; the answer saved is tidied (see phoneAnswer)
  const [curs, setCurs] = useState<Record<string, string>>({});
  const [typedAmt, setTypedAmt] = useState<Record<string, string>>({});
  const setAmount = (id: string, code: string, typed: string) => { if (busy) return; setCurs((c) => ({ ...c, [id]: code })); setTypedAmt((l) => ({ ...l, [id]: typed })); set(id, amountAnswer(code, typed)); };
  const [locals, setLocals] = useState<Record<string, string>>({});
  const setPhone = (id: string, code: string, local: string) => { if (busy) return; setCodes((c) => ({ ...c, [id]: code })); setLocals((l) => ({ ...l, [id]: local })); set(id, phoneAnswer(code, local)); };
  // how many pictures are still being made smaller: Send waits for them, so a photo is never left out
  const [shrinking, setShrinking] = useState(0);
  const pickFile = async (id: string, picked: File | undefined) => {
    if (!picked || busy) return;
    // a phone photo over the limit is made smaller here instead of being refused
    setShrinking((n) => n + 1);
    let f = picked;
    try { f = await shrinkImage(picked, MAX_FILE_BYTES); } finally { setShrinking((n) => n - 1); }
    const p = fileProblem(f);
    setFiles((s) => ({ ...s, [id]: f }));
    setErrors((e) => { const { [id]: _gone, ...rest } = e; return p ? { ...rest, [id]: p } : rest; });
  };

  /** Marks the boxes with problems and names them at the top: "Please fix: Your email, Phone number". */
  const showProblems = (found: Record<string, string>) => {
    setErrors(found);
    const list = form.questions.filter((q) => found[q.id]).map((q) => ({ id: q.id, label: q.label.trim() || "Untitled question" }));
    setFixList(list);
    setFormError(list.length ? "Please fix:" : `Please fix ${Object.keys(found).length === 1 ? "1 thing" : `${Object.keys(found).length} things`} before you send.`);
  };
  /** Moves the keyboard to a question's box (from the list at the top). */
  const goTo = (qid: string) => {
    const box = top.current?.querySelector<HTMLElement>(`[data-q="${qid}"]`);
    box?.scrollIntoView({ block: "center", behavior: "smooth" });
    box?.querySelector<HTMLElement>('input:not([type=hidden]):not([tabindex="-1"]), textarea, select, button:not([tabindex="-1"])')?.focus({ preventScroll: true });
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || state === "sending") return;
    if (shrinking) { setFormError("Your picture is still being made smaller. Please wait a moment and press Send again."); return; }
    setFormError(""); setFixList([]);
    const forCheck: Record<string, unknown> = { ...values };
    for (const q of form.questions) if (q.type === "file" && files[q.id]) forCheck[q.id] = { name: files[q.id]!.name, path: "", size: files[q.id]!.size };
    // the visitor's own today (not UTC), so "today or later" is right for them
    const t = new Date();
    const localToday = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const found = problemsFor(form.questions, forCheck, localToday);
    for (const q of form.questions) if (q.type === "file" && files[q.id]) { const p = fileProblem(files[q.id]!); if (p) found[q.id] = p; }
    // a date or time typed only half way reads as empty: say so instead of sending it blank
    for (const q of form.questions) {
      if (q.type !== "date" && q.type !== "time") continue;
      const el = document.getElementById(`q-${q.id}`) as HTMLInputElement | null;
      if (el?.validity.badInput) found[q.id] = q.type === "date" ? "Finish the date, or clear it." : "Finish the time, or clear it.";
    }
    if (Object.keys(found).length) {
      showProblems(found);
      const first = form.questions.find((q) => found[q.id]);
      if (first) top.current?.querySelector<HTMLElement>(`[data-q="${first.id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      // and move the keyboard there, so the problem is what is read out next
      if (first) top.current?.querySelector<HTMLElement>(`[data-q="${first.id}"] input:not([type=hidden]), [data-q="${first.id}"] textarea, [data-q="${first.id}"] select, [data-q="${first.id}"] button`)?.focus({ preventScroll: true });
      return;
    }
    // each file may be 3 MB, but one send carries at most about 4 MB in all: say so, instead of a failure that blames the connection
    const total = Object.values(files).reduce((n, f) => n + (f?.size ?? 0), 0);
    if (total > 3_800_000) { setFixList([]); setFormError("Your files together are too big to send at once. Keep them under 4 MB in total, or send a smaller picture."); return; }
    setState("sending");
    const fd = new FormData();
    fd.set("slug", slug);
    if (!submissionId.current) submissionId.current = newSubmissionId();
    fd.set("submission_id", submissionId.current);
    const token = await getToken("form_submit");
    if (token) fd.set("captcha", token);
    fd.set("answers", JSON.stringify(values));
    fd.set("contact_pref", (top.current?.elements.namedItem("contact_pref") as HTMLInputElement | null)?.value ?? "");
    for (const [id, f] of Object.entries(files)) if (f) fd.set(`file:${id}`, f);
    let r;
    try { r = await submitForm(fd); } catch { r = { ok: false as const, error: "Something went wrong. Check your connection and try again." }; }
    if (r.ok) { setState("done"); return; }
    if (r.closed) { setState("closed"); return; }
    setState("fill");
    if (r.errors) showProblems(r.errors);
    else { setFixList([]); setFormError(r.error ?? ""); }
    // the message is at the top of the form: on a phone the person is looking at the Send button, so bring it into view
    setTimeout(() => { const el = document.getElementById("form-error"); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.focus({ preventScroll: true }); }, 50);
  };

  const shown = forceState ?? (state === "closed" ? "closed" : state === "done" ? "done" : form.status !== "open" && !preview ? "closed" : "fill");
  const sending = state === "sending";
  const fieldCls = "flex min-h-[46px] w-full items-center gap-2.5 border border-[#A4A7AE] bg-white px-3.5 text-[15px] text-[#14130F] placeholder:text-[#666C77] focus-within:border-[var(--fa)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-[#14130F] aria-[invalid=true]:border-[#C9261A]";
  const fieldR = { borderRadius: L.field };
  const dim = sending ? "bg-[#F9FAFB]" : "";

  const btnStyle = L.style === "outline"
    ? { background: "#fff", color: readableTextOn(L.button), border: `1.5px solid ${L.button}` }
    : L.style === "soft" ? { background: mixHex(L.button, "#FFFFFF", 0.86), color: readableTextOn(L.button, mixHex(L.button, "#FFFFFF", 0.86)) } : { background: L.button, color: L.buttonText };
  const mainBtn = "inline-flex min-h-[44px] items-center justify-center gap-[7px] px-[18px] py-2 text-center text-sm font-semibold [overflow-wrap:anywhere]";

  const thanks = (() => {
    const t = form.thank_you.trim() || "Thank you. Your answers are in.";
    const m = /^(.+?[.!?])(\s+[\s\S]*)?$/.exec(t);
    return { title: m ? m[1] : t, body: m?.[2]?.trim() ?? "" };
  })();
  const first = owner.name.split(" ")[0] || owner.name;
  // the page's main heading on the thank-you and closed screens (the form's own title is not shown there); the preview sits inside the dashboard, which has its own
  const Heading = preview ? "h2" : "h1";

  const body = (() => {
    if (shown === "closed") {
      return (
        <div role="status" className="flex flex-col gap-3 px-5 pb-10 pt-2 @md:px-8">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-[#F2F4F7] text-[#535862]"><Lock size={26} strokeWidth={1.7} /></span>
          <Heading className="font-[family-name:var(--fh)] text-[26px] font-bold leading-[33px] text-[#14130F] @md:text-[30px] @md:leading-[38px]">This form is closed</Heading>
          <p className="whitespace-pre-line text-[15px] leading-[18px] text-[#535862]">{linkify(form.closed_message, "font-medium text-[#14130F] underline underline-offset-2")}</p>
          {!preview && <a href={`/${owner.username}`} className={cx(mainBtn, "mt-1 w-fit border border-[#E9EAEB] bg-white text-[#14130F] hover:bg-[#F9FAFB]")} style={{ borderRadius: L.radius }}>Visit {first}’s page</a>}
        </div>
      );
    }
    if (shown === "done") {
      return (
        <div role="status" className="flex flex-col gap-3 px-5 pb-10 pt-2 @md:px-8">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-[#ECFDF3] text-[#067647]"><Check size={28} strokeWidth={2.2} /></span>
          <Heading className="font-[family-name:var(--fh)] text-[26px] font-bold leading-[33px] text-[#14130F] @md:text-[30px] @md:leading-[38px]">{thanks.title}</Heading>
          {alreadySent && <p className="text-[15px] leading-[18px] text-[#535862]">You already sent this form from this browser. Only one answer is allowed for each person.</p>}
          {thanks.body && <p className="whitespace-pre-line text-[15px] leading-[18px] text-[#535862]">{linkify(thanks.body, "font-medium text-[#14130F] underline underline-offset-2")}</p>}
          <div className="mt-1 flex flex-wrap gap-2.5">
            {L.thanksButton && <a href={preview ? undefined : `/${owner.username}`} className={mainBtn} style={{ ...btnStyle, borderRadius: L.radius }}>Back to {first}’s page</a>}
            {!form.one_per_person && <button type="button" onClick={() => { setValues({}); setFiles({}); setErrors({}); setCodes({}); setLocals({}); setFormError(""); setFixList([]); setState("fill"); }} disabled={preview}
              className={cx(mainBtn, "border border-[#E9EAEB] bg-white text-[#14130F] hover:bg-[#F9FAFB]")} style={{ borderRadius: L.radius }}>Send another answer</button>}
          </div>
        </div>
      );
    }
    return (
      <form ref={top} onSubmit={send} noValidate style={{ ["--fa" as string]: L.accent }}>
        {/* a box only a bot would fill in */}
        <input type="text" name="contact_pref" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        <div className="flex flex-col gap-[26px] px-5 pb-5 pt-[26px] @md:px-8 @md:pb-8">
          {formError && (
            <p id="form-error" tabIndex={-1} role="alert" className="-mb-1 flex items-center gap-2.5 outline-none rounded-xl bg-[#FEF3F2] px-3.5 py-3 text-sm font-semibold leading-[17px] text-[#C9261A]"><AlertCircle size={18} className="shrink-0" /> <span>{formError}{fixList.length > 0 && <> {fixList.map((x, i) => <span key={x.id}>{i > 0 && ", "}<a href={`#q-${x.id}`} onClick={(ev) => { ev.preventDefault(); goTo(x.id); }} className="underline underline-offset-2">{x.label}</a></span>)}</>}</span></p>
          )}
          {form.questions.length === 0 && <p className="rounded-xl bg-[#F9FAFB] p-4 text-sm text-[#535862]">No questions yet. Add one in the builder.</p>}
          {form.questions.map((q) => {
            const err = errors[q.id];
            const v = values[q.id];
            const id = `q-${q.id}`;
            const bad = err ? { borderColor: RED } : undefined;
            const inputProps = { id, "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${id}-err` : undefined, readOnly: sending } as const;
            // choice, ticks, yes/no and stars are groups of buttons: they take their name from the label by its id
            const groupProps = { "aria-labelledby": `${id}-label`, "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${id}-err` : undefined } as const;
            return (
              <div key={q.id} data-q={q.id} className="flex flex-col gap-2">
                <label id={`${id}-label`} htmlFor={id} className="block text-[15px] font-semibold leading-[18px] text-[#14130F]">
                  {q.label || "Untitled question"}{q.required && <><span aria-hidden style={{ color: RED }}>*</span><span className="sr-only"> (required)</span></>}
                </label>
                {q.help && <p className="-mt-1 text-[13px] leading-4 text-[#535862]">{q.help}</p>}
                {(() => {
                  switch (q.type) {
                    case "short": return <span className={cx(fieldCls, dim)} style={{ ...fieldR, ...bad }}><input {...inputProps} value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} placeholder="Your answer" autoComplete={/\bname\b/i.test(q.label) ? "name" : undefined} autoCapitalize={/\bname\b/i.test(q.label) ? "words" : undefined} dir="auto" className="h-11 min-w-0 flex-1 bg-transparent" /></span>;
                    case "long": return <span className={cx(fieldCls, dim, "items-start py-[13px]")} style={{ ...fieldR, ...bad }}><textarea {...inputProps} value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} rows={3} placeholder="Your answer" dir="auto" className="min-h-[68px] min-w-0 flex-1 resize-none bg-transparent leading-[18px]" /></span>;
                    case "email": return <span className={cx(fieldCls, dim)} style={{ ...fieldR, ...bad }}><Mail size={17} className="shrink-0 text-[#535862]" /><input {...inputProps} type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className="h-11 min-w-0 flex-1 bg-transparent" /></span>;
                    case "phone": {
                      const code = codes[q.id] ?? "+233";
                      const local = locals[q.id] ?? (typeof v === "string" ? v.replace(/^\+\d+\s?/, "") : "");
                      return (
                        <span className={cx(fieldCls, dim, "flex-wrap")} style={{ ...fieldR, ...bad }}>
                          <span className="relative flex shrink-0 items-center gap-1.5 border-r border-[#E9EAEB] pr-2.5">
                            <select aria-label="Country code" value={code} aria-disabled={sending || undefined} onChange={(e) => setPhone(q.id, e.target.value, local)} className="-my-3 appearance-none bg-transparent py-3 pr-4">
                              {CODES.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-[#535862]" />
                          </span>
                          <input {...inputProps} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="24 123 4567" value={local} onChange={(e) => setPhone(q.id, code, e.target.value)} className="h-11 min-w-[9ch] flex-1 bg-transparent" />
                        </span>
                      );
                    }
                    case "url": return <span className={cx(fieldCls, dim)} style={{ ...fieldR, ...bad }}><Link2 size={17} className="shrink-0 text-[#535862]" /><input {...inputProps} type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={500} value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} placeholder="https://example.com" className="h-11 min-w-0 flex-1 bg-transparent" /></span>;
                    case "amount": {
                      const choices = currencyChoices(q);
                      const code = curs[q.id] && choices.includes(curs[q.id]) ? curs[q.id] : choices[0];
                      const typed = typedAmt[q.id] ?? "";
                      const sym = FORM_CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
                      return (
                        <span className={cx(fieldCls, dim)} style={{ ...fieldR, ...bad }}>
                          {choices.length > 1 ? (
                            <span className="relative flex shrink-0 items-center gap-1.5 border-r border-[#E9EAEB] pr-2.5">
                              <select aria-label="Currency" value={code} aria-disabled={sending || undefined} onChange={(e) => setAmount(q.id, e.target.value, typed)} className="-my-3 appearance-none bg-transparent py-3 pr-4">
                                {choices.map((c) => <option key={c} value={c}>{c}</option>)}
                              </select>
                              <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-[#535862]" />
                            </span>
                          ) : null}
                          <span className="shrink-0 font-medium text-[#535862]" aria-hidden>{sym}</span>
                          <input {...inputProps} inputMode="decimal" autoComplete="off" placeholder="0.00" maxLength={20} value={typed} onChange={(e) => setAmount(q.id, code, e.target.value)} className="h-11 min-w-0 flex-1 bg-transparent" />
                        </span>
                      );
                    }
                    case "number": return <span className={cx(fieldCls, dim)} style={{ ...fieldR, ...bad }}><input {...inputProps} inputMode={q.whole && !(q.min !== undefined && q.min < 0) ? "numeric" : "decimal"} autoComplete="off" value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className="h-11 min-w-0 flex-1 bg-transparent" /></span>;
                    case "date": return <span className={cx(fieldCls, dim, "relative")} style={{ ...fieldR, ...bad }}><Calendar size={17} className="shrink-0 text-[#535862]" /><input {...inputProps} type="date" min={q.notPast ? new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : undefined} value={(v as string) ?? ""} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => set(q.id, e.target.value)} className="h-11 min-w-0 flex-1 bg-transparent [&::-webkit-calendar-picker-indicator]:hidden" /></span>;
                    case "time": return <span className={cx(fieldCls, dim, "relative")} style={{ ...fieldR, ...bad }}><Clock size={17} className="shrink-0 text-[#535862]" /><input {...inputProps} type="time" value={(v as string) ?? ""} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => set(q.id, e.target.value)} className="h-11 min-w-0 flex-1 bg-transparent [&::-webkit-calendar-picker-indicator]:hidden" /></span>;
                    case "dropdown":
                      return (
                        <span className={cx(fieldCls, dim, "relative")} style={{ ...fieldR, ...bad }}>
                          <select {...inputProps} value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className={cx("h-11 min-w-0 flex-1 appearance-none bg-transparent pr-6", !v && "text-[#666C77]")}>
                            <option value="">Choose one</option>
                            {q.options.map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                          <ChevronDown size={17} className="pointer-events-none absolute right-3.5 text-[#14130F]" />
                        </span>
                      );
                    case "choice":
                      return (
                        <div role="radiogroup" {...groupProps} onKeyDown={radioKeys} className="flex flex-col gap-2.5 pointer-coarse:gap-0">
                          {q.options.map((o, oi) => {
                            const on = v === o;
                            return (
                              <button key={o} type="button" role="radio" aria-checked={on} tabIndex={on || (!q.options.includes(v as string) && oi === 0) ? 0 : -1} aria-disabled={sending || undefined} onClick={() => set(q.id, o)} className="-my-[5px] flex min-h-5 w-full items-center gap-3 py-[5px] text-left text-[15px] leading-5 text-[#14130F] pointer-coarse:my-0 pointer-coarse:min-h-11 pointer-coarse:py-2.5">
                                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px]" style={{ borderColor: on ? L.accent : err ? RED : "#A4A7AE" }}>{on && <i className="block h-2.5 w-2.5 rounded-full" style={{ background: L.accent }} />}</span>
                                {o}
                              </button>
                            );
                          })}
                        </div>
                      );
                    case "ticks":
                      return (
                        <>
                          <p className="-mt-1 text-[13px] leading-4 text-[#535862]">Pick all that apply.</p>
                          <div role="group" {...groupProps} className="flex flex-col gap-2.5 pointer-coarse:gap-0">
                            {q.options.map((o) => {
                              const list = Array.isArray(v) ? v : [];
                              const on = list.includes(o);
                              return (
                                <button key={o} type="button" role="checkbox" aria-checked={on} aria-disabled={sending || undefined} onClick={() => set(q.id, on ? list.filter((x) => x !== o) : [...list, o])} className="-my-[5px] flex min-h-5 w-full items-center gap-3 py-[5px] text-left text-[15px] leading-5 text-[#14130F] pointer-coarse:my-0 pointer-coarse:min-h-11 pointer-coarse:py-2.5">
                                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border-[1.5px]" style={{ borderColor: on ? L.accent : err ? RED : "#A4A7AE", background: on ? L.accent : "transparent", color: readableOn(L.accent) }}>{on && <Check size={13} strokeWidth={3} />}</span>
                                  {o}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      );
                    case "yesno":
                      return (
                        <div role="radiogroup" {...groupProps} onKeyDown={radioKeys} className="flex gap-2.5">
                          {["Yes", "No"].map((o, oi) => {
                            const on = v === o;
                            return (
                              <button key={o} type="button" role="radio" aria-checked={on} tabIndex={on || (v !== "Yes" && v !== "No" && oi === 0) ? 0 : -1} aria-disabled={sending || undefined} onClick={() => set(q.id, o)}
                                className="h-11 w-24 border text-sm font-semibold" style={{ borderRadius: L.field, borderColor: on ? L.accent : err ? RED : "#A4A7AE", background: on ? L.accent : "#fff", color: on ? readableOn(L.accent) : "#14130F" }}>{o}</button>
                            );
                          })}
                        </div>
                      );
                    case "rating":
                      return (
                        <div>
                          <div role="radiogroup" {...groupProps} onKeyDown={radioKeys} className="flex flex-wrap gap-x-2">
                            {[1, 2, 3, 4, 5].map((n) => {
                              const on = Number(v ?? 0) >= n;
                              return (
                                <button key={n} type="button" role="radio" aria-checked={Number(v) === n} tabIndex={Number(v) === n || (!Number(v) && n === 1) ? 0 : -1} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} aria-disabled={sending || undefined} onClick={() => set(q.id, String(n))} className="-mx-1 -my-1.5 grid h-11 w-8 place-items-center pointer-coarse:-mx-1.5 pointer-coarse:w-11">
                                  <Star size={26} strokeWidth={1.8} fill={on ? L.accent : "none"} color={on ? L.accent : "#A4A7AE"} />
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-2 flex justify-between text-xs text-[#666C77]"><span>Poor</span><span>Great</span></div>
                        </div>
                      );
                    case "file": {
                      const f = files[q.id];
                      const mb = Math.round(MAX_FILE_BYTES / 1024 / 1024);
                      return (
                        <div className="flex flex-col gap-2.5">
                          <label className={cx("flex cursor-pointer flex-col items-center gap-1.5 border-[1.5px] border-dashed bg-[#F9FAFB] px-4 py-[18px] text-center hover:bg-[#F2F4F7] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#14130F]", sending && "pointer-events-none")} style={{ borderRadius: 14, borderColor: err ? RED : "#A4A7AE" }}>
                            <Upload size={20} className="text-[#535862]" />
                            <span className="text-[13px] font-medium text-[#14130F]">Choose a file or drop it here</span>
                            <span className="text-xs text-[#535862]">{FILE_HINT}, up to {mb} MB. Big photos are made smaller for you.</span>
                            <input id={id} type="file" accept={FILE_ACCEPT} className="sr-only" onChange={(e) => { pickFile(q.id, e.target.files?.[0]); e.target.value = ""; }} />
                          </label>
                          {f && (
                            <div className="flex items-center gap-3 border bg-white px-3 py-2.5" style={{ borderRadius: 12, borderColor: err ? RED : "#E9EAEB" }}>
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#FFF1EC]" style={{ color: err ? RED : "#FF5A36" }}><ImageIcon size={17} /></span>
                              <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium leading-4 text-[#14130F]">{f.name}</span><span className="block text-xs leading-[15px]" style={{ color: err ? RED : "#666C77" }}>{f.size === 0 ? "0 KB" : bytes(f.size)}{err ? ` · ${FILE_SHORT[fileIssue(f) ?? "big"]}` : " · ready"}</span></span>
                              <button type="button" aria-label="Remove the file" onClick={() => { if (sending) return; setFiles((s) => ({ ...s, [q.id]: null })); setErrors((x) => { const { [q.id]: _g, ...rest } = x; return rest; }); document.getElementById(id)?.focus(); }} className="-my-1 -mr-1.5 grid h-11 w-11 shrink-0 place-items-center text-[#535862]"><X size={16} /></button>
                            </div>
                          )}
                        </div>
                      );
                    }
                  }
                })()}
                {err && <p id={`${id}-err`} className="flex items-center gap-1.5 text-xs leading-4" style={{ color: RED }}><AlertCircle size={13} className="shrink-0" /> {err}</p>}
              </div>
            );
          })}
        </div>
        <div className="flex flex-col gap-2.5 px-5 pb-5 @md:px-8 @md:pb-8">
          <button type="submit" disabled={preview || form.questions.length === 0} aria-disabled={sending || shrinking > 0 || undefined} aria-busy={sending || shrinking > 0} className={cx(mainBtn, "w-full disabled:opacity-100", (sending || shrinking > 0) && "cursor-progress")} style={{ ...btnStyle, borderRadius: L.radius }}>
            {sending ? <><Loader2 size={16} className="animate-spin" /> Sending…</> : shrinking > 0 ? <><Loader2 size={16} className="animate-spin" /> Making your picture smaller…</> : form.button_label || "Send"}
          </button>
          <p className="text-center text-xs leading-[15px] text-[#666C77]">{sending ? "Please wait. Do not close this page." : preview ? "Preview. Nothing is sent from here." : `Your answers go to ${owner.name}. Never share passwords in a form.`}</p>
        </div>
      </form>
    );
  })();

  return (
    <div className={cx("@container flex flex-col items-center px-4 pb-10 @md:px-0", preview ? "min-h-full pt-7" : "min-h-dvh pt-[58px] md:pt-12")}
      style={{ background: L.background, color: L.text, fontFamily: FONTS.inter.stack, ["--fh" as string]: FONTS[L.font]?.stack }}>
      <div className={cx("w-full overflow-hidden rounded-[20px] border border-[#F0E6DA] bg-white text-[#14130F]", preview ? "max-w-[540px]" : "max-w-[640px]")}>
        {L.cover && <Cover accent={L.accent} image={form.look.coverImage} className="h-32 @md:h-[168px] [@media(max-height:500px)]:h-20" />}
        <div className="flex flex-col gap-2 px-5 pt-6 @md:px-8">
          <Owner owner={owner} accent={L.accent} />
          {shown === "fill" && (
            <>
              {preview
                ? <p className="font-[family-name:var(--fh)] text-[26px] font-bold leading-[33px] @md:text-[30px] @md:leading-[38px]">{form.title}</p>
                : <h1 className="font-[family-name:var(--fh)] text-[26px] font-bold leading-[33px] @md:text-[30px] @md:leading-[38px]">{form.title}</h1>}
              {form.description && <p className="whitespace-pre-line text-[15px] leading-[18px] text-[#535862]">{linkify(form.description, "font-medium text-[#14130F] underline underline-offset-2")}</p>}
              {form.questions.some((q) => q.required) && <p className="text-xs leading-[15px] text-[#666C77]">* Required</p>}
            </>
          )}
        </div>
        {shown === "fill" ? body : <div className="pt-3">{body}</div>}
      </div>
      {L.credit && (
        // a small pill with its own white background, so the real Rink mark and the words show on any colour or picture
        <a href="/" className="mx-auto mt-4 flex min-h-11 w-fit items-center gap-2 rounded-full border border-black/10 bg-white py-1.5 pl-1.5 pr-3.5 text-[13px] font-semibold text-[#14130F] shadow-[0_1px_3px_rgba(20,19,15,0.12)] hover:bg-[#F9FAFB]">
          <LogoMark size={22} tile /> Made with Rink
        </a>
      )}
      {!preview && (
        // a white pill like the credit above, so it reads on any colour or picture
        <a href={`/report?form=${encodeURIComponent(slug)}`} rel="nofollow" className="mx-auto mt-2 flex min-h-11 w-fit items-center rounded-full bg-white/90 px-3.5 text-xs font-medium text-[#535862] underline underline-offset-2 hover:text-[#14130F]">Report this form</a>
      )}
    </div>
  );
}

