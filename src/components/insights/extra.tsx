import { Download, Lock } from "lucide-react";
import { Panel } from "@/components/insights/parts";
import type { CountRow, StatsExtra } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";

/** The newer analytics panels, shared by Insights and a short link's own page (Figma "Best day", "Best time", "Browser", "All time"). */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Bars for the days of the week (best one in full orange). */
export function BestDay({ extra, what }: { extra: StatsExtra; what: string }) {
  const max = Math.max(1, ...extra.weekdays);
  const best = extra.bestDay;
  return (
    <Panel title="Best day" aside={`when ${what}`}>
      {!best ? <p className="py-6 text-[13px] text-muted">Nothing yet.</p> : (
        <>
          <div className="flex h-[120px] items-end gap-2.5">
            {extra.weekdays.map((n, i) => (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <i title={`${DAYS[i]}: ${fmtNumber(n)}`} className={cx("block w-full max-w-[34px] rounded-md", i === best.index ? "bg-accent" : "bg-[#FFC7B8]")} style={{ height: Math.max(4, Math.round((n / max) * 96)) }} />
                <span className="text-xs text-muted">{DAYS[i]}</span>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-[#535862]">{best.label} is the best day: {fmtNumber(best.n)}.</p>
        </>
      )}
    </Panel>
  );
}

/** Bars for the 24 hours of the day, in your time. */
export function BestTime({ extra, what }: { extra: StatsExtra; what: string }) {
  const max = Math.max(1, ...extra.hours);
  const best = extra.bestHour;
  const tick = (h: number) => (h % 6 === 0 ? (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`) : "");
  return (
    <Panel title="Best time" aside="hour of the day, your time">
      {!best ? <p className="py-6 text-[13px] text-muted">Nothing yet.</p> : (
        <>
          <div className="flex h-[120px] items-end gap-[3px]">
            {extra.hours.map((n, h) => (
              <div key={h} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <i title={`${h}:00 · ${fmtNumber(n)}`} className={cx("block w-full rounded-[3px]", h === best.index ? "bg-accent" : "bg-[#FFC7B8]")} style={{ height: Math.max(3, Math.round((n / max) * 96)) }} />
                <span className="h-3 whitespace-nowrap text-[11px] leading-3 text-muted">{tick(h)}</span>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-[#535862]">Most {what} come around {best.label}.</p>
        </>
      )}
    </Panel>
  );
}

/** A list where each line has its count and share ("38 · 60%"). */
export function CountPanel({ title, aside, rows, empty = "Nothing yet.", accent }: { title: string; aside?: string; rows: CountRow[]; empty?: string; accent?: (i: number) => string | undefined }) {
  const top = Math.max(1, ...rows.map((r) => r.pct));
  return (
    <Panel title={title} aside={aside} className="min-w-0">
      {rows.length === 0 ? <p className="py-2 text-[13px] text-muted">{empty}</p> : (
        <div className="flex flex-col gap-3">
          {rows.map((r, i) => (
            <div key={r.label} className="flex flex-col gap-1.5">
              <div className="flex items-baseline gap-2 text-[13px]">
                <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
                <span className="shrink-0 text-muted">{fmtNumber(r.n)} · {r.pct}%</span>
              </div>
              <span className="block h-1.5 rounded-[3px] bg-subtle"><i className="block h-full rounded-[3px] bg-accent" style={{ width: `${Math.max(2, (r.pct / top) * 100)}%`, background: accent?.(i) }} /></span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/** Totals since the beginning, whatever period is chosen above. */
export function AllTime({ title = "All time", aside, items }: { title?: string; aside: string; items: [string, string][] }) {
  return (
    <Panel title={title} aside={aside}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4">
        {items.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <p className="text-xs text-muted">{k}</p>
            <p className="mt-0.5 truncate font-display text-[22px] font-bold leading-tight">{v}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Download the numbers as a spreadsheet. On a plan without it the button is shown with the plan that has it. */
export function CsvButton({ extra, className }: { extra: StatsExtra; className?: string }) {
  const base = "inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-semibold";
  if (extra.canExport) {
    return <a href={extra.exportHref} download data-no-progress className={cx(base, "hover:bg-app active:scale-[0.97]", className)}><Download size={15} /> Download CSV</a>;
  }
  return (
    <span title="Downloads are on the Starter plan and above" aria-disabled className={cx(base, "cursor-not-allowed text-muted", className)}>
      <Lock size={14} /> Download CSV <span className="rounded-full bg-subtle px-2 py-[2px] text-[11px] font-semibold text-muted">Starter</span>
    </span>
  );
}
