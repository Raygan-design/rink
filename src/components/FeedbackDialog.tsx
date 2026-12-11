"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Upload, X } from "lucide-react";
import { sendFeedback, type FeedbackState } from "@/app/dashboard/feedback-action";
import { cx } from "@/lib/utils";
import { useModal } from "@/components/useModal";
import { useInertBehind } from "@/components/Dialog";

const KINDS: [string, string][] = [["idea", "An idea"], ["problem", "Something's wrong"], ["love", "Something I love"], ["other", "Other"]];

const MAX_SHOTS = 3;
interface Shot { id: number; blob: Blob; url: string }

/** A picture made smaller in the browser (at most 1600px wide or tall, JPG) so it uploads fast on a phone. */
async function shrink(file: Blob): Promise<Blob | null> {
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    img.close();
    return await new Promise((res) => c.toBlob(res, "image/jpeg", 0.85));
  } catch {
    return null;
  }
}

/** "Send feedback": what kind, what to say, up to 3 screenshots, send. Opens from the account menu, Settings and the sidebar. */
export function FeedbackDialog({ open, onClose, demo }: { open: boolean; onClose: () => void; demo?: boolean }) {
  // only there while open, so each time it opens it starts empty (not on the last "Thank you")
  return open ? <FeedbackWindow open onClose={onClose} demo={demo} /> : null;
}

function FeedbackWindow({ open, onClose, demo }: { open: boolean; onClose: () => void; demo?: boolean }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const shotsRef = useRef<Shot[]>([]);
  shotsRef.current = shots;
  const [state, action, pending] = useActionState<FeedbackState, FormData>(async (prev, fd) => {
    if (demo) return { ok: true };
    fd.delete("shots");
    shotsRef.current.forEach((s, i) => fd.append("shots", s.blob, `screenshot-${i + 1}.jpg`));
    return sendFeedback(prev, fd);
  }, {});
  const [kind, setKind] = useState("idea");
  const [shotError, setShotError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const nextId = useRef(0);

  const addPictures = async (list: Blob[]) => {
    setShotError("");
    const room = MAX_SHOTS - shotsRef.current.length;
    if (room <= 0) { setShotError(`You can add up to ${MAX_SHOTS} screenshots.`); return; }
    if (list.length > room) setShotError(`You can add up to ${MAX_SHOTS} screenshots.`);
    const made: Shot[] = [];
    for (const f of list.slice(0, room)) {
      const blob = await shrink(f);
      if (!blob) { setShotError("Rink couldn't read that picture. Try a PNG or JPG."); continue; }
      made.push({ id: nextId.current++, blob, url: URL.createObjectURL(blob) });
    }
    if (made.length) setShots((s) => [...s, ...made].slice(0, MAX_SHOTS));
  };
  const remove = (id: number) => setShots((s) => s.filter((x) => { if (x.id === id) URL.revokeObjectURL(x.url); return x.id !== id; }));
  // the previews are let go when the window goes away
  useEffect(() => () => shotsRef.current.forEach((s) => URL.revokeObjectURL(s.url)), []);
  const outer = useRef<HTMLDivElement>(null);
  // focus moves in, Tab and Escape stay in the window, and the page behind can't be reached until it closes
  useModal(open, outer, onClose);
  useInertBehind(open, outer);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div ref={outer} className="fixed inset-0 z-[60] flex items-end justify-center font-sans text-ink sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Send feedback">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <div className="rise relative flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[480px] sm:rounded-3xl sm:p-7">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-app hover:text-ink"><X size={20} /></button>
        {state.ok ? (
          <div className="flex flex-col gap-4 py-2">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={22} strokeWidth={2.6} /></span>
            <div>
              <h2 className="font-display text-[24px] font-bold leading-tight">Thank you</h2>
              <p className="mt-1 text-sm text-muted">We read every message. It helps us make Rink better for you.</p>
            </div>
            <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white">Done</button>
          </div>
        ) : (
          <form action={action} className="flex flex-col gap-4">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="screen" value={typeof location !== "undefined" ? location.pathname : ""} />
            <div className="pr-10">
              <h2 className="font-display text-[24px] font-bold leading-tight">Send feedback</h2>
              <p className="mt-1 text-sm text-muted">Tell us what is working, what is not, or what you wish Rink did.</p>
            </div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What kind of message is it?">
              {KINDS.map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                  className={cx("min-h-11 rounded-full px-4 text-[13px] font-semibold", kind === k ? "bg-ink text-white" : "border border-line bg-surface text-muted hover:text-ink")}>{label}</button>
              ))}
            </div>
            <label className="block">
              <span className="sr-only">Your message</span>
              <textarea name="message" required rows={5} maxLength={2000} placeholder="Type here…" autoFocus
                onPaste={(e) => {
                  // a picture pasted into the box is added as a screenshot (the words, if any, still paste)
                  const pics = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
                  if (pics.length) { if (!e.clipboardData.getData("text")) e.preventDefault(); void addPictures(pics); }
                }}
                className="block h-32 w-full resize-none rounded-xl border border-line bg-app px-3.5 py-3 sm:h-[124px] text-base placeholder:text-muted/70 focus:border-ink focus:bg-surface sm:text-sm" />
            </label>
            {/* screenshots (Figma "Screenshots" in Send feedback) */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                {shots.map((s, i) => (
                  <span key={s.id} className="relative h-16 w-16 shrink-0 rounded-[10px] border border-line bg-subtle">
                    <img src={s.url} alt={`Screenshot ${i + 1}`} className="h-full w-full rounded-[10px] object-cover" />
                    <button type="button" onClick={() => remove(s.id)} aria-label={`Remove screenshot ${i + 1}`}
                      className="hit absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-white ring-2 ring-white"><X size={11} strokeWidth={2.6} /></button>
                  </span>
                ))}
                {shots.length < MAX_SHOTS && (
                  <button type="button" onClick={() => file.current?.click()} aria-label="Add a screenshot"
                    className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-[10px] border-[1.5px] border-dashed border-[#D5D7DA] bg-app text-muted hover:border-ink hover:text-ink">
                    <Upload size={18} strokeWidth={1.8} /><span className="text-[11px] font-semibold leading-[13px]">Add</span>
                  </button>
                )}
                <input ref={file} type="file" accept="image/*" multiple hidden
                  onChange={(e) => { const list = Array.from(e.target.files ?? []); e.target.value = ""; void addPictures(list); }} />
              </div>
              <p className="text-xs leading-[15px] text-muted">Add up to 3 screenshots. You can also paste one into the box.</p>
              {shotError && <p role="alert" className="text-xs font-medium text-danger">{shotError}</p>}
            </div>
            {state.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{state.error}</p>}
            <button disabled={pending} className="min-h-12 rounded-xl bg-accent px-6 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Send feedback"}</button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
