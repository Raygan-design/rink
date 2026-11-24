import type { ReactNode } from "react";
import { BrandTile } from "@/components/BrandIcon";
import type { BarRow } from "@/lib/insights";
import { cx } from "@/lib/utils";

/** The pieces the Insights screens are made of (Figma D4, D5). */

/** White card: 20px in, rounded 20, a 14px title and an optional grey word after it. */
export function Panel({ title, aside, right, gap = true, titlePad = !gap, className, children }: { title: string; aside?: string; right?: ReactNode; gap?: boolean; /** 8px under the title when there is no gap (Top cards) */ titlePad?: boolean; className?: string; children: ReactNode }) {
  return (
    <section className={cx("flex min-w-0 flex-col rounded-[20px] border border-line bg-surface p-5", gap && "gap-2.5", className)}>
      <div className={cx("flex items-center gap-1.5", titlePad && "pb-2")}>
        <h2 className="text-sm font-semibold">{title}</h2>
        {aside && <span className="text-xs text-muted">{aside}</span>}
        {right && <span className="ml-auto">{right}</span>}
      </div>
      {children}
    </section>
  );
}

