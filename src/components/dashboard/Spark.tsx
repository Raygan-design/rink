import { cx } from "@/lib/utils";

/**
 * The little bar chart in a stat tile (Figma: 7 bars, 7px wide, 24px tall,
 * the last one orange).
 */
export function Spark({ values, className }: { values: number[]; className?: string }) {
  const max = Math.max(1, ...values);
  return (
    <span aria-hidden className={cx("flex h-6 shrink-0 items-end gap-[2px]", className)}>
      {values.map((v, i) => (
        <i key={i} className={cx("block w-[7px] rounded-[2px]", i === values.length - 1 ? "bg-accent" : "bg-line")}
          style={{ height: `${Math.max(3, Math.round((v / max) * 24))}px` }} />
      ))}
    </span>
  );
}
