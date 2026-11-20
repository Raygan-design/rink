"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { cx } from "@/lib/utils";

const CHOICES: [string, string][] = [["this-month", "This month"], ["last-month", "Last month"], ["3m", "3 months"], ["year", "This year"], ["all", "All time"]];

/**
 * The period for the Invoices screen (Figma F2): This month · Last month ·
 * 3 months · This year · All time, or any month that has invoices. Everything
 * on the screen below follows it, except "Who still owes you".
 */
export function PeriodBar({ base, current, label, count, months }: {
  base: string; current: string; label: string; count: number;
  months: { key: string; label: string }[];
}) {
  const router = useRouter();
  const href = (k: string) => (k === "this-month" ? base : `${base}?period=${k}`);
  const picked = /^\d{4}-\d{2}$/.test(current);
  return (
    <div className="mb-4 flex flex-col gap-2.5 md:flex-row md:items-center md:gap-3">
      <div className="swipe-row -mx-5 gap-2 px-5 md:mx-0 md:px-0">
        <div className="inline-flex shrink-0 rounded-xl border border-line bg-surface p-1">
          {CHOICES.map(([k, l]) => (
            <Link key={k} href={href(k)} scroll={false} aria-current={current === k ? "page" : undefined}
              className={cx("whitespace-nowrap rounded-[9px] px-3 py-1.5 text-[13px]", current === k ? "bg-ink font-semibold text-white" : "font-medium text-muted hover:text-ink")}>{l}</Link>
          ))}
        </div>
        <label className={cx("relative inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold", picked ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
          <CalendarDays size={15} />
          <span>{picked ? label : "Pick a month"}</span>
          <select value={picked ? current : ""} aria-label="Pick a month" onChange={(e) => e.target.value && router.push(href(e.target.value), { scroll: false })}
            className="absolute inset-0 cursor-pointer opacity-0">
            <option value="">Pick a month</option>
            {months.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </label>
      </div>
      <p className="text-xs text-muted md:ml-auto">
        <b className="font-semibold text-ink">{label}</b> · {count === 1 ? "1 invoice" : `${count} invoices`}
      </p>
    </div>
  );
}
