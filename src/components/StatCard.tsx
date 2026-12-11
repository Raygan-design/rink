import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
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

export function StatCard({ label, value, full, change, note, noteTone = "muted", tone, empty, href, more, foot, tall }: {
  label: string; value: string; full?: string;
  change?: StatChange | null; note?: string; noteTone?: "muted" | "bad"; tone?: "bad";
  /** first-time look: the number is a soft dash and the line under it says when it fills up */
  empty?: boolean;
  /** makes the whole card a link to the screen with the detail; `more` says what is there (spoken, and shown as a tooltip) */
  href?: string; more?: string;
  /** a small line under the number, after a hairline (the money in other currencies); `tall` makes room for it on every card in the row */
  foot?: ReactNode; tall?: boolean;
}) {
  const sign = change?.text.trim()[0];
  const flat = !!change && /^[+\-−]?0(\.0+)?%$/.test(change.text.trim());
  const Icon = flat ? ArrowRight : sign === "-" || sign === "−" ? TrendingDown : TrendingUp;
  const colour = flat ? "text-muted" : change?.good ? "text-ok-ink" : "text-danger";
  const cls = cx("group relative flex min-h-[112px] min-w-0 flex-col justify-between gap-1.5 overflow-clip rounded-2xl border border-line bg-surface p-3.5 md:rounded-[20px] md:px-5 md:py-[18px]", empty ? "md:min-h-[128px]" : tall ? "md:min-h-[158px]" : "md:h-[128px] md:min-h-0",
    href && "row-tap outline-none transition hover:border-[#D5D7DA] hover:shadow-[0_4px_14px_rgba(20,19,15,0.06)] focus-visible:border-ink");
  const inner = (
    <>
      {href && <ChevronRight aria-hidden size={16} className="absolute right-3 top-3.5 text-[#98A2B3] transition group-hover:translate-x-0.5 group-hover:text-ink md:right-4 md:top-4" />}
      <p className="break-words pr-5 text-xs font-medium leading-4 text-muted md:text-[13px]">{label}</p>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className={cx("truncate whitespace-nowrap font-display font-bold leading-[1.286] tracking-[-0.03em]", value.length > 12 ? "text-[20px] md:text-[22px]" : "text-[24px] md:text-[28px]", tone === "bad" && "text-danger", empty && "text-[#d0d5dd]")}>{value}</p>
        {change ? (
          <p className="flex min-w-0 items-center gap-1 text-[11.5px] leading-[1.28] text-muted md:gap-[5px] md:text-[12.5px]">
            <Icon aria-hidden strokeWidth={2.4} className={cx("size-3.5 shrink-0 md:size-4", colour)} />
            <span className={cx("shrink-0 text-xs font-semibold md:text-[13px]", colour)}>{change.text}</span>
            <span className="truncate">{change.after}</span>
          </p>
        ) : note ? <p className={cx("line-clamp-2 text-[11.5px] leading-[1.2] md:line-clamp-2 md:text-[12.5px]", noteTone === "bad" ? "text-danger" : "text-muted")}>{note}</p> : null}
        {foot && <div className="mt-1.5 border-t border-line pt-2 text-[11.5px] leading-[1.3] text-muted md:text-xs">{foot}</div>}
      </div>
    </>
  );
  return href
    ? <Link href={href} aria-label={`${label}: ${full ?? value}. ${more ?? "See the detail"}`} title={more} className={cls}>{inner}</Link>
    : <div title={full && full !== value ? full : undefined} className={cls}>{inner}</div>;
}
