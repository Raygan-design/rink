"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Lock } from "lucide-react";
import { LockTag, LockTrigger } from "@/components/plan/PlanLock";
import { rangeLock } from "@/lib/plan-copy";
import { RANGES } from "@/lib/analytics";
import { BottomSheet } from "@/components/BottomSheet";
import { cx } from "@/lib/utils";
import { PLAN_LIMITS, PLAN_NAME, type PlanKey } from "@/lib/plan-limits";

/** The smallest paid plan that keeps this many days of history. */
const planWith = (days: number): "Starter" | "Pro" => (PLAN_NAME[(["starter", "pro"] as PlanKey[]).find((p) => PLAN_LIMITS[p].historyDays >= days) ?? "pro"] as "Starter" | "Pro");

/**
 * 7 / 30 / 90 days (Figma D4 top bar). Ranges longer than `maxDays` are shown
 * locked, because the plan doesn't keep that much history.
 * On a phone (`short`) it is one button, "Last 7 days", that opens "Choose a period".
 */
export function RangeTabs({ base, current, maxDays = 90, short }: { base: string; current: number; maxDays?: number; /** one button and a sheet, on a phone (Figma Phone · Insights) */ short?: boolean }) {
  const [open, setOpen] = useState(false);
  if (short) {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-semibold">
          Last {current} days <ChevronDown size={15} className="text-muted" />
        </button>
        {open && (
          <BottomSheet title="Choose a period" half={300} onClose={() => setOpen(false)}>
            <div className="flex flex-col px-3 pb-4">
              {RANGES.map((r) => {
                const locked = r > maxDays;
                const row = "flex min-h-[52px] items-center gap-3 rounded-xl px-3 text-left text-[15px]";
                const label = `Last ${r} days`;
                return locked ? (
                  <LockTrigger key={r} lock={rangeLock(r)} className={cx(row, "w-full font-medium text-[#666C77]")}>
                    <span className="flex-1">{label}</span>
                    <LockTag tag={planWith(r)} />
                  </LockTrigger>
                ) : (
                  <Link key={r} href={`${base}?range=${r}`} onClick={() => setOpen(false)} aria-current={current === r ? "true" : undefined}
                    className={cx(row, "hover:bg-app", current === r ? "font-semibold" : "font-medium")}>
                    <span className="flex-1">{label}</span>
                    {current === r && <Check size={18} className="text-accent" />}
                  </Link>
                );
              })}
            </div>
          </BottomSheet>
        )}
      </>
    );
  }
  const item = "inline-flex items-center gap-1 rounded-[9px] px-3.5 py-[7px] text-[13px]";
  return (
    <div className="inline-flex gap-0.5 rounded-xl bg-subtle p-1">
      {RANGES.map((r) =>
        r > maxDays ? (
          <LockTrigger key={r} lock={rangeLock(r)} title={`${r} days: ${planWith(r)} plan`} className={cx(item, "font-medium text-[#666C77] hover:text-ink")}>
            <Lock size={11} strokeWidth={2.2} /> {r} days
          </LockTrigger>
        ) : (
          <Link key={r} href={`${base}?range=${r}`} aria-current={current === r ? "page" : undefined}
            className={cx(item, current === r ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>
            {r} days
          </Link>
        ),
      )}
    </div>
  );
}
