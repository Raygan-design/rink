"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { cx } from "@/lib/utils";

const CHOICES: [string, string][] = [["this-month", "This month"], ["last-month", "Last month"], ["3m", "Last 3 months"], ["year", "This year"], ["all", "All time"]];

/**
 * The period for the Invoices screen (Figma F2): what you're looking at on the
 * left ("November 2026 · 4 invoices · GH₵1,650 in"), and a dropdown on the
 * right to change it — the common periods, then any month that has invoices.
 * Everything below follows it, except "Who still owes you".
 */
export function PeriodBar({ base, current, label, line, months }: {
  base: string; current: string; label: string;
  /** "4 invoices · GH₵1,650 in" */
  line: string;
  months: { key: string; label: string }[];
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
  const go = (k: string) => { setOpen(false); router.push(k === "this-month" ? base : `${base}?period=${k}`, { scroll: false }); };
  const named = CHOICES.find(([k]) => k === current)?.[1] ?? label;
  const item = (k: string, l: string) => (
    <button key={k} type="button" role="menuitemradio" aria-checked={current === k} onClick={() => go(k)}
      className={cx("flex min-h-11 w-full items-center gap-2 rounded-[10px] px-3 md:min-h-10 text-left text-[13px] hover:bg-app", current === k ? "font-semibold" : "font-medium")}>
      <span className="flex-1">{l}</span>{current === k && <Check size={15} className="text-accent" />}
    </button>
  );
  return (
    <div className="flex items-center gap-3 md:min-h-11 md:gap-4">
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-display text-lg font-bold leading-[1.28] md:text-xl md:leading-[26px]">{label}</h2>
        <p className="mt-px truncate text-xs text-muted md:mt-0.5 md:text-[13px] md:leading-4">{line}</p>
      </div>
      <div ref={box} className="relative shrink-0">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface pl-3 pr-2.5 text-[13px] font-semibold hover:bg-app md:gap-2 md:pl-3.5 md:pr-3">
          <CalendarDays size={16} className="text-muted" /> {named} <ChevronDown size={15} className={cx("text-muted transition", open && "rotate-180")} />
        </button>
        {open && (
          <div role="menu" className="absolute right-0 top-12 z-40 max-h-[70dvh] w-60 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(20,19,15,0.14)]">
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
  );
}
