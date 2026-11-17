import Link from "next/link";
import { BRAND } from "@/lib/brand";

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="grid h-7 w-7 place-items-center rounded-[10px] bg-accent">
        <span className="h-3 w-3 rounded-full border-[2.5px] border-white" />
      </span>
      <span className="font-display text-[22px] font-bold">{BRAND.name}</span>
    </Link>
  );
}
