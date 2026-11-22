import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import { cx } from "@/lib/utils";

/**
 * A number card (Figma V3 "Number cards · every case"): the name of the number,
 * the number on its own line, then one line under it with the change (arrow,
 * percentage, what it is compared with) or a few plain words. The number has
 * the line to itself, so a long figure never pushes anything out, and every
 * card on a screen is the same height. Big numbers arrive already shortened
 * (900K, 1.2M: see compactNumber); `full` is the whole figure for a tap or hover.
 */
export interface StatChange { text: string; good: boolean; after: string }

export function StatCard({ label, value, full, change, note, noteTone = "muted", tone }: {
  label: string; value: string; full?: string;
  change?: StatChange | null; note?: string; noteTone?: "muted" | "bad"; tone?: "bad";
}) {
  const sign = change?.text.trim()[0];
  const flat = !!change && /^[+\-−]?0(\.0+)?%$/.test(change.text.trim());
  const Icon = flat ? ArrowRight : sign === "-" || sign === "−" ? TrendingDown : TrendingUp;
  const colour = flat ? "text-muted" : change?.good ? "text-ok-ink" : "text-danger";
  return (
    <div title={full && full !== value ? full : undefined}
      className="flex h-[128px] min-w-0 flex-col gap-1.5 rounded-[20px] border border-line bg-surface p-4 md:px-5 md:pb-[18px] md:pt-5">
      <p className="truncate text-[13px] font-medium text-muted">{label}</p>
      <p className={cx("whitespace-nowrap font-display text-[26px] font-bold leading-[34px] md:text-[28px]", tone === "bad" && "text-danger")}>{value}</p>
      {change ? (
        <p className="flex min-w-0 items-start gap-1.5 text-xs leading-4 text-muted">
          <Icon size={14} strokeWidth={2.4} aria-hidden className={cx("mt-px shrink-0", colour)} />
          <span className={cx("shrink-0 font-semibold", colour)}>{change.text}</span>
          <span className="line-clamp-2">{change.after}</span>
        </p>
      ) : note ? <p className={cx("line-clamp-2 text-xs leading-4", noteTone === "bad" ? "font-medium text-danger" : "text-muted")}>{note}</p> : null}
    </div>
  );
}
