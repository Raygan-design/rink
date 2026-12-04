import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cx } from "@/lib/utils";

/** Small pieces shared by the landing and link shortener pages (Figma L1/L2/L3). */

/** MTN Mobile Money: yellow tile, black oval with "MTN" inside. */
export function MtnMark({ size = 26 }: { size?: number }) {
  const s = size / 48;
  return (
    <span aria-label="MTN Mobile Money" className="relative grid shrink-0 place-items-center overflow-hidden" style={{ width: size, height: size, borderRadius: Math.round(size * 0.29), background: "#FFCC00" }}>
      <span className="absolute rounded-[50%] border-solid border-ink" style={{ width: 36 * s, height: 22 * s, borderWidth: Math.max(1, 2.5 * s) }} />
      <span className="relative font-display font-bold leading-none text-ink" style={{ fontSize: 11 * s, letterSpacing: "-0.02em" }}>MTN</span>
    </span>
  );
}

/** Absa: red tile with a white lowercase "absa". */
export function AbsaMark({ size = 26 }: { size?: number }) {
  return (
    <span aria-label="Absa" className="grid shrink-0 place-items-center" style={{ width: size, height: size, borderRadius: Math.round(size * 0.29), background: "#AF1E2D" }}>
      <span className="font-bold leading-none text-white" style={{ fontSize: (13 * size) / 48, letterSpacing: "-0.04em" }}>absa</span>
    </span>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-[11px] font-bold uppercase tracking-[0.08em] text-accent xl:text-xs", className)}>{children}</p>;
}

export function Pill({ children, className, dot }: { children: ReactNode; className?: string; dot?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-[5px] text-xs font-semibold", className)}>
      {dot && <i className="block h-[7px] w-[7px] rounded-full" style={{ background: dot }} />}{children}
    </span>
  );
}

export function Tick({ children, dark, muted }: { children: ReactNode; dark?: boolean; muted?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className={cx("grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full", dark ? "bg-[#1F3B2E] text-[#7CE3A9]" : muted ? "bg-subtle text-muted" : "bg-ok-soft text-ok-ink")}>
        {muted ? <span className="text-[10px] font-bold">–</span> : <Check size={10} strokeWidth={3.5} />}
      </span>
      <span className={cx("font-medium", dark ? "text-white" : muted ? "text-muted" : "")}>{children}</span>
    </span>
  );
}

/** Section heading: eyebrow, big title, optional line under it. */
export function Heading({ eyebrow, title, sub, className, center, dark }: { eyebrow: string; title: ReactNode; sub?: ReactNode; className?: string; center?: boolean; dark?: boolean }) {
  return (
    <div className={cx("flex flex-col gap-3 xl:gap-4", center && "items-center text-center", className)}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className={cx("font-display text-[34px] font-bold leading-[37px] tracking-[-0.02em] md:text-[44px] md:leading-[48px] xl:text-[52px] xl:leading-[56px]", dark ? "text-white" : "text-ink")}>{title}</h2>
      {sub && <p className={cx("text-base leading-6 xl:text-lg xl:leading-7", dark ? "text-[#A4A7AE]" : "text-muted")}>{sub}</p>}
    </div>
  );
}

export const wrap = "mx-auto w-full max-w-[820px] xl:max-w-[1440px] px-6 xl:px-[120px]";
