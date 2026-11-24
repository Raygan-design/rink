import type { ReactNode } from "react";
import { cx } from "@/lib/utils";

/** The pieces the Insights screens are made of (Figma D4, D5). */

/** White card: 20px in, rounded 20, a 14px title and an optional grey word after it. */
export function Panel({ title, aside, right, gap = true, titlePad = !gap, big, quiet, className, children }: { title: string; aside?: string; right?: ReactNode; gap?: boolean; /** the main cards (Top cards, Where they came from, Countries, Devices): 20px in, 14px gaps, 15px title. The others are 18px/20px in, 12px gaps, 14px title. */ big?: boolean; /** the switch above says what this is, so on a phone (inside the switch card) the title is left out */ quiet?: boolean; /** 8px under the title when there is no gap (Top cards) */ titlePad?: boolean; className?: string; children: ReactNode }) {
  return (
    <section className={cx("flex min-w-0 flex-col rounded-[20px] border border-line bg-surface p-4", big ? "md:p-5" : "md:px-5 md:py-[18px]", gap && (big ? "gap-3 md:gap-3.5" : "gap-3"), className)}>
      <div className={cx("flex items-center gap-1.5", titlePad && "pb-2", quiet && "[.tabs-card_&]:hidden")}>
        <h2 className={cx("font-semibold", big ? "text-[15px]" : "text-sm")}>{title}</h2>
        {aside && <span className={cx("hidden text-xs text-muted sm:inline", big && "font-medium")}>{aside}</span>}
        {right && <span className="ml-auto">{right}</span>}
      </div>
      {children}
    </section>
  );
}

