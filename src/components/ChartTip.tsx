"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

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

/**
 * Hover on a computer, drag or tap on a phone, for a chart with `count` evenly spaced points. Put `ref` on the box
 * that covers the chart and spread `bind` on it; `index` is the point being looked at (null when none). On a phone the
 * label stays until you tap somewhere else, and a vertical swipe still scrolls the page.
 */
export function useScrub(count: number) {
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
  const bind = {
    onPointerMove: at,
    onPointerDown: at,
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse") setIndex(null); },
    onPointerCancel: () => setIndex(null),
    style: { touchAction: "pan-y" } as CSSProperties,
  };
  return { index, ref, bind };
}
