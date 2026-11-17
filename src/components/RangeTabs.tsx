import Link from "next/link";
import { Lock } from "lucide-react";
import { RANGES } from "@/lib/analytics";
import { cx } from "@/lib/utils";

/** Ranges longer than `maxDays` are shown locked, because the plan doesn't keep that much history. */
export function RangeTabs({ base, current, maxDays = 90 }: { base: string; current: number; maxDays?: number }) {
  return (
    <div className="inline-flex rounded-xl bg-subtle p-1">
      {RANGES.map((r) =>
        r > maxDays ? (
          <span key={r} title="Longer history is on a bigger plan" className="inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-[13px] font-medium text-muted/60">
            <Lock size={11} /> {r} days
          </span>
        ) : (
          <Link key={r} href={`${base}?range=${r}`} className={cx("rounded-lg px-3.5 py-1.5 text-[13px]", current === r ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>
            {r} days
          </Link>
        ),
      )}
    </div>
  );
}
