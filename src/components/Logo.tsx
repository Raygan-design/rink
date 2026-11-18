import Link from "next/link";
import { LogoMark } from "@/components/LogoMark";
import { BRAND } from "@/lib/brand";

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 ${className}`}>
      {/* the website logo: the mark on its orange rounded square, then the name (brand guide: "Tile + name") */}
      <LogoMark size={30} tile />
      <span className="font-display text-[24px] font-bold leading-none tracking-[-0.02em]">{BRAND.name}</span>
    </Link>
  );
}
