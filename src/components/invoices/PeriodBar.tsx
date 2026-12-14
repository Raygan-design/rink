"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { cx, revealOnOpen } from "@/lib/utils";

const CHOICES: [string, string][] = [["this-month", "This month"], ["last-month", "Last month"], ["3m", "Last 3 months"], ["year", "This year"], ["all", "All time"]];

/**
 * The period for the Invoices screen (Figma F2): what you're looking at on the
 * left ("November 2026 · 4 invoices · GH₵1,650 in"), and a dropdown on the
 * right to change it — the common periods, then any month that has invoices.
 * Everything below follows it, except "Who still owes you".
 */
export function PeriodBar({ base, current, label, line, months, currencies, currency, defaultCurrency }: {
  base: string; current: string; label: string;
  /** "4 invoices · GH₵1,650 in" (left out on the Analytics tab) */
  line?: string;
  months: { key: string; label: string }[];
  /** more than one currency: a button to pick which one the numbers are in (Analytics only) */
  currencies?: { code: string; symbol: string; label: string; moneyIn: string }[];
  currency?: string;
  /** the one shown when the address has no currency */
  defaultCurrency?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const [curOpen, setCurOpen] = useState(false);
  const curBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!curOpen) return;
    const close = (e: MouseEvent) => { if (!curBox.current?.contains(e.target as Node)) setCurOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setCurOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [curOpen]);
  // the period and the currency are both kept in the address, so a change of one keeps the other
  const url = (period: string, cur?: string) => {
    const q = new URLSearchParams();
    if (period !== "this-month") q.set("period", period);
    if (cur && cur !== defaultCurrency) q.set("currency", cur);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  const go = (k: string) => { setOpen(false); router.push(url(k, currency), { scroll: false }); };
  const goCur = (c: string) => { setCurOpen(false); router.push(url(current, c), { scroll: false }); };
  const curNow = currencies?.find((c) => c.code === currency);
  const named = CHOICES.find(([k]) => k === current)?.[1] ?? label;
  const item = (k: string, l: string) => (
    <button key={k} type="button" role="menuitemradio" aria-checked={current === k} onClick={() => go(k)}
      className={cx("flex min-h-11 w-full items-center gap-2 rounded-[10px] px-3 md:min-h-10 text-left text-[13px] hover:bg-app", current === k ? "font-semibold" : "font-medium")}>
      <span className="flex-1">{l}</span>{current === k && <Check size={15} className="text-accent" />}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 md:min-h-11 md:flex-nowrap md:gap-4">
      <div className="min-w-0 flex-1 max-md:basis-[150px]">
        <h2 className="truncate font-display text-lg font-bold leading-[1.28] md:text-xl md:leading-[26px]">{label}</h2>
        {line && <p className="mt-px truncate text-xs text-muted md:mt-0.5 md:text-[13px] md:leading-4">{line}</p>}
      </div>
      {/* on a phone the two buttons stay together and drop under the month when they do not fit beside it */}
      <div className="flex shrink-0 items-center gap-2 max-md:ml-auto md:contents">
      {currencies && currencies.length > 1 && curNow && (
        <div ref={curBox} className="relative shrink-0">
          <button type="button" onClick={() => setCurOpen((o) => !o)} aria-haspopup="menu" aria-expanded={curOpen} aria-label={`Money shown in ${curNow.label}. Change currency`}
            className={cx("inline-flex h-10 items-center gap-1.5 rounded-xl border bg-surface pl-3 pr-2.5 text-[13px] font-semibold hover:bg-app md:gap-2 md:pl-3.5 md:pr-3", curOpen ? "border-accent" : "border-line")}>
            {curNow.symbol} <ChevronDown size={15} className={cx("text-muted transition", curOpen && "rotate-180")} />
          </button>
          {curOpen && (
            <div role="menu" ref={revealOnOpen} className="scroll-mb-5 absolute right-0 top-12 z-40 w-[min(330px,calc(100vw-32px))] rounded-2xl border border-line bg-surface p-2 shadow-[0_12px_32px_rgba(20,19,15,0.14)]">
              <p className="px-3 pb-1 pt-1 text-xs text-muted">Show your money in</p>
              {currencies.map((c) => (
                <button key={c.code} type="button" role="menuitemradio" aria-checked={c.code === currency} onClick={() => goCur(c.code)}
                  className={cx("flex min-h-11 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] hover:bg-app md:min-h-10", c.code === currency && "bg-app")}>
                  <span className="w-10 shrink-0 font-semibold">{c.symbol}</span>
                  <span className="min-w-0 flex-1 truncate text-muted">{c.label}</span>
                  <span className="font-display font-bold">{c.moneyIn}</span>
                  <span className="w-4 shrink-0">{c.code === currency && <Check size={15} className="text-accent" />}</span>
                </button>
              ))}
              <p className="mt-1.5 rounded-[10px] bg-app px-3 py-2.5 text-xs leading-[17px] text-muted">Each currency is counted on its own. Nothing is changed from one currency into another, so they never add up.</p>
            </div>
          )}
        </div>
      )}
      <div ref={box} className="relative shrink-0">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface pl-3 pr-2.5 text-[13px] font-semibold hover:bg-app md:gap-2 md:pl-3.5 md:pr-3">
          <CalendarDays size={16} className="text-muted" /> {named} <ChevronDown size={15} className={cx("text-muted transition", open && "rotate-180")} />
        </button>
        {open && (
          <div role="menu" ref={revealOnOpen} className="scroll-mb-5 absolute right-0 top-12 z-40 max-h-[70dvh] w-60 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(20,19,15,0.14)]">
            {CHOICES.map(([k, l]) => item(k, l))}
            {months.length > 0 && <>
              <div className="mx-2 my-1.5 border-t border-line" />
              <p className="px-3 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-muted">Pick a month</p>
              {months.map((m) => item(m.key, m.label))}
            </>}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
