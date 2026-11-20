"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
import type { Currency } from "@/lib/currency";
import { CURRENCIES } from "@/lib/currency";
import { money } from "@/lib/invoices";
import { cx } from "@/lib/utils";

export interface ChartMonth { key: string; label: string; total: number; owed: number; on: boolean }

/** GH₵2k, GH₵1.5k, GH₵800: short money for the side of the chart. */
function short(currency: Currency, n: number) {
  const sym = CURRENCIES[currency].symbol;
  if (n >= 1_000_000) return `${sym}${+(n / 1_000_000).toFixed(1)}m`;
  if (n >= 1000) return `${sym}${+(n / 1000).toFixed(1)}k`;
  return `${sym}${Math.round(n)}`;
}

/** A round top for the chart: 1, 2, 2.5 or 5 times a power of ten. */
function niceTop(max: number) {
  if (max <= 0) return 4;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= max) return m * p;
  return 10 * p;
}

/**
 * Money in (Figma F2): money marked paid each month, with what's still owed on
 * invoices from that month stacked on top. Money up the side, light lines, the
 * chosen months in full colour and the rest faded, and a card with the
 * numbers when you point at (or tap) a month.
 */
export function MoneyChart({ months, currency }: { months: ChartMonth[]; currency: Currency }) {
  const [hover, setHover] = useState<number | null>(null);
  const empty = months.every((m) => !m.total && !m.owed);
  const top = niceTop(Math.max(...months.map((m) => m.total + m.owed)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const anyOn = months.some((m) => m.on);
  const m = (n: number) => money(currency, n);
  const shown = hover ?? (anyOn ? months.map((x) => x.on).lastIndexOf(true) : months.length - 1);
  const cur = months[shown];

  return (
    <section className="flex min-w-0 flex-col rounded-[20px] border border-line bg-surface">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b border-line px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold">Money in</h2>
          <p className="text-xs text-muted">Paid each month, and what&apos;s still owed</p>
        </div>
        <div className="flex items-center gap-3.5 text-xs font-medium text-muted">
          <span className="flex items-center gap-1.5"><i className="block h-2.5 w-2.5 rounded-[3px] bg-accent" /> Paid</span>
          <span className="flex items-center gap-1.5"><i className="block h-2.5 w-2.5 rounded-[3px] bg-[#FFC7B8]" /> Still owed</span>
        </div>
      </div>

      {empty ? (
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent"><BarChart3 size={22} /></span>
          <p className="text-sm font-semibold">No money recorded yet</p>
          <p className="max-w-[300px] text-xs text-muted">When you mark an invoice paid, it shows here, month by month.</p>
        </div>
      ) : (
        <div className="px-5 pb-4 pt-5">
          {/* money up the side, the bars, and the months under them, all lined up */}
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
            <div className="flex h-[200px] flex-col-reverse justify-between text-right text-[11px] text-muted">
              {ticks.map((t) => <span key={t} className="-my-[7px] leading-[14px]">{short(currency, t)}</span>)}
            </div>
            <div className="relative h-[200px] min-w-0" onMouseLeave={() => setHover(null)}>
              {ticks.map((t) => <i key={t} className={cx("absolute inset-x-0 block border-t", t === 0 ? "border-line" : "border-dashed border-[#EEEDE7]")} style={{ bottom: `${(t / top) * 100}%` }} />)}
              <div className="absolute inset-0 flex">
                {months.map((x, i) => {
                  const faded = anyOn && !x.on && hover !== i;
                  return (
                    <button key={x.key} type="button" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)}
                      aria-label={`${x.label}: ${m(x.total)} paid, ${m(x.owed)} still owed`}
                      className="relative flex h-full flex-1 items-end justify-center">
                      {hover === i && <span className="absolute inset-y-0 left-1/2 w-[80%] max-w-[64px] -translate-x-1/2 rounded-xl bg-app" />}
                      <span className={cx("relative flex w-[56%] max-w-[44px] flex-col justify-end transition-opacity", faded && "opacity-40")} style={{ height: `${((x.total + x.owed) / top) * 100}%` }}>
                        {x.owed > 0 && <i className="block rounded-t-md bg-[#FFC7B8]" style={{ height: `${(x.owed / (x.total + x.owed)) * 100}%` }} />}
                        {x.total > 0 && <i className={cx("block bg-accent", x.owed > 0 ? "" : "rounded-t-md")} style={{ height: `${(x.total / (x.total + x.owed)) * 100}%`, minHeight: 3 }} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <span />
            <div className="flex">
              {months.map((x, i) => <span key={x.key} className={cx("flex-1 text-center text-[11px]", hover === i || (hover === null && x.on) ? "font-semibold text-ink" : "text-muted")}>{x.label}</span>)}
            </div>
          </div>
          {cur && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-app px-3.5 py-2.5 text-xs">
              <span className="font-semibold">{monthName(cur.key)}</span>
              <span className="flex items-center gap-1.5 text-muted"><i className="block h-2 w-2 rounded-full bg-accent" /> Paid <b className="font-semibold text-ink">{m(cur.total)}</b></span>
              <span className="flex items-center gap-1.5 text-muted"><i className="block h-2 w-2 rounded-full bg-[#FFC7B8]" /> Still owed <b className="font-semibold text-ink">{m(cur.owed)}</b></span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const monthName = (key: string) => /^\d{4}-\d{2}$/.test(key)
  ? new Date(`${key}-15T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })
  : key;
