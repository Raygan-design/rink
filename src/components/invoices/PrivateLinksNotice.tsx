"use client";

import { useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { ShieldAlert } from "lucide-react";
import { makeInvoiceLinksPrivate } from "@/app/dashboard/invoices/actions";
import { useModal } from "@/components/useModal";

/**
 * Old invoice links ended in the invoice number, so someone could guess them. This sits at the top of
 * Invoices while any exist, and swaps them for private links. The old links stop working, so the
 * window says so first and the owner sends them again.
 */
export function PrivateLinksNotice({ count, demo }: { count: number; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useModal(open, box, () => setOpen(false));
  if (count <= 0 && done === null) return null;
  const run = () => start(async () => {
    setError("");
    if (demo) { setDone(count); setOpen(false); return; }
    const r = await makeInvoiceLinksPrivate();
    if (r.ok) { setDone(r.count); setOpen(false); } else setError(r.error);
  });
  return (
    <>
      <section role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-accent-soft px-4 py-3 md:px-5">
        <ShieldAlert size={18} className="shrink-0 text-accent" />
        {done === null ? (
          <>
            <span className="min-w-[200px] flex-1 text-[13px]">
              <b className="font-semibold">{count === 1 ? "1 invoice link can be guessed." : `${count} invoice links can be guessed.`}</b>{" "}
              Anyone who guesses one can read that invoice. Make them private.
            </span>
            <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-xl bg-ink px-4 text-[13px] font-semibold text-white md:min-h-10">Make them private</button>
          </>
        ) : (
          <span className="min-w-[200px] flex-1 text-[13px]"><b className="font-semibold">{done === 1 ? "1 invoice link is private now." : `${done} invoice links are private now.`}</b> Send them again to the clients who still need them.</span>
        )}
      </section>
      {open && typeof document !== "undefined" && createPortal(
        <div ref={box} tabIndex={-1} className="fixed inset-0 z-50 flex items-end justify-center font-sans text-ink outline-none sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Make invoice links private">
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/40" />
          <div className="rise relative flex w-full flex-col gap-4 rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[480px] sm:rounded-3xl sm:p-7">
            <span className="mx-auto block h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <div>
              <h2 className="font-display text-[24px] font-bold leading-tight">Make your invoice links private?</h2>
              <p className="mt-2 text-sm text-muted">Each invoice gets a new link that nobody can guess. <b className="font-semibold text-ink">The old links stop working</b>, so a client who has an old link will see &ldquo;not found&rdquo;. Open the invoice and send the new link again.</p>
            </div>
            {error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{error}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setOpen(false)} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Not now</button>
              <button type="button" disabled={pending} onClick={run} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Working…" : "Make them private"}</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
