"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight, LifeBuoy, LogOut, MessageSquare, Settings } from "lucide-react";
import { BottomSheet } from "@/components/BottomSheet";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { LogOutDialog } from "@/components/LogOutDialog";
import { cx } from "@/lib/utils";

/**
 * Your picture in the top bar on a phone (Figma "Phone · Account menu"). Tapping it opens a
 * sheet with your name and page address, then Settings, Notifications, Help and feedback, Log out.
 * Hidden from md up, where the sidebar has all of this.
 */
export function MeMenu({ name, address, avatar, accent, support, base = "/dashboard", demo }: {
  name: string; address: string; avatar: string | null; accent: string;
  /** support email; no "Help and feedback" row without one */
  support?: string | null;
  base?: string; demo?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const [fresh, setFresh] = useState(0);

  const show = () => {
    // the bell already knows how many are new: it says so in its label
    const label = document.querySelector<HTMLElement>('button[aria-label^="Notifications"]')?.getAttribute("aria-label") ?? "";
    setFresh(Number(label.match(/(\d+) new/)?.[1] ?? 0));
    setOpen(true);
  };
  const openBell = () => {
    setOpen(false);
    setTimeout(() => document.querySelector<HTMLElement>('button[aria-label^="Notifications"]')?.click(), 50);
  };

  const row = "flex min-h-14 w-full items-center gap-3 px-5 py-2 text-left hover:bg-app";
  const icon = "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-subtle text-ink";
  const initial = (name || "?").slice(0, 1).toUpperCase();

  return (
    <>
      <button type="button" onClick={show} aria-label="Your account menu" aria-haspopup="dialog" className="-m-1.5 shrink-0 p-1.5 md:hidden">
        {avatar
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
          : <span className="grid h-8 w-8 place-items-center rounded-full text-sm font-bold text-white" style={{ background: accent }}>{initial}</span>}
      </button>
      {open && (
        <BottomSheet onClose={() => setOpen(false)} title={name} sub={address} half={390}>
          <div className="flex flex-col pb-[max(env(safe-area-inset-bottom),12px)]">
            <Link href={`${base}/settings`} onClick={() => setOpen(false)} className={row}>
              <span className={icon}><Settings size={18} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">Settings</span><span className="block text-xs text-muted">Account, security, plan, your own domain</span></span>
              <ChevronRight size={18} className="text-muted" />
            </Link>
            <button type="button" onClick={openBell} className={row}>
              <span className={icon}><Bell size={18} /></span>
              <span className="min-w-0 flex-1 text-[15px] font-semibold">Notifications</span>
              {fresh > 0 && <span className="rounded-full bg-accent-soft px-2 py-[3px] text-xs font-semibold text-accent">{fresh} new</span>}
              <ChevronRight size={18} className="text-muted" />
            </button>
            <button type="button" onClick={() => { setOpen(false); setTimeout(() => setFeedback(true), 50); }} className={row}>
              <span className={icon}><MessageSquare size={18} /></span>
              <span className="min-w-0 flex-1 text-[15px] font-semibold">Send feedback</span>
              <ChevronRight size={18} className="text-muted" />
            </button>
            {support && (
              <a href={`mailto:${support}`} className={row}>
                <span className={icon}><LifeBuoy size={18} /></span>
                <span className="min-w-0 flex-1 text-[15px] font-semibold">Help</span>
                <ChevronRight size={18} className="text-muted" />
              </a>
            )}
            <button type="button" onClick={() => { setOpen(false); setAsk(true); }} className={cx(row, "text-danger")}>
              <span className={cx(icon, "bg-[#FEF3F2] text-danger")}><LogOut size={18} /></span>
              <span className="text-[15px] font-semibold">Log out</span>
            </button>
          </div>
        </BottomSheet>
      )}
      <LogOutDialog open={ask} onClose={() => setAsk(false)} demo={demo} />
      <FeedbackDialog open={feedback} onClose={() => setFeedback(false)} demo={demo} />
    </>
  );
}
