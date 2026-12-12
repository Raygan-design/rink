"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Check, ChevronUp, ClipboardList, Copy, Grid2x2, Home, Link2, LogOut, MessageSquare, ReceiptText, Settings, Smartphone } from "lucide-react";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { LogOutDialog } from "@/components/LogOutDialog";
import { Logo } from "@/components/Logo";
import { ShareModal } from "@/components/editor/extras";
import { cx, readableOn } from "@/lib/utils";
import { copyOrThrow } from "@/lib/copy";

/**
 * The places, as in the Figma sidebar (Forms sits after Invoices). Smart page lives inside Page; bio
 * links inside Links; clients inside Invoices.
 */
const NAV = [
  { href: "/dashboard", label: "Home", icon: Home, also: [] as string[], exact: true },
  { href: "/dashboard/editor", label: "Page", icon: Smartphone, also: ["/dashboard/smart"] },
  // numbers for your page and short links; invoices keep their own numbers on their Analytics tab
  // (the phone bar has no room for the long names, so it says "Insights" and "Shortener")
  { href: "/dashboard/analytics", label: "Link insights", short: "Insights", icon: BarChart3, also: [] as string[] },
  { href: "/dashboard/invoices", label: "Invoices", icon: ReceiptText, also: [] as string[] },
  { href: "/dashboard/forms", label: "Forms", icon: ClipboardList, also: [] as string[] },
  { href: "/dashboard/links", label: "Link shortener", short: "Shortener", icon: Link2, also: ["/dashboard/bio-links"] },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, also: [] as string[] },
];

/** The sample-data dashboard (/demo/dash) uses the same menu with its own addresses. */
const DEMO_BASE = "/demo/dash";
const toDemo = (href: string) => href.replace(/^\/dashboard/, DEMO_BASE);

const hit = (path: string, href: string) => path === href || path.startsWith(href + "/");

function useActive(demo: boolean) {
  const path = usePathname();
  return (n: (typeof NAV)[number]) => {
    const href = demo ? toDemo(n.href) : n.href;
    const also = demo ? n.also.map(toDemo) : n.also;
    // one short link's own page (/analytics/<id>) belongs to the Link shortener, not to Link insights
    const ownPage = /\/analytics\/[^/]+$/.test(path);
    if (n.href === "/dashboard/analytics") return !ownPage && hit(path, href);
    if (n.href === "/dashboard/links" && ownPage) return true;
    return n.exact ? path === href : hit(path, href) || also.some((a) => hit(path, a));
  };
}

export interface NavUser { name: string; avatar: string | null; accent: string; plan: string }

/** A small count beside a menu item, e.g. clients who say they have paid. */
export type NavCounts = Partial<Record<string, number>>;

export function Avatar({ user, size = 30 }: { user: Pick<NavUser, "name" | "avatar" | "accent">; size?: number }) {
  return user.avatar
     
    ? <img src={user.avatar} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span className="grid shrink-0 place-items-center rounded-full font-display font-bold"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.43), background: user.accent, color: readableOn(user.accent) }}>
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
      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV.map((n) => {
          const href = demo ? toDemo(n.href) : n.href;
          const on = tappedHref ? tappedHref === href : active(n);
          const count = counts[n.href] ?? 0;
          // Figma: the Page item lights up grey, every other item soft orange
          const page = n.href === "/dashboard/editor";
          return (
            <Link key={n.href} href={href} aria-current={on ? "page" : undefined} onClick={() => setTapped({ href, from: path })}
              className={cx("flex min-h-9 items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm [@media(pointer:coarse)]:min-h-11", on ? cx("font-semibold text-ink", page ? "bg-subtle" : "bg-accent-soft") : "font-medium text-muted hover:bg-app hover:text-ink")}>
              <n.icon size={18} strokeWidth={1.8} className={on && !page ? "text-accent" : undefined} /> {n.label}
              {count > 0 && (n.href === "/dashboard/forms"
                ? <span aria-label={`${count} needing a look`} className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-white">{count}</span>
                : <span aria-label={`${count} needing a look`} className="ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ok-ink px-1.5 text-xs font-bold text-white">{count}</span>)}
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
  const btn = "hit inline-flex h-[34px] items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface text-[13px] font-semibold hover:bg-subtle";
  return (
    <div className="flex flex-col gap-2 rounded-[14px] bg-app p-3">
      <p className="text-xs font-semibold text-ok-ink">Your page is live</p>
      <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="truncate text-[13px] font-semibold hover:underline">{display}<span className="sr-only"> (opens in a new tab)</span></a>
      <div className="flex gap-1.5">
        <button type="button" className={cx(btn, "flex-1")}
          onClick={async () => { try { await copyOrThrow(pageUrl); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* blocked */ } }}>
          {copied ? <Check size={15} className="text-ok-ink" /> : <Copy size={15} />} {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" onClick={() => setQr(true)} className={cx(btn, "w-[45px]")} aria-label="Show the QR code">QR</button>
      </div>
      {qr && <ShareModal url={pageUrl} name={name} onClose={() => setQr(false)} />}
    </div>
  );
}

/** You at the bottom of the sidebar. Tap your name for Send feedback and Log out (Settings is already in the list above). */
function UserMenu({ user, demo }: { user: NavUser; demo: boolean }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const item = "flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[15px] font-semibold hover:bg-app";
  return (
    <div ref={box} className="relative w-full px-2 pt-3">
      {open && (
        <div role="menu" className="absolute inset-x-2 bottom-full mb-2 rounded-2xl border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(20,19,15,0.14)]">
          <button type="button" role="menuitem" onClick={() => { setOpen(false); setFeedback(true); }} className={item}><MessageSquare size={18} className="text-muted" /> Send feedback</button>
          <div className="mx-3 my-1 h-px bg-line" />
          <button type="button" role="menuitem" onClick={() => { setOpen(false); setAsk(true); }} className={cx(item, "text-danger")}><LogOut size={18} /> Log out</button>
        </div>
      )}
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}
        className={cx("flex min-h-11 w-full items-center gap-2 rounded-[12px] px-2 text-left hover:bg-app", open && "bg-app")}>
        <Avatar user={user} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold leading-4">{user.name}</span>
          <span className="block text-xs font-medium leading-4 text-muted">{user.plan}</span>
        </span>
        <ChevronUp size={16} className={cx("shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      <FeedbackDialog open={feedback} onClose={() => setFeedback(false)} demo={demo} />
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
  // On a phone: Home, Page, Invoices, Forms and More. Link insights, Link shortener and Settings live under More.
  // The Page tab opens the Page screen (your page, share, quick add); Edit page goes on from there.
  const byHref = (h: string) => NAV.find((n) => n.href === h)!;
  const tabs = [
    byHref("/dashboard"),
    { ...byHref("/dashboard/editor"), href: "/dashboard/page", also: ["/dashboard/smart", "/dashboard/editor"] },
    byHref("/dashboard/invoices"),
    byHref("/dashboard/forms"),
    { href: "/dashboard/more", label: "More", icon: Grid2x2, also: ["/dashboard/analytics", "/dashboard/links", "/dashboard/bio-links", "/dashboard/settings"], exact: false as boolean | undefined },
  ];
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
  // one form's screens (questions, look, share, answers) have their own bar at the top and their own buttons at the bottom
  if (/\/forms\/(?!new$)[^/]+(\/responses)?$/.test(path)) return null;
  const isOn = (n: (typeof tabs)[number]) => {
    const href = demo ? toDemo(n.href) : n.href;
    if (n.href === "/dashboard/more") return hit(path, href) || n.also.some((a) => hit(path, demo ? toDemo(a) : a));
    return active(n as (typeof NAV)[number]);
  };
  return (
    <nav ref={bar} aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface px-2 pb-[max(env(safe-area-inset-bottom),24px)] pt-2 md:hidden">
      {tabs.map((n) => {
        const href = demo ? toDemo(n.href) : n.href;
        const on = tappedHref ? tappedHref === href : isOn(n);
        return (
          <Link key={n.href} href={href} aria-current={on ? "page" : undefined} onClick={() => setTapped({ href, from: path })}
            className={cx("flex min-w-0 flex-1 flex-col items-center gap-1 py-1 text-xs", on ? "font-semibold text-ink" : "font-medium text-muted")}>
            <span className="relative">
              <n.icon size={24} strokeWidth={on ? 2.1 : 1.8} />
              {(counts[n.href] ?? 0) > 0 && <i aria-hidden className={cx("absolute -right-1.5 -top-0.5 block h-2.5 w-2.5 rounded-full border-2 border-surface", n.href === "/dashboard/forms" ? "bg-accent" : "bg-ok")} />}
            </span>
            {"short" in n && n.short ? n.short : n.label}
          </Link>
        );
      })}
    </nav>
  );
}
