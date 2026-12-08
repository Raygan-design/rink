"use client";

import { X } from "lucide-react";
import { CURRENCIES, CURRENCY_WORD, type Currency } from "@/lib/currency";

/**
 * Shown once, the first time an invoice is made in a currency the owner has not used before
 * (Figma F4 · "first time in a second currency"). It sits at the bottom, beside the invoice and never over
 * the Next button, so they can keep typing. It slides up and beats like a heart a few times to be seen,
 * then rests, and stays until they close it.
 */
export function NewCurrencyNotice({ open, currency, before, analyticsHref, onClose }: {
  open: boolean; currency: Currency; /** the currencies used so far: the first is drawn beside the new one */ before: Currency[]; analyticsHref: string; onClose: () => void;
}) {
  if (!open) return null;
  const used = before.map((c) => CURRENCY_WORD[c]);
  const said = used.length > 1 ? `${used.slice(0, -1).join(", ")} and ${used[used.length - 1]}` : used[0];
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 bottom-[188px] z-[60] flex justify-center md:bottom-6 lg:left-[248px] lg:right-[372px] xl:right-[432px]">
      <div className="beat pointer-events-auto flex w-full max-w-[660px] items-center gap-3 rounded-[20px] border-2 border-accent bg-surface p-3.5 pl-4 shadow-[0_8px_32px_rgba(255,90,54,0.28),0_12px_40px_rgba(24,29,39,0.12)] md:gap-4">
        <div className="flex shrink-0 items-center max-sm:hidden" aria-hidden>
          <span className="grid h-[52px] w-[52px] place-items-center rounded-full border-[3px] border-surface bg-app font-display text-[15px] font-bold">{CURRENCIES[before[0] ?? "GHS"].symbol}</span>
          <span className="-ml-2 grid h-[52px] w-[52px] place-items-center rounded-full border-[3px] border-surface bg-accent font-display text-[15px] font-bold text-white">{CURRENCIES[currency].symbol}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold leading-tight">This invoice is in a new currency</p>
          <p className="mt-1 text-[13px] font-medium leading-[18px]">You have been invoicing in {said}. This one is in {CURRENCY_WORD[currency]}.</p>
          <p className="mt-1 text-[13px] leading-[18px] text-muted">Each currency is counted on its own. Nothing is changed from one to the other. In Analytics, use the currency button to see the numbers for each one.</p>
          <a href={analyticsHref} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 items-center rounded-[11px] bg-accent-soft px-3.5 text-[13px] font-semibold text-accent hover:brightness-95 md:hidden">Show me in Analytics</a>
        </div>
        <a href={analyticsHref} target="_blank" rel="noopener noreferrer" className="hidden min-h-10 shrink-0 items-center rounded-[11px] bg-accent-soft px-3.5 text-[13px] font-semibold text-accent hover:brightness-95 md:inline-flex">Show me in Analytics</a>
        <button type="button" onClick={onClose} aria-label="Close this message" className="grid h-10 w-10 shrink-0 place-items-center self-start rounded-full text-muted hover:bg-app hover:text-ink md:self-center"><X size={18} /></button>
      </div>
    </div>
  );
}
