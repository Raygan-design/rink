import Link from "next/link";
import { LogoMark } from "@/components/LogoMark";
import { BRAND } from "@/lib/brand";

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-[7px] ${className}`}>
      {/* proportions from the brand guide: name ≈ 1.05 × mark, gap ≈ 0.28 × mark */}
      <LogoMark size={23} />
      <span className="font-display text-[24px] font-bold leading-none tracking-[-0.02em]">{BRAND.name}</span>
    </Link>
  );
}
