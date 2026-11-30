"use client";

import { useRef, useState } from "react";
import { Check, FileText, Loader2, Paperclip, Star, X } from "lucide-react";
import { submitForm } from "@/app/f/[slug]/actions";
import { LogoMark } from "@/components/LogoMark";
import { FONTS } from "@/lib/font-stacks";
import { fileProblem, FILE_ACCEPT, MAX_FILE_BYTES, problemsFor, type FormLook, type Question } from "@/lib/forms";
import type { Theme } from "@/lib/types";
import { cx, readableOn } from "@/lib/utils";

export interface FillForm {
  title: string;
  description: string;
  questions: Question[];
  status: "open" | "closed";
  look: FormLook;
  button_label: string;
  thank_you: string;
  closed_message: string;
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
  const radius = own && look.radius !== undefined ? look.radius : theme.radius ?? 18;
  return { bg, mode, text, accent, button, buttonText, font, radius, background: mode === "gradient" && theme.bg2 ? `linear-gradient(160deg, ${bg}, ${theme.bg2})` : mode === "image" && theme.bgImage ? `${bg} url(${theme.bgImage}) center / cover` : bg };
}

type Values = Record<string, string | string[]>;

const bytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/**
 * The form a visitor fills in (Figma G9 to G9d): the form, errors in plain words, sending, thank you, and closed.
 * Also used as the live preview in the builder, where sending is switched off.
 */
export function FormFill({ form, slug, theme, owner, preview = false }: { form: FillForm; slug: string; theme: Theme; owner: FillOwner; preview?: boolean }) {
  const L = resolveLook(theme, form.look);
  const [values, setValues] = useState<Values>({});
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [state, setState] = useState<"fill" | "sending" | "done" | "closed">("fill");
  const top = useRef<HTMLFormElement>(null);

  const set = (id: string, v: string | string[]) => { setValues((s) => ({ ...s, [id]: v })); setErrors((e) => { if (!e[id]) return e; const { [id]: _gone, ...rest } = e; return rest; }); };
  const pickFile = (id: string, f: File | undefined) => {
    if (!f) return;
    const p = fileProblem(f);
    if (p) { setErrors((e) => ({ ...e, [id]: p })); return; }
    setFiles((s) => ({ ...s, [id]: f }));
    setErrors((e) => { const { [id]: _gone, ...rest } = e; return rest; });
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || state === "sending") return;
    setFormError("");
    const forCheck: Record<string, unknown> = { ...values };
    for (const q of form.questions) if (q.type === "file" && files[q.id]) forCheck[q.id] = { name: files[q.id]!.name, path: "", size: files[q.id]!.size };
    const found = problemsFor(form.questions, forCheck);
    if (Object.keys(found).length) {
      setErrors(found);
      const first = form.questions.find((q) => found[q.id]);
      if (first) top.current?.querySelector<HTMLElement>(`[data-q="${first.id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setState("sending");
    const fd = new FormData();
    fd.set("slug", slug);
    fd.set("answers", JSON.stringify(values));
    fd.set("website", (top.current?.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "");
    for (const [id, f] of Object.entries(files)) if (f) fd.set(`file:${id}`, f);
    let r;
    try { r = await submitForm(fd); } catch { r = { ok: false as const, error: "Something went wrong. Check your connection and try again." }; }
    if (r.ok) { setState("done"); return; }
    if (r.closed) { setState("closed"); return; }
    setState("fill");
    if (r.errors) setErrors(r.errors);
    setFormError(r.error ?? (r.errors ? "Please fix the answers marked below." : ""));
  };

  const closed = state === "closed" || form.status === "closed";
  const inputCls = "w-full border border-[#D5D7DA] bg-white px-3.5 py-3 text-[15px] text-[#181D27] placeholder:text-[#717680] focus:border-[var(--fa)] focus:outline-none";
  const fieldR = { borderRadius: Math.min(L.radius, 14) };

  const body = (() => {
    if (closed) {
      return (
        <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#F2F4F7] text-[#535862]"><X size={22} /></span>
          <h2 className="font-display text-xl font-bold text-[#181D27]">This form is closed</h2>
          <p className="max-w-xs text-sm leading-[22px] text-[#535862]">{form.closed_message}</p>
        </div>
      );
    }
    if (state === "done") {
      return (
        <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full text-white" style={{ background: "#1F9D6B" }}><Check size={26} strokeWidth={2.4} /></span>
          <h2 className="font-display text-xl font-bold text-[#181D27]">Sent</h2>
          <p className="max-w-xs whitespace-pre-line text-sm leading-[22px] text-[#535862]">{form.thank_you}</p>
          {!preview && (
            <a href={`/${owner.username}`} className="mt-2 inline-flex min-h-11 items-center rounded-[11px] border border-[#E9EAEB] px-4 text-sm font-semibold text-[#181D27] hover:bg-[#F9FAFB]">Back to {owner.name}’s page</a>
          )}
        </div>
      );
    }
    return (
      <form ref={top} onSubmit={send} noValidate className="flex flex-col gap-5" style={{ ["--fa" as string]: L.accent }}>
        <div>
          <h2 className="font-display text-[22px] font-bold leading-7 text-[#181D27]">{form.title}</h2>
          {form.description && <p className="mt-1.5 whitespace-pre-line text-sm leading-[22px] text-[#535862]">{form.description}</p>}
        </div>
        {/* a box only a bot would fill in */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        {form.questions.length === 0 && <p className="rounded-xl bg-[#F9FAFB] p-4 text-sm text-[#535862]">No questions yet. Add one in the builder.</p>}
        {form.questions.map((q) => {
          const err = errors[q.id];
          const v = values[q.id];
          const id = `q-${q.id}`;
          return (
            <div key={q.id} data-q={q.id} className="flex flex-col gap-1.5">
              <label htmlFor={id} className="text-sm font-semibold text-[#181D27]">
                {q.label || "Untitled question"}
                {q.required ? <span aria-label="required" className="ml-1" style={{ color: "#D92D20" }}>*</span> : <span className="ml-1.5 text-xs font-medium text-[#717680]">Optional</span>}
              </label>
              {q.help && <p className="-mt-0.5 text-[13px] leading-[18px] text-[#717680]">{q.help}</p>}
              {(() => {
                const bad = err ? { borderColor: "#D92D20" } : undefined;
                switch (q.type) {
                  case "short": return <input id={id} value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className={inputCls} style={{ ...fieldR, ...bad }} maxLength={200} />;
                  case "long": return <textarea id={id} value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} rows={4} className={cx(inputCls, "resize-none")} style={{ ...fieldR, ...bad }} maxLength={3000} />;
                  case "email": return <input id={id} type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className={inputCls} style={{ ...fieldR, ...bad }} />;
                  case "phone": return <input id={id} type="tel" inputMode="tel" autoComplete="tel" placeholder="+234 801 234 5678" value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className={inputCls} style={{ ...fieldR, ...bad }} />;
                  case "number": return <input id={id} inputMode="decimal" value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className={inputCls} style={{ ...fieldR, ...bad }} />;
                  case "date": return <input id={id} type="date" value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className={inputCls} style={{ ...fieldR, ...bad }} />;
                  case "time": return <input id={id} type="time" value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className={inputCls} style={{ ...fieldR, ...bad }} />;
                  case "dropdown":
                    return (
                      <select id={id} value={(v as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} className={inputCls} style={{ ...fieldR, ...bad }}>
                        <option value="">Choose one</option>
                        {q.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    );
                  case "choice":
                    return (
                      <div role="radiogroup" aria-labelledby={id} className="flex flex-col gap-2">
                        {q.options.map((o) => {
                          const on = v === o;
                          return (
                            <button key={o} type="button" role="radio" aria-checked={on} onClick={() => set(q.id, o)}
                              className="flex min-h-11 items-center gap-3 border bg-white px-3.5 text-left text-[15px] text-[#181D27]" style={{ ...fieldR, borderColor: on ? L.accent : "#D5D7DA" }}>
                              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border-2" style={{ borderColor: on ? L.accent : "#D5D7DA" }}>{on && <i className="block h-2.5 w-2.5 rounded-full" style={{ background: L.accent }} />}</span>
                              {o}
                            </button>
                          );
                        })}
                      </div>
                    );
                  case "ticks":
                    return (
                      <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
                        {q.options.map((o) => {
                          const list = Array.isArray(v) ? v : [];
                          const on = list.includes(o);
                          return (
                            <button key={o} type="button" role="checkbox" aria-checked={on} onClick={() => set(q.id, on ? list.filter((x) => x !== o) : [...list, o])}
                              className="flex min-h-11 items-center gap-3 border bg-white px-3.5 text-left text-[15px] text-[#181D27]" style={{ ...fieldR, borderColor: on ? L.accent : "#D5D7DA" }}>
                              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-[6px] border-2" style={{ borderColor: on ? L.accent : "#D5D7DA", background: on ? L.accent : "transparent", color: readableOn(L.accent) }}>{on && <Check size={13} strokeWidth={3} />}</span>
                              {o}
                            </button>
                          );
                        })}
                      </div>
                    );
                  case "yesno":
                    return (
                      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-2 gap-2">
                        {["Yes", "No"].map((o) => {
                          const on = v === o;
                          return (
                            <button key={o} type="button" role="radio" aria-checked={on} onClick={() => set(q.id, o)}
                              className="min-h-11 border text-[15px] font-semibold" style={{ ...fieldR, borderColor: on ? L.accent : "#D5D7DA", background: on ? L.accent : "#fff", color: on ? readableOn(L.accent) : "#181D27" }}>{o}</button>
                          );
                        })}
                      </div>
                    );
                  case "rating":
                    return (
                      <div role="radiogroup" aria-labelledby={id} className="flex gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => {
                          const on = Number(v ?? 0) >= n;
                          return (
                            <button key={n} type="button" role="radio" aria-checked={Number(v) === n} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} onClick={() => set(q.id, String(n))}
                              className="grid h-11 w-11 place-items-center rounded-lg hover:bg-black/5">
                              <Star size={28} strokeWidth={1.7} fill={on ? L.accent : "none"} color={on ? L.accent : "#A4A7AE"} />
                            </button>
                          );
                        })}
                      </div>
                    );
                  case "file": {
                    const f = files[q.id];
                    return f ? (
                      <div className="flex min-h-12 items-center gap-3 border bg-[#F9FAFB] px-3.5" style={{ ...fieldR, borderColor: "#D5D7DA" }}>
                        <FileText size={18} className="shrink-0 text-[#535862]" />
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#181D27]">{f.name}</span><span className="block text-xs text-[#717680]">{bytes(f.size)}</span></span>
                        <button type="button" aria-label="Remove the file" onClick={() => setFiles((s) => ({ ...s, [q.id]: null }))} className="grid h-9 w-9 place-items-center rounded-lg text-[#535862] hover:bg-white"><X size={16} /></button>
                      </div>
                    ) : (
                      <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 border border-dashed bg-white px-3.5 text-sm font-semibold text-[#181D27] hover:bg-[#F9FAFB]" style={{ ...fieldR, borderColor: err ? "#D92D20" : "#D5D7DA" }}>
                        <Paperclip size={16} /> Choose a file
                        <input id={id} type="file" accept={FILE_ACCEPT} className="sr-only" onChange={(e) => { pickFile(q.id, e.target.files?.[0]); e.target.value = ""; }} />
                      </label>
                    );
                  }
                }
              })()}
              {q.type === "file" && !files[q.id] && <p className="text-xs text-[#717680]">A photo, PDF or Word file, up to {Math.round(MAX_FILE_BYTES / 1024 / 1024)} MB.</p>}
              {err && <p role="alert" className="text-[13px] font-medium" style={{ color: "#D92D20" }}>{err}</p>}
            </div>
          );
        })}
        {formError && <p role="alert" className="rounded-xl bg-[#FEF3F2] p-3 text-sm font-medium text-[#B42318]">{formError}</p>}
        <button type="submit" disabled={state === "sending" || preview || form.questions.length === 0}
          className="inline-flex min-h-12 items-center justify-center gap-2 px-5 text-[15px] font-semibold disabled:opacity-60" style={{ background: L.button, color: L.buttonText, borderRadius: Math.min(L.radius, 14) }}>
          {state === "sending" ? <><Loader2 size={17} className="animate-spin" /> Sending</> : form.button_label || "Send"}
        </button>
        {preview && <p className="-mt-2 text-center text-xs text-[#717680]">Preview. Nothing is sent from here.</p>}
      </form>
    );
  })();

  return (
    <div className={cx("flex flex-col items-center px-4 pb-10 pt-5", preview ? "min-h-full" : "min-h-dvh")} style={{ background: L.background, color: L.text, fontFamily: FONTS[L.font]?.stack }}>
      <div className="w-full max-w-[520px]">
        <div className="flex items-center pb-4">
          <a href={`/${owner.username}`} className="flex min-h-11 min-w-0 items-center gap-2.5" aria-label={`${owner.name}’s page`}>
            {owner.avatar
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={owner.avatar} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
              : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold" style={{ background: L.accent, color: readableOn(L.accent) }}>{(owner.name || "?").slice(0, 1).toUpperCase()}</span>}
            <span className="truncate text-sm font-semibold">{owner.name}</span>
          </a>
        </div>
        <div className="bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05)] md:p-7" style={{ borderRadius: L.radius }}>{body}</div>
        <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium opacity-60">
          <a href="/" className="inline-flex items-center gap-1.5"><LogoMark size={14} /> Made with Rink</a>
        </p>
      </div>
    </div>
  );
}
