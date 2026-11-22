import Link from "next/link";
import { Lock } from "lucide-react";
import { RANGES } from "@/lib/analytics";
import { cx } from "@/lib/utils";

/**
 * 7 / 30 / 90 days (Figma D4 top bar). Ranges longer than `maxDays` are shown
 * locked, because the plan doesn't keep that much history.
 */
export function RangeTabs({ base, current, maxDays = 90, short }: { base: string; current: number; maxDays?: number; /** "7d" on a phone (Figma Phone · Insights) */ short?: boolean }) {
  const item = cx("inline-flex items-center gap-1 rounded-[9px] text-[13px]", short ? "px-3 py-2.5" : "px-3.5 py-[7px]");
  return (
    <div className="inline-flex gap-0.5 rounded-xl bg-subtle p-1">
      {RANGES.map((r) =>
        r > maxDays ? (
          <span key={r} title="Longer history is on a bigger plan" className={cx(item, "font-medium text-[#717680]")}>
            <Lock size={11} strokeWidth={2.2} /> {short ? `${r}d` : `${r} days`}
          </span>
        ) : (
          <Link key={r} href={`${base}?range=${r}`} aria-current={current === r ? "page" : undefined}
            className={cx(item, current === r ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>
            {short ? `${r}d` : `${r} days`}
          </Link>
        ),
      )}
    </div>
  );
}
