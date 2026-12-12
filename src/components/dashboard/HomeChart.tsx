"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { useMemo, useState } from "react";
import { ChartTip, useScrub } from "@/components/ChartTip";
import { planFor, resolve } from "@/lib/range";
import { PLAN_NAME } from "@/lib/plan-limits";
import { cx, fmtNumber } from "@/lib/utils";

/**
 * "Visits and taps" on Home (Figma D1): an orange area for visits, a lighter apricot line
 * for taps, the last day marked. 7 / 14 / 30 days.
 */
export interface DayPoint { label: string; visits: number; taps: number }

const RANGES = [7, 14, 30] as const;

export function HomeChart({ days, maxDays = 30 }: { days: DayPoint[]; /** how many days back this plan may look; longer tabs are locked */ maxDays?: number }) {
  // the first tab the plan allows: 14 days when there is room for it, otherwise 7
  const [range, setRange] = useState<(typeof RANGES)[number]>(maxDays >= 14 ? 14 : 7);
  const shown = days.slice(-range);
  const { index: hover, ref, bind } = useScrub(shown.length, "Visits and taps per day");
  const W = 1000, H = 170;
  const max = Math.max(4, ...shown.map((d) => Math.max(d.visits, d.taps))) * 1.1;
  const x = (i: number) => (shown.length < 2 ? 0 : (i / (shown.length - 1)) * W);
  const y = (v: number) => H - (v / max) * H;
  const line = (k: "visits" | "taps") => shown.map((d, i) => `${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join(" ");
  const labels = useMemo(() => {
    const n = shown.length; if (!n) return [];
    const idx = [0, Math.round((n - 1) / 4), Math.round((n - 1) / 2), Math.round(((n - 1) * 3) / 4), n - 1];
    return [...new Set(idx)].map((i) => ({ i, text: i === n - 1 ? "Today" : shown[i].label }));
  }, [shown]);
  const last = shown[shown.length - 1];
  const dayName = (i: number) => (i === shown.length - 1 ? "Today" : shown[i].label);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* on a phone the title sits on its own line and the switch fills the width under it */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-2">
        <h2 className="text-sm font-semibold">Visits and taps</h2>
        <div className="flex gap-0.5 rounded-[10px] bg-subtle p-[3px] sm:ml-auto sm:inline-flex" role="group" aria-label="How many days">
          {RANGES.map((r) => r > maxDays ? (
            // longer than the plan keeps: shown, but locked, with the plan that has it
            <Link key={r} href="/dashboard/settings?tab=billing" title={`${r} days is on the ${PLAN_NAME[planFor(resolve(String(r) as "14" | "30", "2000-01-31")!, "2000-01-31")]} plan and above`}
              className="flex flex-1 items-center justify-center gap-1 whitespace-nowrap min-h-11 rounded-lg px-2.5 text-xs font-medium text-muted hover:text-ink sm:min-h-0 sm:flex-none sm:py-2">
              <Lock size={11} strokeWidth={2.2} aria-hidden /> {r} days
            </Link>
          ) : (
            <button key={r} type="button" onClick={() => setRange(r)} aria-pressed={range === r}
              className={cx("min-h-11 flex-1 whitespace-nowrap rounded-lg px-2.5 text-xs sm:min-h-0 sm:flex-none sm:py-2", range === r ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>{r} days</button>
          ))}
        </div>
      </div>
      <p className="sr-only">
        In the last {shown.length} days: {fmtNumber(shown.reduce((a, d) => a + d.visits, 0))} visits and {fmtNumber(shown.reduce((a, d) => a + d.taps, 0))} taps.
        Today: {fmtNumber(last?.visits ?? 0)} visits and {fmtNumber(last?.taps ?? 0)} taps.
        Most visits in one day: {fmtNumber(Math.max(0, ...shown.map((d) => d.visits)))}.
      </p>
      <div className="flex items-center gap-3.5 text-xs font-medium text-muted">
        <span className="flex items-center gap-1.5" title="Someone opens your page"><i className="block h-2 w-2 rounded-full bg-accent" /> Visits</span>
        <span className="flex items-center gap-1.5" title="Someone taps a card on your page"><i className="block h-2 w-2 rounded-full bg-[#D97F14]" /> Taps</span>
      </div>
      <div className="relative min-h-[120px] flex-1">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[calc(100%-20px)] w-full overflow-visible" aria-hidden
          >
          <defs>
            <linearGradient id="home-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FF5A36" stopOpacity="0.22" />
              <stop offset="1" stopColor="#FF5A36" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3].map((i) => <line key={i} x1="0" x2={W} y1={(i * H) / 3} y2={(i * H) / 3} stroke="#F2F4F7" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          {shown.length > 1 && <>
            <polygon points={`0,${H} ${line("visits")} ${W},${H}`} fill="url(#home-area)" />
            <polyline points={line("visits")} fill="none" stroke="#FF5A36" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <polyline points={line("taps")} fill="none" stroke="#D97F14" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </>}
        </svg>
        {/* the dot for today, drawn in HTML so it stays round */}
        {last && shown.length > 1 && (
          <i className="absolute block h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent"
            style={{ left: "100%", top: `calc((100% - 20px) * ${y(last.visits) / H})` }} />
        )}
        {/* hover or drag across the chart: a guide line, a dot on each line and the day's numbers */}
        <div ref={ref} {...bind} className="absolute inset-x-0 top-0 h-[calc(100%-20px)] cursor-crosshair select-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
          {hover !== null && shown.length > 1 && (() => {
            const px = (x(hover) / W) * 100;
            return (
              <>
                <i aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-ink/20" style={{ left: `${px}%` }} />
                <span aria-hidden className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#D97F14]" style={{ left: `${px}%`, top: `${(y(shown[hover].taps) / H) * 100}%` }} />
                <span aria-hidden className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent" style={{ left: `${px}%`, top: `${(y(shown[hover].visits) / H) * 100}%` }} />
                <ChartTip x={px} yPct={(y(Math.max(shown[hover].visits, shown[hover].taps)) / H) * 100}>
                  <span className="mb-0.5 block font-normal text-white/70">{dayName(hover)}</span>
                  <span className="flex items-center gap-1.5"><i className="block h-2 w-2 rounded-full bg-accent" /> {fmtNumber(shown[hover].visits)} {shown[hover].visits === 1 ? "visit" : "visits"}</span>
                  <span className="flex items-center gap-1.5"><i className="block h-2 w-2 rounded-full bg-[#D97F14]" /> {fmtNumber(shown[hover].taps)} {shown[hover].taps === 1 ? "tap" : "taps"}</span>
                </ChartTip>
              </>
            );
          })()}
        </div>
        <div className="absolute inset-x-0 bottom-0 h-4">
          {labels.map(({ i, text }) => (
            <span key={i} className={cx("absolute text-xs text-muted", i === 0 ? "" : i === shown.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
              style={{ left: `${(x(i) / W) * 100}%` }}>{text}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
