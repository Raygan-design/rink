"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AtSign, BarChart3, Home, Link2, LogOut, Settings, Sparkles, Zap } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { Logo } from "@/components/Logo";
import { CopyButton } from "@/components/CopyButton";
import { cx } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Home", icon: Home, exact: true },
  { href: "/dashboard/editor", label: "Page", icon: Link2 },
  { href: "/dashboard/smart", label: "Smart page", icon: Sparkles },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/bio-links", label: "Bio links", icon: AtSign },
  { href: "/dashboard/links", label: "Short links", icon: Zap },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function useActive() {
  const path = usePathname();
  return (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));
}

export function Sidebar({ pageUrl, display }: { pageUrl: string; display: string }) {
  const active = useActive();
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-4 pb-6 pt-7 md:flex">
      <Logo href="/dashboard" className="mb-7 px-3" />
      <nav className="flex flex-col gap-1">
        {NAV.map(({ href, label, icon: Icon, exact }) => (
          <Link key={href} href={href}
            className={cx("flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm", active(href, exact) ? "bg-subtle font-semibold" : "font-medium text-muted hover:bg-app")}>
            <Icon size={19} strokeWidth={active(href, exact) ? 2.2 : 1.8} /> {label}
          </Link>
        ))}
        <form action={signOut}>
          <button type="submit" className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium text-muted hover:bg-app">
            <LogOut size={19} strokeWidth={1.8} /> Log out
          </button>
        </form>
      </nav>
      <div className="mt-auto rounded-[14px] bg-app p-3.5">
        <p className="text-xs font-medium text-muted">Your page</p>
        <div className="mt-1.5 flex items-center gap-1">
          <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[13px] font-semibold">{display}</a>
          <CopyButton text={pageUrl} />
        </div>
      </div>
    </aside>
  );
}

export function TabBar() {
  const active = useActive();
  const items = NAV.filter((n) => n.label !== "Short links" && n.label !== "Smart page");
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-between border-t border-line bg-surface px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 md:hidden">
      {items.map(({ href, label, icon: Icon, exact }) => (
        <Link key={href} href={href} className={cx("flex flex-1 flex-col items-center gap-1 py-1 text-[10px]", active(href, exact) ? "font-semibold text-accent" : "font-medium text-muted")}>
          <Icon size={22} strokeWidth={active(href, exact) ? 2.2 : 1.8} /> {label}
        </Link>
      ))}
    </nav>
  );
}
