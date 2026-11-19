"use client";

import { useMemo, useState } from "react";
import { cx, fmtNumber } from "@/lib/utils";

/**
 * "Visits and taps" on Home (Figma D1): an orange area for visits, an ink line
 * for taps, the last day marked. 7 / 14 / 30 days.
 */
export interface DayPoint { label: string; visits: number; taps: number }

const RANGES = [7, 14, 30] as const;

export function HomeChart({ days }: { days: DayPoint[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(14);
  const [hover, setHover] = useState<number | null>(null);
  const shown = days.slice(-range);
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
  const h = hover !== null ? shown[hover] : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* on a phone the title sits on its own line and the switch fills the width under it */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-2">
        <h2 className="text-sm font-semibold">Visits and taps</h2>
        <div className="flex gap-0.5 rounded-[10px] bg-subtle p-[3px] sm:ml-auto sm:inline-flex" role="group" aria-label="How many days">
          {RANGES.map((r) => (
            <button key={r} type="button" onClick={() => setRange(r)} aria-pressed={range === r}
              className={cx("flex-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs sm:flex-none sm:py-[5px]", range === r ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>{r} days</button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3.5 text-xs font-medium text-muted">
        <span className="flex items-center gap-1.5"><i className="block h-2 w-2 rounded-full bg-accent" /> Visits</span>
        <span className="flex items-center gap-1.5"><i className="block h-2 w-2 rounded-full bg-ink" /> Taps</span>
        {h && <span className="ml-auto text-ink"><b className="font-semibold">{h.label}</b> · {fmtNumber(h.visits)} visits · {fmtNumber(h.taps)} taps</span>}
      </div>
      <div className="relative min-h-[120px] flex-1">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[calc(100%-20px)] w-full overflow-visible" aria-hidden
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / r.width) * (shown.length - 1)); setHover(Math.max(0, Math.min(shown.length - 1, i))); }}>
          <defs>
            <linearGradient id="home-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FF5A36" stopOpacity="0.22" />
              <stop offset="1" stopColor="#FF5A36" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3].map((i) => <line key={i} x1="0" x2={W} y1={(i * H) / 3} y2={(i * H) / 3} stroke="#EEEDE7" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          {shown.length > 1 && <>
            <polygon points={`0,${H} ${line("visits")} ${W},${H}`} fill="url(#home-area)" />
            <polyline points={line("visits")} fill="none" stroke="#FF5A36" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <polyline points={line("taps")} fill="none" stroke="#14130F" strokeOpacity="0.85" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="#14130F" strokeOpacity="0.2" vectorEffect="non-scaling-stroke" />}
          </>}
        </svg>
        {/* the dot for today, drawn in HTML so it stays round */}
        {last && shown.length > 1 && (
          <i className="absolute block h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent"
            style={{ left: "100%", top: `calc((100% - 20px) * ${y(last.visits) / H})` }} />
        )}
        <div className="absolute inset-x-0 bottom-0 h-4">
          {labels.map(({ i, text }) => (
            <span key={i} className={cx("absolute text-[11px] text-muted", i === 0 ? "" : i === shown.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
              style={{ left: `${(x(i) / W) * 100}%` }}>{text}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
