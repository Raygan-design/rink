"use client";

import { useState, type ReactNode } from "react";
import { cx } from "@/lib/utils";

/**
 * Several panels that sit side by side on a wide screen. On a phone or tablet they share ONE card with the switch inside
 * at the top (Figma: 16px in, 12px between, a 38px pill switch with 32px options), so a phone sees one list at a time.
 */
export function TabbedPanels({ tabs, cols, label }: { tabs: { key: string; label: string; node: ReactNode }[]; cols: 2 | 3; label: string }) {
  const [on, setOn] = useState(tabs[0]?.key);
  const cur = tabs.find((t) => t.key === on) ?? tabs[0];
  return (
    <>
      <div className="tabs-card flex min-w-0 flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 md:px-5 md:py-[18px] lg:hidden [&>section]:border-0 [&>section]:bg-transparent [&>section]:p-0">
        <div role="tablist" aria-label={label} className="grid gap-0.5 rounded-full bg-subtle p-[3px]" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={cur.key === t.key} onClick={() => setOn(t.key)}
              className={cx("h-11 rounded-full text-[13px] transition", cur.key === t.key ? "bg-surface font-semibold text-ink shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "font-medium text-muted")}>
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
