import Link from "next/link";
import { LogoMark } from "@/components/LogoMark";
import { BRAND } from "@/lib/brand";
import { cx } from "@/lib/utils";

/**
 * The website logo: the mark on its orange rounded square, then the name
 * (brand guide: "Tile + name").
 *
 * `md` is the landing and sign-up size. `sm` is the dashboard sidebar and the
 * onboarding header in Figma: a 28px tile, the name at 22px, 8px apart.
 */
export function Logo({ href = "/", className = "", size = "md" }: { href?: string; className?: string; size?: "sm" | "md" }) {
  const sm = size === "sm";
  return (
    <Link href={href} className={cx("-my-2 inline-flex min-h-11 items-center", sm ? "gap-2" : "gap-2.5", className)}>
      <LogoMark size={sm ? 28 : 30} tile />
      <span className={cx("font-display font-bold leading-none tracking-[-0.02em]", sm ? "text-[22px]" : "text-[24px]")}>{BRAND.name}</span>
    </Link>
  );
}
