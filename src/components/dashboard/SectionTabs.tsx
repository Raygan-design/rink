import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/utils";

/** Segmented tabs that are real links, for screens that live inside one menu item. */
export function SectionTabs({ items, className }: { items: { href: string; label: ReactNode; on?: boolean }[]; className?: string }) {
  return (
    <div className={cx("inline-flex rounded-xl bg-subtle p-1", className)}>
      {items.map((x) => (
        <Link key={x.href} href={x.href}
          className={cx("flex items-center justify-center gap-1.5 rounded-[9px] px-4 py-3.5 text-[13px] md:py-2", x.on ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>
          {x.label}
        </Link>
      ))}
    </div>
  );
}

export const PAGE_TABS = (on: "content" | "design" | "smart", base = "/dashboard") => [
  { href: `${base}/editor`, label: "Content", on: on === "content" },
  { href: `${base}/editor?mode=design`, label: "Design", on: on === "design" },
  { href: `${base}/editor?mode=smart`, label: "Smart", on: on === "smart" },
];

export const LINK_TABS = (on: "short" | "places", base = "/dashboard") => [
  { href: `${base}/links`, label: "Short links", on: on === "short" },
  { href: `${base}/bio-links`, label: "Link tracking", on: on === "places" },
];
