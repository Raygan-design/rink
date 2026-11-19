"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Check, ChevronDown, Copy, Home, Link2, LogOut, ReceiptText, Settings, Smartphone } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { Logo } from "@/components/Logo";
import { ShareModal } from "@/components/editor/extras";
import { cx } from "@/lib/utils";

/**
 * The six places, as in the Figma sidebar. Smart page lives inside Page; bio
 * links inside Links; clients inside Invoices.
 */
const NAV = [
  { href: "/dashboard", label: "Home", icon: Home, also: [] as string[], exact: true },
  { href: "/dashboard/editor", label: "Page", icon: Smartphone, also: ["/dashboard/smart"] },
  { href: "/dashboard/links", label: "Links", icon: Link2, also: ["/dashboard/bio-links"] },
  { href: "/dashboard/invoices", label: "Invoices", icon: ReceiptText, also: [] as string[] },
  { href: "/dashboard/analytics", label: "Insights", icon: BarChart3, also: [] as string[] },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, also: [] as string[] },
];

/** The sample-data dashboard (/demo/dash) uses the same menu with its own addresses. */
const DEMO_BASE = "/demo/dash";
const toDemo = (href: string) => href.replace(/^\/dashboard/, DEMO_BASE);

function useActive(demo: boolean) {
  const path = usePathname();
  const hit = (href: string) => path === href || path.startsWith(href + "/");
  return (n: (typeof NAV)[number]) => {
    const href = demo ? toDemo(n.href) : n.href;
    const also = demo ? n.also.map(toDemo) : n.also;
    return n.exact ? path === href : hit(href) || also.some(hit);
  };
}

export interface NavUser { name: string; avatar: string | null; accent: string; plan: string }

/** A small count beside a menu item, e.g. clients who say they have paid. */
export type NavCounts = Partial<Record<string, number>>;

export function Avatar({ user, size = 30 }: { user: Pick<NavUser, "name" | "avatar" | "accent">; size?: number }) {
  return user.avatar
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={user.avatar} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span className="grid shrink-0 place-items-center rounded-full font-display font-bold text-white"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.43), background: user.accent }}>
        {(user.name || "?").slice(0, 1).toUpperCase()}
      </span>;
}

export function Sidebar({ pageUrl, display, user, counts = {}, demo = false }: { pageUrl: string; display: string; user: NavUser; counts?: NavCounts; demo?: boolean }) {
  const active = useActive(demo);
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r border-line bg-surface px-3.5 pb-4 pt-5 md:flex">
      <div className="flex px-2 pb-[18px]"><Logo href={demo ? DEMO_BASE : "/dashboard"} size="sm" /></div>
      <nav className="flex flex-col gap-1">
        {NAV.map((n) => {
          const on = active(n);
          const count = counts[n.href] ?? 0;
          return (
            <Link key={n.href} href={demo ? toDemo(n.href) : n.href} aria-current={on ? "page" : undefined}
              className={cx("flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-sm", on ? "bg-subtle font-semibold text-ink" : "font-medium text-muted hover:bg-app hover:text-ink")}>
              <n.icon size={18} strokeWidth={on ? 2.1 : 1.8} /> {n.label}
              {count > 0 && (
                <span aria-label={`${count} needing a look`} className="ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ok px-1.5 text-[11px] font-bold text-white">{count}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <span className="flex-1" />
      <LiveCard pageUrl={pageUrl} display={display} name={user.name} />
      <UserMenu user={user} demo={demo} />
    </aside>
  );
}

/** "Your page is live", the address, and Copy / QR, in the bottom of the sidebar. */
function LiveCard({ pageUrl, display, name }: { pageUrl: string; display: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState(false);
  const btn = "inline-flex h-[34px] items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface text-[13px] font-semibold hover:bg-subtle";
  return (
    <div className="flex flex-col gap-2 rounded-[14px] bg-app p-3">
      <p className="text-xs font-semibold text-ok">Your page is live</p>
      <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="truncate text-[13px] font-semibold hover:underline">{display}</a>
      <div className="flex gap-1.5">
        <button type="button" className={cx(btn, "flex-1")}
          onClick={async () => { try { await navigator.clipboard.writeText(pageUrl); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* blocked */ } }}>
          {copied ? <Check size={15} className="text-ok" /> : <Copy size={15} />} {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" onClick={() => setQr(true)} className={cx(btn, "w-[45px]")} aria-label="Show the QR code">QR</button>
      </div>
      {qr && <ShareModal url={pageUrl} name={name} onClose={() => setQr(false)} />}
    </div>
  );
}

/** Your name and plan at the bottom. The chevron opens Settings and Log out. */
function UserMenu({ user, demo }: { user: NavUser; demo: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const item = "flex w-full items-center gap-2.5 rounded-[9px] px-3 py-2 text-left text-[13px] font-medium hover:bg-app";
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu"
        className="flex w-full items-center gap-2.5 rounded-[10px] px-2 pt-3 text-left">
        <Avatar user={user} />
        <span className="min-w-0 truncate text-[13px] font-semibold">{user.name}</span>
        <span className="shrink-0 rounded-full bg-app px-2 py-[3px] text-[10px] font-semibold text-muted">{user.plan}</span>
        <ChevronDown size={16} className={cx("ml-auto shrink-0 text-muted transition", open && "rotate-180")} />
      </button>
      {open && (
        <div role="menu" className="absolute inset-x-0 bottom-full z-50 mb-2 rounded-[14px] border border-line bg-surface p-1.5 shadow-xl">
          <Link role="menuitem" href={demo ? toDemo("/dashboard/settings") : "/dashboard/settings"} onClick={() => setOpen(false)} className={item}><Settings size={16} className="text-muted" /> Settings</Link>
          {demo ? (
            <span role="menuitem" className={cx(item, "text-danger")}><LogOut size={16} /> Log out</span>
          ) : (
            <form action={signOut}><button role="menuitem" type="submit" className={cx(item, "text-danger")}><LogOut size={16} /> Log out</button></form>
          )}
        </div>
      )}
    </div>
  );
}

/** The bottom bar on a phone. Settings is left out: your picture in the top bar opens it. */
export function TabBar({ counts = {}, demo = false }: { counts?: NavCounts; demo?: boolean }) {
  const active = useActive(demo);
  const tabs = NAV.filter((n) => n.href !== "/dashboard/settings");
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface px-2 pb-[max(env(safe-area-inset-bottom),24px)] pt-2 md:hidden">
      {tabs.map((n) => {
        const on = active(n);
        return (
          <Link key={n.href} href={demo ? toDemo(n.href) : n.href} aria-current={on ? "page" : undefined}
            className={cx("flex min-w-0 flex-1 flex-col items-center gap-1 py-1 text-[11px]", on ? "font-semibold text-ink" : "font-medium text-muted")}>
            <span className="relative">
              <n.icon size={24} strokeWidth={on ? 2.1 : 1.8} />
              {(counts[n.href] ?? 0) > 0 && <i aria-hidden className="absolute -right-1.5 -top-0.5 block h-2.5 w-2.5 rounded-full border-2 border-surface bg-ok" />}
            </span>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
