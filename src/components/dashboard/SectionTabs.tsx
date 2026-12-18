"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { usePlanLock } from "@/components/plan/PlanLock";
import type { LockKey } from "@/lib/plan-copy";
import { cx } from "@/lib/utils";

/** Segmented tabs that are real links, for screens that live inside one menu item. */
export function SectionTabs({ items, className }: { items: { href: string; label: ReactNode; on?: boolean; /** a locked tab: tapping it opens this upgrade window instead of going there */ lock?: LockKey }[]; className?: string }) {
  const plan = usePlanLock();
  return (
    <nav aria-label="Sections" className={cx("inline-flex gap-0.5 rounded-xl bg-subtle p-1", className)}>
      {items.map((x) => x.lock && plan ? (
        <button key={x.href} type="button" onClick={() => plan.ask(x.lock!)}
          className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-4 py-3.5 text-[13px] font-medium text-muted hover:text-ink max-[339px]:px-3 max-[299px]:px-2.5 md:py-2">
          {x.label}
        </button>
      ) : (
        <Link key={x.href} href={x.href} aria-current={x.on ? "page" : undefined}
          className={cx("flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-4 py-3.5 text-[13px] max-[339px]:px-3 max-[299px]:px-2.5 md:py-2", x.on ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>
          {x.label}
        </Link>
      ))}
    </nav>
  );
}

export const PAGE_TABS = (on: "content" | "design" | "smart", base = "/dashboard") => [
  { href: `${base}/editor`, label: "Content", on: on === "content" },
  { href: `${base}/editor?mode=design`, label: "Design", on: on === "design" },
  { href: `${base}/editor?mode=smart`, label: "Smart", on: on === "smart" },
];

