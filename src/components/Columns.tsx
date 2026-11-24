"use client";

import { useEffect, useRef, useState } from "react";
import { ChartTip } from "@/components/ChartTip";
import { cx } from "@/lib/utils";

/**
 * Bars you can hover or tap: each shows its number in a small dark label. Used for clicks per day, best day and best
 * time. Bars are real buttons, so a keyboard can step through them too, and each has its numbers as its spoken name.
 */
export interface Column { label: string; value: number; /** the words in the label, e.g. "Mon 18 Nov · 14 clicks" */ tip: string }

export function Columns({ items, height: wide = 120, heightPhone, active, gap = 8, maxBar, radius = 6, labelEvery = 1, tint = "#FFC7B8", hoverTint = "#FF8E70", className }: {
  items: Column[]; height?: number; /** a shorter chart on a phone (under 768px wide) */ heightPhone?: number;
  /** the bar shown in full orange (today, the best day) */
  active?: number | null;
  gap?: number; maxBar?: number; radius?: number;
  /** show a label under every n-th bar (and always the active one) */
  labelEvery?: number; tint?: string; hoverTint?: string; className?: string;
}) {
  const [on, setOn] = useState<number | null>(null);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    if (heightPhone === undefined) return;
    const q = window.matchMedia("(max-width: 767px)");
    const set = () => setPhone(q.matches);
    set();
    q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, [heightPhone]);
  const height = phone && heightPhone !== undefined ? heightPhone : wide;
  const box = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...items.map((i) => i.value));
  const bar = height - 28;
  useEffect(() => {
    if (on === null) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOn(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [on]);
  const n = items.length;
  return (
    <div ref={box} className={cx("relative", className)} style={{ height }} onMouseLeave={() => setOn(null)}>
      <div className="flex h-full items-end" style={{ gap }}>
        {items.map((it, i) => {
          const h = Math.max(4, Math.round((it.value / max) * bar));
          const hot = on === i;
          return (
            <button key={i} type="button" aria-label={it.tip}
              onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn((c) => (c === i ? null : c))} onClick={() => setOn(i)}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 outline-none">
              <i className={cx("block w-full transition-colors", hot && "ring-2 ring-accent/30")}
                style={{ height: h, maxWidth: maxBar, background: i === active ? "#FF5A36" : hot ? hoverTint : tint, borderRadius: radius }} />
              <span className="h-3 whitespace-nowrap text-[11px] leading-3 text-muted md:text-xs">{i % labelEvery === 0 || i === active ? it.label : ""}</span>
            </button>
          );
        })}
      </div>
      {on !== null && <ChartTip x={((on + 0.5) / n) * 100} y={height - 18 - Math.max(4, Math.round((items[on].value / max) * bar))}>{items[on].tip}</ChartTip>}
    </div>
  );
}
