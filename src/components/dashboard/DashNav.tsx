"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Check, Copy, Home, Link2, LogOut, MessageSquare, ReceiptText, Settings, Smartphone } from "lucide-react";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { LogOutDialog } from "@/components/LogOutDialog";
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
  const path = usePathname();
  // the item you click lights up straight away, before its screen has loaded
  const [tapped, setTapped] = useState<{ href: string; from: string } | null>(null);
  const tappedHref = tapped && tapped.from === path ? tapped.href : null;
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r border-line bg-surface px-3.5 pb-4 pt-5 md:flex">
      <div className="flex px-2 pb-[18px]"><Logo href={demo ? DEMO_BASE : "/dashboard"} size="sm" /></div>
      <nav className="flex flex-col gap-1">
        {NAV.map((n) => {
          const href = demo ? toDemo(n.href) : n.href;
          const on = tappedHref ? tappedHref === href : active(n);
          const count = counts[n.href] ?? 0;
          return (
            <Link key={n.href} href={href} aria-current={on ? "page" : undefined} onClick={() => setTapped({ href, from: path })}
              className={cx("flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-sm", on ? "bg-subtle font-semibold text-ink" : "font-medium text-muted hover:bg-app hover:text-ink")}>
              <n.icon size={18} strokeWidth={on ? 2.1 : 1.8} /> {n.label}
              {count > 0 && (
                <span aria-label={`${count} needing a look`} className="ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ok px-1.5 text-xs font-bold text-white">{count}</span>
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
      <p className="text-xs font-semibold text-ok-ink">Your page is live</p>
      <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="truncate text-[13px] font-semibold hover:underline">{display}</a>
      <div className="flex gap-1.5">
        <button type="button" className={cx(btn, "flex-1")}
          onClick={async () => { try { await navigator.clipboard.writeText(pageUrl); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* blocked */ } }}>
          {copied ? <Check size={15} className="text-ok-ink" /> : <Copy size={15} />} {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" onClick={() => setQr(true)} className={cx(btn, "w-[45px]")} aria-label="Show the QR code">QR</button>
      </div>
      {qr && <ShareModal url={pageUrl} name={name} onClose={() => setQr(false)} />}
    </div>
  );
}

/** You at the bottom of the sidebar, with a log out button (Settings is already in the list above). */
function UserMenu({ user, demo }: { user: NavUser; demo: boolean }) {
  const [ask, setAsk] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const out = "ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-[8px] text-danger hover:bg-[#FEF3F2]";
  return (
    <div className="flex w-full flex-wrap items-center gap-2 px-2 pt-3">
      <button type="button" onClick={() => setFeedback(true)} className="flex min-h-9 w-full items-center gap-2 rounded-[10px] px-1 text-[13px] font-semibold text-muted hover:bg-app hover:text-ink"><MessageSquare size={15} /> Send feedback</button>
      <FeedbackDialog open={feedback} onClose={() => setFeedback(false)} demo={demo} />
      <Avatar user={user} />
      <span className="min-w-0 truncate text-[13px] font-semibold">{user.name}</span>
      <span className="shrink-0 rounded-full bg-app px-2 py-[3px] text-xs font-semibold text-muted">{user.plan}</span>
      <button type="button" onClick={() => setAsk(true)} aria-label="Log out" title="Log out" className={out}><LogOut size={16} /></button>
      <LogOutDialog open={ask} onClose={() => setAsk(false)} demo={demo} />
    </div>
  );
}

/** The bottom bar on a phone. Settings is left out: your picture in the top bar opens it. */
export function TabBar({ counts = {}, demo = false }: { counts?: NavCounts; demo?: boolean }) {
  const active = useActive(demo);
  const path = usePathname();
  // the tab you tap lights up straight away, before its screen has loaded
  const [tapped, setTapped] = useState<{ href: string; from: string } | null>(null);
  const tappedHref = tapped && tapped.from === path ? tapped.href : null;
  // on a phone the Page tab opens the Page screen (your page, share, quick add); Edit page goes on from there
  const tabs = NAV.filter((n) => n.href !== "/dashboard/settings")
    .map((n) => (n.href === "/dashboard/editor" ? { ...n, href: "/dashboard/page", also: [...n.also, "/dashboard/editor"] } : n));
  // tell bars that sit on top of this one (the page editor's) how tall it is
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--tabbar-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  });
  // the invoice editor fills the screen on a phone and has its own bar at the bottom
  // the page editor fills the screen too, with its own bar and panels
  if (/\/invoices\/[^/]+\/edit$/.test(path) || /\/editor$/.test(path)) return null;
  return (
    <nav ref={bar} aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface px-2 pb-[max(env(safe-area-inset-bottom),24px)] pt-2 md:hidden">
      {tabs.map((n) => {
        const href = demo ? toDemo(n.href) : n.href;
        const on = tappedHref ? tappedHref === href : active(n);
        return (
          <Link key={n.href} href={href} aria-current={on ? "page" : undefined} onClick={() => setTapped({ href, from: path })}
            className={cx("flex min-w-0 flex-1 flex-col items-center gap-1 py-1 text-xs", on ? "font-semibold text-ink" : "font-medium text-muted")}>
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
