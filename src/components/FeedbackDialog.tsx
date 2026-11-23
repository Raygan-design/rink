"use client";

import { useActionState, useState } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { sendFeedback, type FeedbackState } from "@/app/dashboard/feedback-action";
import { cx } from "@/lib/utils";

const KINDS: [string, string][] = [["idea", "An idea"], ["problem", "Something's wrong"], ["love", "Something I love"], ["other", "Other"]];

/** "Send feedback": what kind, what to say, send. Opens from the account menu, Settings and the sidebar. */
export function FeedbackDialog({ open, onClose, demo }: { open: boolean; onClose: () => void; demo?: boolean }) {
  const [state, action, pending] = useActionState<FeedbackState, FormData>(async (prev, fd) => demo ? { ok: true } : sendFeedback(prev, fd), {});
  const [kind, setKind] = useState("idea");
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center font-sans text-ink sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Send feedback">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <div className="rise relative flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(24,29,39,0.25)] sm:max-w-[480px] sm:rounded-3xl sm:p-7">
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
                className="w-full resize-none rounded-xl border border-line bg-app px-3.5 py-3 text-base placeholder:text-muted/70 focus:border-ink focus:bg-surface sm:text-sm" />
            </label>
            {state.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{state.error}</p>}
            <button disabled={pending} className="min-h-12 rounded-xl bg-accent px-6 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Send feedback"}</button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
