"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
import type { Currency } from "@/lib/currency";
import { CURRENCIES } from "@/lib/currency";
import { money } from "@/lib/invoices";
import { cx } from "@/lib/utils";

/** money in the other currencies for the same month: shown in the card, never drawn as bars */
export interface ChartMonth { key: string; label: string; total: number; owed: number; on: boolean; others?: { currency: Currency; total: number; owed: number }[] }

/** "Paid GH₵1,650 · Owed GH₵2,400", leaving out a part that is nothing. */
const sayOther = (o: { currency: Currency; total: number; owed: number }) =>
  [o.total > 0 && `Paid ${money(o.currency, o.total)}`, o.owed > 0 && `Owed ${money(o.currency, o.owed)}`].filter(Boolean).join(" · ");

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
export function MoneyChart({ months, currency, only }: { months: ChartMonth[]; currency: Currency; /** several currencies: the plain name of the one drawn here, e.g. "cedis" */ only?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const empty = months.every((m) => !m.total && !m.owed);
  const top = niceTop(Math.max(...months.map((m) => m.total + m.owed)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const anyOn = months.some((m) => m.on);
  const m = (n: number) => money(currency, n);
  const shown = hover ?? (anyOn ? months.map((x) => x.on).lastIndexOf(true) : months.length - 1);
  const cur = months[shown];

  // the card with the numbers floats beside the month you point at (Figma: 163 x 79), the latest month until you do
  const PLOT = 178;
  const n = months.length;
  const curTop = cur ? PLOT * (1 - (cur.total + cur.owed) / top) : 0;
  const others = cur?.others ?? [];
  const tipTop = Math.min(PLOT - (67 + (others.length ? 28 + others.length * 21 : 0)), Math.max(-12, curTop - 10));
  const centre = (shown + 0.5) / n;
  const onRight = centre >= 0.5;

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-[20px] border border-line bg-surface p-[18px]">
      <div className="flex flex-wrap items-start gap-x-2 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <h2 className="text-[15px] font-semibold leading-[18px]">Money in</h2>
          <p className="text-xs leading-[15px] text-muted">{only ? `${only[0].toUpperCase()}${only.slice(1)} only · paid` : "Paid"} each month, and what&apos;s still owed</p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium leading-[15px] text-muted">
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
        /* money up the side (50px), the bars (178px tall, 12px below the top), and the months under them: 226px in all */
        <div className="grid h-[226px] grid-cols-[50px_minmax(0,1fr)] grid-rows-[12px_178px_8px_14px] gap-x-0.5 md:gap-x-2.5">
          <div className="relative col-start-1 row-start-2 flex h-[178px] flex-col-reverse justify-between text-right text-xs text-muted">
            {ticks.map((t) => <span key={t} className="-my-[7px] leading-[14px]">{short(currency, t)}</span>)}
          </div>
          <div className="relative col-start-2 row-start-2 h-[178px] min-w-0" onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => <i key={t} className={cx("absolute inset-x-0 block border-t", t === 0 ? "border-line" : "border-dashed border-[#F2F4F7]")} style={{ bottom: `${(t / top) * 100}%` }} />)}
            <div className="absolute inset-0 flex">
              {months.map((x, i) => {
                const faded = anyOn && !x.on && hover !== i;
                return (
                  <button key={x.key} type="button" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => setHover(i)}
                    aria-label={`${monthName(x.key)}: ${m(x.total)} paid, ${m(x.owed)} still owed${(x.others ?? []).map((o) => `. In other money: ${sayOther(o)}`).join("")}`}
                    className="relative flex h-full flex-1 items-end justify-center">
                    {hover === i && <span className="absolute inset-y-0 left-1/2 w-[80%] max-w-[64px] -translate-x-1/2 rounded-xl bg-app" />}
                    <span className={cx("relative flex w-[58%] max-w-[44px] flex-col justify-end transition-opacity", faded && "opacity-40")} style={{ height: `${((x.total + x.owed) / top) * 100}%` }}>
                      {x.owed > 0 && <i className="block rounded-t-md bg-[#FFC7B8]" style={{ height: `${(x.owed / (x.total + x.owed)) * 100}%` }} />}
                      {x.total > 0 && <i className={cx("block bg-accent", x.owed > 0 ? "" : "rounded-t-md")} style={{ height: `${(x.total / (x.total + x.owed)) * 100}%`, minHeight: 3 }} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {cur && (
              <div aria-hidden className={cx("pointer-events-none absolute z-10 flex flex-col gap-1.5 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-[0_8px_24px_rgba(24,29,39,0.1)]", others.length ? "w-[min(250px,72%)]" : "w-[min(163px,56%)]")}
                style={{ top: tipTop, ...(onRight ? { right: `calc(${(1 - centre) * 100}% + 32px)` } : { left: `calc(${centre * 100}% + 32px)` }) }}>
                <span className="text-xs font-semibold leading-[15px]">{monthName(cur.key)}</span>
                <span className="flex items-center gap-1.5 text-xs leading-[15px]"><i className="block h-2 w-2 rounded-[2px] bg-accent" /> Paid <b className="ml-auto font-semibold">{m(cur.total)}</b></span>
                <span className="flex items-center gap-1.5 text-xs leading-[15px]"><i className="block h-2 w-2 rounded-[2px] bg-[#FFC7B8]" /> Still owed <b className="ml-auto font-semibold">{m(cur.owed)}</b></span>
                {others.length > 0 && (
                  <div className="mt-0.5 flex flex-col gap-1 border-t border-line pt-2">
                    <span className="text-[11.5px] leading-[14px] text-muted">Also this month</span>
                    {others.map((o) => (
                      <span key={o.currency} className="flex gap-2 text-xs leading-[15px]"><b className="w-9 shrink-0 font-semibold">{CURRENCIES[o.currency].symbol}</b><span className="min-w-0">{sayOther(o)}</span></span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="col-start-2 row-start-4 flex">
            {months.map((x, i) => <span key={x.key} className={cx("flex-1 text-center text-xs leading-[14px]", hover === i || (hover === null && x.on) ? "font-semibold text-ink" : "text-muted")}>{x.label}</span>)}
          </div>
        </div>
      )}
    </section>
  );
}

const monthName = (key: string) => /^\d{4}-\d{2}$/.test(key)
  ? new Date(`${key}-15T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })
  : key;
