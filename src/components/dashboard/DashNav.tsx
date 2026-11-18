"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Home, Link2, LogOut, ReceiptText, Settings, Smartphone } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { Logo } from "@/components/Logo";
import { CopyButton } from "@/components/CopyButton";
import { cx } from "@/lib/utils";

/** Five places. Smart page lives inside Page; bio links live inside Links; clients live inside Invoices. */
const NAV = [
  { href: "/dashboard", label: "Home", icon: Home, also: [] as string[], exact: true },
  { href: "/dashboard/editor", label: "Page", icon: Smartphone, also: ["/dashboard/smart"] },
  { href: "/dashboard/links", label: "Links", icon: Link2, also: ["/dashboard/bio-links"] },
  { href: "/dashboard/invoices", label: "Invoices", icon: ReceiptText, also: [] as string[] },
  { href: "/dashboard/analytics", label: "Insights", icon: BarChart3, also: [] as string[] },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, also: [] as string[] },
];

function useActive() {
  const path = usePathname();
  const hit = (href: string) => path === href || path.startsWith(href + "/");
  return (n: (typeof NAV)[number]) => (n.exact ? path === n.href : hit(n.href) || n.also.some(hit));
}

export interface NavUser { name: string; avatar: string | null; accent: string; plan: string }

/** A small count beside a menu item, e.g. clients who say they have paid. */
export type NavCounts = Partial<Record<string, number>>;

export function Sidebar({ pageUrl, display, user, counts = {} }: { pageUrl: string; display: string; user: NavUser; counts?: NavCounts }) {
  const active = useActive();
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-3.5 pb-4 pt-6 md:flex">
      <Logo href="/dashboard" className="mb-6 px-3" />
      <nav className="flex flex-col gap-1">
        {NAV.map((n) => {
          const on = active(n);
          return (
            <Link key={n.href} href={n.href}
              className={cx("flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm", on ? "bg-subtle font-semibold" : "font-medium text-muted hover:bg-app hover:text-ink")}>
              <n.icon size={19} strokeWidth={on ? 2.2 : 1.8} /> {n.label}
              {(counts[n.href] ?? 0) > 0 && (
                <span aria-label={`${counts[n.href]} needing a look`} className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-ok px-1.5 text-[11px] font-bold text-white">{counts[n.href]}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto space-y-2">
        <div className="rounded-[14px] bg-app p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ok"><i className="block h-1.5 w-1.5 rounded-full bg-ok" /> Your page is live</p>
          <div className="mt-1 flex items-center gap-1">
            <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[13px] font-semibold hover:underline">{display}</a>
            <CopyButton text={pageUrl} />
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-[12px] p-2">
          <Link href="/dashboard/settings" className="flex min-w-0 flex-1 items-center gap-2.5">
            {user.avatar
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={user.avatar} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
              : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: user.accent }}>{(user.name || "?").slice(0, 1).toUpperCase()}</span>}
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{user.name}</span>
            <span className="shrink-0 rounded-full bg-app px-2 py-0.5 text-[10px] font-semibold text-muted">{user.plan}</span>
          </Link>
          <form action={signOut}>
            <button type="submit" title="Log out" aria-label="Log out" className="rounded-lg p-2 text-muted hover:bg-app hover:text-ink"><LogOut size={16} /></button>
          </form>
        </div>
      </div>
    </aside>
  );
}

/** The bottom bar on a phone. Settings is left out: your picture in the top bar opens it. */
export function TabBar({ counts = {} }: { counts?: NavCounts }) {
  const active = useActive();
  const tabs = NAV.filter((n) => n.href !== "/dashboard/settings");
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex justify-between border-t border-line bg-surface px-2 pb-[max(env(safe-area-inset-bottom),10px)] pt-1.5 md:hidden">
      {tabs.map((n) => (
        <Link key={n.href} href={n.href} aria-current={active(n) ? "page" : undefined} className={cx("flex min-w-0 flex-1 flex-col items-center gap-1 py-1.5 text-[11px]", active(n) ? "font-semibold text-ink" : "font-medium text-muted")}>
          <span className="relative">
            <n.icon size={22} strokeWidth={active(n) ? 2.2 : 1.8} />
            {(counts[n.href] ?? 0) > 0 && <i aria-hidden className="absolute -right-1.5 -top-0.5 block h-2.5 w-2.5 rounded-full border-2 border-surface bg-ok" />}
          </span>
          {n.label}
        </Link>
      ))}
    </nav>
  );
}
