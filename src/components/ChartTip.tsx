"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

/**
 * The small dark label that follows your finger or mouse over a chart ("Mon 18 Nov · 251 views"), shared by every
 * chart in the dashboard. `x` is how far across the chart the point is, 0 to 100 (%); `y` is the point's height in px
 * from the top of the chart. Near either edge the label leans inward so it is never cut off.
 */
export function ChartTip({ x, y = 0, yPct, children }: { x: number; y?: number; /** instead of y: the point's height as % of the chart */ yPct?: number; children: ReactNode }) {
  const shift = x < 14 ? "-8%" : x > 86 ? "-92%" : "-50%";
  return (
    <div role="status" className="pointer-events-none absolute z-20 whitespace-nowrap rounded-[10px] bg-ink px-2.5 py-1.5 text-xs font-semibold leading-[17px] text-white shadow-[0_8px_20px_rgba(24,29,39,0.28)]"
      style={{ left: `${x}%`, top: yPct !== undefined ? `calc(${yPct}% - 10px)` : y - 8, transform: `translate(${shift}, -100%)` }}>
      {children}
    </div>
  );
}

/** One line of the rich tip: a dot, the name and the day's number. `ring` draws the dot as an outline. */
export type TipRow = { label: string; value: string; color: string; ring?: boolean; first?: boolean };

/** The tip's size: 188 wide, 10/12 padding, a 15px title, five 17px rows 4px apart. Used by the placement maths too. */
export const RICH_TIP_W = 188;
export const rich_tip_h = (rows: number) => 10 + 15 + 6 + rows * 17 + (rows - 1) * 4 + 10;

/**
 * The taller dark card for the Overview chart: the day's title, then every number for that day, the chosen one first.
 * `left` and `top` are px inside the chart's box (the caller keeps it inside).
 */
export function ChartCard({ left, top, title, rows }: { left: number; top: number; title: string; rows: TipRow[] }) {
  return (
    <div role="status" className="pointer-events-none absolute z-20 flex flex-col gap-1.5 rounded-[10px] bg-ink px-3 py-2.5 shadow-[0_8px_20px_rgba(24,29,39,0.28)]"
      style={{ left, top, width: RICH_TIP_W }}>
      <span className="text-xs font-normal leading-[15px] text-white/70">{title}</span>
      <div className="flex flex-col gap-1">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-1.5 text-xs leading-[17px]">
            <i aria-hidden className="block h-2 w-2 shrink-0 rounded-full" style={r.ring ? { border: `1.5px solid ${r.color}` } : { background: r.color }} />
            <span className={r.first ? "min-w-0 flex-1 truncate font-semibold text-white" : "min-w-0 flex-1 truncate font-normal text-white/85"}>{r.label}</span>
            <span className="font-semibold text-white">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Hover on a computer, drag or tap on a phone, for a chart with `count` evenly spaced points. Put `ref` on the box
 * that covers the chart and spread `bind` on it; `index` is the point being looked at (null when none). On a phone the
 * label stays until you tap somewhere else, and a vertical swipe still scrolls the page.
 */
export function useScrub(count: number, label = "Chart") {
  const [index, setIndex] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const at = (e: PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || count < 1) return;
    const f = r.width ? (e.clientX - r.left) / r.width : 0;
    setIndex(Math.max(0, Math.min(count - 1, Math.round(f * (count - 1)))));
  };
  useEffect(() => {
    if (index === null) return;
    const away = (e: globalThis.PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setIndex(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [index]);
  // keyboard: Tab to the chart, then the arrows (or Home and End) step through the points, Escape lets go
  const step = (e: KeyboardEvent) => {
    if (count < 1) return;
    const last = count - 1, cur = index ?? last;
    const to = e.key === "ArrowRight" || e.key === "ArrowUp" ? (index === null ? last : Math.min(last, cur + 1))
      : e.key === "ArrowLeft" || e.key === "ArrowDown" ? (index === null ? last : Math.max(0, cur - 1))
      : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (e.key === "Escape") { setIndex(null); return; }
    if (to === null) return;
    e.preventDefault();
    setIndex(to);
  };
  const bind = {
    tabIndex: 0,
    role: "group" as const,
    "aria-label": `${label}. Use the arrow keys to move between points.`,
    onKeyDown: step,
    onFocus: () => setIndex((i) => (i === null && count > 0 ? count - 1 : i)),
    onBlur: () => setIndex(null),
    onPointerMove: at,
    onPointerDown: at,
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse") setIndex(null); },
    onPointerCancel: () => setIndex(null),
    style: { touchAction: "pan-y" } as CSSProperties,
  };
  return { index, ref, bind };
}
