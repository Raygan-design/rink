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

/** A number with its name above and, on Insights, what it means below. */
export function Stat({ label, value, note, phoneNote, big = true }: { label: string; value: string; note?: string; /** shorter words on a phone (Figma Phone · Insights) */ phoneNote?: string; big?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-[20px] border border-line bg-surface p-4">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={cx("truncate font-display font-bold", big ? "text-[26px] leading-[33px]" : "text-[22px] leading-[28px]")}>{value}</p>
      {note && <p className={cx("text-[11px] text-muted", phoneNote && "hidden md:block")}>{note}</p>}
      {phoneNote && <p className="text-[11px] text-muted md:hidden">{phoneNote}</p>}
    </div>
  );
}

/**
 * Rows with a share and a bar. The biggest row's bar fills 78.5% of the line
 * (as in Figma), the rest are measured against it.
 */
export function Bars({ rows, empty = "Nothing yet." }: { rows: BarRow[]; empty?: string }) {
  if (!rows.length) return <p className="py-2 text-[13px] text-muted">{empty}</p>;
  const top = Math.max(1, ...rows.map((r) => r.pct));
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <div key={r.label} className="flex flex-col gap-[5px]">
          <div className="flex items-center gap-2">
            {r.tile && <BrandTile k={r.tile} size={20} radius={6} />}
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{r.label}</span>
            <span className="text-[13px] font-semibold">{r.pct}%</span>
          </div>
          <span className="block h-1.5 rounded-[3px] bg-subtle">
            <i className="block h-full rounded-[3px] bg-accent" style={{ width: `${r.pct ? Math.max(1.5, (r.pct / top) * 78.5) : 0}%` }} />
          </span>
          {r.note && <p className="text-[11px] text-muted">{r.note}</p>}
        </div>
      ))}
    </div>
  );
}
