import Link from "next/link";
import { LogoMark } from "@/components/LogoMark";
import { BRAND } from "@/lib/brand";

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={28} />
      <span className="font-display text-[22px] font-bold">{BRAND.name}</span>
    </Link>
  );
}
