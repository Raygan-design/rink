"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CURRENCIES, CURRENCY_WORD, type Currency } from "@/lib/currency";
import { useModal } from "@/components/useModal";

/**
 * Shown once, the first time an invoice is made in a currency the owner has not used before
 * (Figma F4 · "first time in a second currency"). A short card at the bottom, beside the invoice and never
 * over the Next button, so they can keep typing. It slides up and beats like a heart a few times to be
 * seen, then rests. "Close" is the main button; "Learn more" opens the full window with the whole story.
 */
export function NewCurrencyNotice({ open, currency, before, analyticsHref, onClose }: {
  open: boolean; currency: Currency; /** the currencies used so far: the first is drawn beside the new one */ before: Currency[]; analyticsHref: string; onClose: () => void;
}) {
  const [more, setMore] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useModal(open && more, box, () => { setMore(false); onClose(); });
  if (!open) return null;
  const used = before.map((c) => CURRENCY_WORD[c]);
  const said = used.length > 1 ? `${used.slice(0, -1).join(", ")} and ${used[used.length - 1]}` : used[0];
  const close = () => { setMore(false); onClose(); };
  const discs = (size: number, text: string) => (
    <div className="flex shrink-0 items-center" aria-hidden>
      <span className="grid place-items-center rounded-full border-[3px] border-surface bg-app font-display font-bold" style={{ width: size, height: size, fontSize: text }}>{CURRENCIES[before[0] ?? "GHS"].symbol}</span>
      <span className="grid place-items-center rounded-full border-[3px] border-surface bg-accent font-display font-bold text-white" style={{ width: size, height: size, fontSize: text, marginLeft: -size / 6 }}>{CURRENCIES[currency].symbol}</span>
    </div>
  );

  if (more && typeof document !== "undefined") {
    return createPortal(
      <div ref={box} tabIndex={-1} className="fixed inset-0 z-[70] flex items-center justify-center p-4 font-sans text-ink outline-none" role="dialog" aria-modal="true" aria-labelledby="new-currency-title">
        <button type="button" aria-label="Close" onClick={close} className="absolute inset-0 bg-ink/55" />
        <div className="rise relative flex w-full max-w-[520px] flex-col items-center gap-4 rounded-3xl bg-surface px-6 pb-6 pt-8 text-center shadow-[0_24px_60px_rgba(24,29,39,0.3)] sm:px-8">
          {discs(72, "20px")}
          <h2 id="new-currency-title" className="font-display text-[24px] font-bold leading-tight">This invoice is in a new currency</h2>
          <p className="text-[15px]">You have been invoicing in {said}. This one is in {CURRENCY_WORD[currency]}.</p>
          <div className="w-full rounded-[14px] bg-accent-soft p-4 text-left text-sm leading-[21px]">
            <p><b className="font-semibold">Each currency is counted on its own.</b> Nothing is changed from one to the other.</p>
            <p className="mt-2">In Analytics, use the currency button to see the numbers for each one.</p>
          </div>
          <div className="flex w-full flex-col-reverse gap-2.5 sm:flex-row">
            <a href={analyticsHref} target="_blank" rel="noopener noreferrer" onClick={close} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-app">Show me in Analytics</a>
            <button type="button" onClick={close} className="min-h-12 flex-1 rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:brightness-95">Got it</button>
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 bottom-[188px] z-[60] flex justify-center md:bottom-6 lg:left-[248px] lg:right-[372px] xl:right-[432px]">
      <div className="beat pointer-events-auto flex w-full max-w-[600px] items-center gap-3 rounded-[20px] border-2 border-accent bg-surface p-3.5 pl-4 shadow-[0_8px_32px_rgba(255,90,54,0.28),0_12px_40px_rgba(24,29,39,0.12)] flex-wrap md:gap-4">
        <span className="hidden sm:block lg:hidden xl:block">{discs(52, "15px")}</span>
        <div className="min-w-[200px] flex-1">
          <p className="font-display text-base font-bold leading-tight">This invoice is in a new currency</p>
          <p className="mt-1 text-[13px] leading-[18px] text-muted">You have been invoicing in {said}. This one is in {CURRENCY_WORD[currency]}.</p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => setMore(true)} className="min-h-10 rounded-[10px] border border-line px-3.5 text-[13px] font-semibold hover:bg-app">Learn more</button>
          <button type="button" onClick={close} className="min-h-10 rounded-[10px] bg-accent px-4 text-[13px] font-semibold text-white hover:brightness-95">Close</button>
        </div>
      </div>
    </div>
  );
}
