import Link from "next/link";
import { RANGES } from "@/lib/analytics";
import { cx } from "@/lib/utils";

export function RangeTabs({ base, current }: { base: string; current: number }) {
  return (
    <div className="inline-flex rounded-xl bg-subtle p-1">
      {RANGES.map((r) => (
        <Link key={r} href={`${base}?range=${r}`} className={cx("rounded-lg px-3.5 py-1.5 text-[13px]", current === r ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>
          {r} days
        </Link>
      ))}
    </div>
  );
}
