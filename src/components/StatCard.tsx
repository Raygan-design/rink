import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import { cx } from "@/lib/utils";

/**
 * A number card (Figma D1 · Home "Numbers", the 4 cards): the name of the number at the top, and at the bottom
 * the number with one line under it: the change (arrow, percentage, what it is compared with) or a few plain
 * words. The two pieces are pinned top and bottom, so every card in a row is the same height whatever it holds.
 * The number has the line to itself, so a long figure never pushes anything out. Big numbers arrive already
 * shortened (900K, 1.2M: see compactNumber); `full` is the whole figure for a tap or hover.
 * Computer: 128px tall, 20px side / 18px top and bottom padding, 28px number. Phone: the same layout scaled
 * (112px tall, 14px padding, 24px number).
 */
export interface StatChange { text: string; good: boolean; after: string }

export function StatCard({ label, value, full, change, note, noteTone = "muted", tone, empty }: {
  label: string; value: string; full?: string;
  change?: StatChange | null; note?: string; noteTone?: "muted" | "bad"; tone?: "bad";
  /** first-time look: the number is a soft dash and the line under it says when it fills up */
  empty?: boolean;
}) {
  const sign = change?.text.trim()[0];
  const flat = !!change && /^[+\-−]?0(\.0+)?%$/.test(change.text.trim());
  const Icon = flat ? ArrowRight : sign === "-" || sign === "−" ? TrendingDown : TrendingUp;
  const colour = flat ? "text-muted" : change?.good ? "text-ok-ink" : "text-danger";
  return (
    <div title={full && full !== value ? full : undefined}
      className={cx("flex min-h-[112px] min-w-0 flex-col justify-between gap-1.5 overflow-clip rounded-2xl border border-line bg-surface p-3.5 md:rounded-[20px] md:px-5 md:py-[18px]", empty ? "md:min-h-[128px]" : "md:h-[128px] md:min-h-0")}>
      <p className="truncate text-xs font-medium text-muted md:text-[13px]">{label}</p>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className={cx("whitespace-nowrap font-display text-[24px] font-bold leading-normal tracking-[-0.03em] md:text-[28px]", tone === "bad" && "text-danger", empty && "text-[#d0d5dd]")}>{value}</p>
        {change ? (
          <p className="flex min-w-0 items-center gap-1 text-[11.5px] leading-normal text-muted md:gap-[5px] md:text-[12.5px]">
            <Icon aria-hidden strokeWidth={2.4} className={cx("size-3.5 shrink-0 md:size-4", colour)} />
            <span className={cx("shrink-0 text-xs font-semibold md:text-[13px]", colour)}>{change.text}</span>
            <span className="truncate">{change.after}</span>
          </p>
        ) : note ? <p className={cx("line-clamp-2 text-[11.5px] leading-normal md:line-clamp-2 md:text-[12.5px]", noteTone === "bad" ? "text-danger" : "text-muted")}>{note}</p> : null}
      </div>
    </div>
  );
}
