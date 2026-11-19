"use client";

import { useState } from "react";
import type { DayCount } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";
import { Panel } from "@/components/insights/parts";

/**
 * Bars per day (Figma D4 "Visits and taps per day", D5 "Taps per day").
 * Light orange bars, today in full orange, the day under each bar.
 * On Insights the pill switches between visits and taps.
 */
export function DayChart({ title, days, show = "visits", switchable, height = 150 }: {
  title: string; days: DayCount[]; show?: "visits" | "taps"; switchable?: boolean;
  /** the bars and their labels, in px (150 on Insights, 140 for one card) */
  height?: number;
}) {
  const [what, setWhat] = useState(show);
  const values = days.map((d) => d[what]);
  const max = Math.max(1, ...values);
  const tall = height - 19 - 9; // room for the label, and the tallest bar stops a little short of the top
  const many = days.length > 7;
  const step = days.length > 31 ? 14 : 5;
  const pill = switchable && (
    <button type="button" onClick={() => setWhat(what === "visits" ? "taps" : "visits")} title="Switch between visits and taps"
      className="relative inline-flex items-center rounded-full bg-accent-soft px-2 py-[3px] text-[11px] font-semibold leading-[13px] text-[#C2371A] before:absolute before:-inset-2.5 before:content-[''] hover:brightness-95">
      {what === "visits" ? "Visits" : "Taps"}
    </button>
  );
  return (
    <Panel title={title} right={pill}>
      <div className={cx("flex items-end", many ? (days.length > 31 ? "gap-px" : "gap-1") : "gap-2.5")} style={{ height }}>
        {days.map((d, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <i title={`${d.label}: ${fmtNumber(values[i])} ${what}`}
              className={cx("block w-full rounded-[6px]", many && "rounded-[3px]", i === days.length - 1 ? "bg-accent" : "bg-[#FFC7B8]")}
              style={{ height: Math.max(4, Math.round((values[i] / max) * tall)) }} />
            <span className={cx("whitespace-nowrap text-[11px] text-muted", many && (i % step !== (days.length - 1) % step) && "invisible")}>{d.label}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
