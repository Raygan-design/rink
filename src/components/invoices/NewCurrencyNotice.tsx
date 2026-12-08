"use client";

import { useRef } from "react";
import { createPortal } from "react-dom";
import { CURRENCIES, CURRENCY_WORD, type Currency } from "@/lib/currency";
import { useModal } from "@/components/useModal";

/**
 * Shown once, the first time an invoice is made in a currency the owner has not used before
 * (Figma F4 · "first time in a second currency"). It is a window with a dimmed screen behind it,
 * so it is seen: after this, Analytics shows each currency on its own, and nothing is converted.
 */
export function NewCurrencyNotice({ open, currency, before, analyticsHref, onClose }: {
  open: boolean; currency: Currency; before: Currency[]; analyticsHref: string; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useModal(open, box, onClose);
  if (!open || typeof document === "undefined") return null;
  const used = before.map((c) => CURRENCY_WORD[c]);
  const said = used.length > 1 ? `${used.slice(0, -1).join(", ")} and ${used[used.length - 1]}` : used[0];
  return createPortal(
    <div ref={box} tabIndex={-1} className="fixed inset-0 z-50 flex items-center justify-center p-4 font-sans text-ink outline-none" role="dialog" aria-modal="true" aria-labelledby="new-currency-title">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/55" />
      <div className="rise relative flex w-full max-w-[520px] flex-col items-center gap-4 rounded-3xl bg-surface px-6 pb-6 pt-8 text-center shadow-[0_24px_60px_rgba(24,29,39,0.3)] sm:px-8">
        <div className="flex items-center" aria-hidden>
          <span className="grid h-[72px] w-[72px] place-items-center rounded-full border-4 border-surface bg-app font-display text-xl font-bold">{CURRENCIES[before[0]].symbol}</span>
          <span className="-ml-2.5 grid h-[72px] w-[72px] place-items-center rounded-full border-4 border-surface bg-accent font-display text-xl font-bold text-white">{CURRENCIES[currency].symbol}</span>
        </div>
        <h2 id="new-currency-title" className="font-display text-[24px] font-bold leading-tight">This invoice is in a new currency</h2>
        <p className="text-[15px]">You have been invoicing in {said}. This one is in {CURRENCY_WORD[currency]}.</p>
        <div className="w-full rounded-[14px] bg-accent-soft p-4 text-left text-sm leading-[21px]">
          <p><b className="font-semibold">Each currency is counted on its own.</b> Nothing is changed from one to the other.</p>
          <p className="mt-2">In Analytics, use the currency button to see the numbers for each one.</p>
        </div>
        <div className="flex w-full flex-col-reverse gap-2.5 sm:flex-row">
          <a href={analyticsHref} target="_blank" rel="noopener noreferrer" onClick={onClose} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-app">Show me in Analytics</a>
          <button type="button" onClick={onClose} className="min-h-12 flex-1 rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:brightness-95">Got it</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
