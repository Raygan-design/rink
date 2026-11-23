import Link from "next/link";
import type { ReactNode } from "react";
import { Info, Lock } from "lucide-react";
import { NEXT_PLAN, PLAN_NAME, type PlanKey } from "@/lib/plan-limits";
import { cx } from "@/lib/utils";

/** A friendly "you've reached your plan's limit" box. Paid plans aren't on sale yet, so it says so. */
export function PlanNotice({ title, children, plan, className, bar }: { title: string; children?: ReactNode; plan: PlanKey; className?: string; bar?: { used: number; of: number } }) {
  const next = NEXT_PLAN[plan];
  return (
    <div role="status" className={cx("rounded-2xl bg-[#FFF4D6] p-4 text-[#7A5A00] md:p-5", className)}>
      <p className="flex items-start gap-2 text-[15px] font-semibold"><Info size={18} strokeWidth={2.2} aria-hidden className="mt-px shrink-0" /> {title}</p>
      {children && <p className="mt-1.5 text-sm leading-relaxed">{children}</p>}
      {bar && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#F0DC9A]" aria-hidden>
          <i className="block h-full rounded-full bg-[#C99A00]" style={{ width: `${Math.min(100, (bar.used / Math.max(1, bar.of)) * 100)}%` }} />
        </div>
      )}
      {next && (
        <p className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <Link href="/#pricing" className="rounded-xl bg-accent px-4 py-2 font-semibold text-white">See {PLAN_NAME[next]} and other plans</Link>
          <span className="text-[13px]">Paid plans are coming soon.</span>
        </p>
      )}
    </div>
  );
}

/** Small tag for a feature that needs a bigger plan. */
export function PlanTag({ plan }: { plan: PlanKey }) {
  return <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-[#FF5A36]"><Lock size={11} /> {PLAN_NAME[plan]}</span>;
}
