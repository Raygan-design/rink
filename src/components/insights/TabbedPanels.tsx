"use client";

import { useState, type ReactNode } from "react";
import { cx } from "@/lib/utils";

/**
 * Several panels that sit side by side on a wide screen, and share one card slot on a phone or tablet with a switch on top
 * (so a phone sees one list at a time instead of a long stack of short cards).
 */
export function TabbedPanels({ tabs, cols, label }: { tabs: { key: string; label: string; node: ReactNode }[]; cols: 2 | 3; label: string }) {
  const [on, setOn] = useState(tabs[0]?.key);
  const cur = tabs.find((t) => t.key === on) ?? tabs[0];
  return (
    <>
      <div className="flex flex-col gap-2 lg:hidden">
        <div role="tablist" aria-label={label} className="grid gap-1 rounded-xl bg-subtle p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={cur.key === t.key} onClick={() => setOn(t.key)}
              className={cx("min-h-9 rounded-lg text-[13px] font-semibold transition", cur.key === t.key ? "bg-surface shadow-sm" : "text-muted")}>
              {t.label}
            </button>
          ))}
        </div>
        {cur.node}
      </div>
      <div className={cx("hidden items-start gap-4 lg:grid", cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2")}>
        {tabs.map((t) => <div key={t.key} className="min-w-0">{t.node}</div>)}
      </div>
    </>
  );
}
