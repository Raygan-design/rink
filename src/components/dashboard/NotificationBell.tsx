"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check, Clock, ClipboardList, Eye, Flag, TrendingUp, TriangleAlert, Zap } from "lucide-react";
import { markNotificationsRead } from "@/app/dashboard/notifications-actions";
import type { Note, NoteTone } from "@/lib/notifications";
import { cx } from "@/lib/utils";

export type ShownNote = Note & { isNew: boolean };

/** The round icon on each row: background colour by kind, the mark in ink (Figma D1b). */
const TONES: Record<NoteTone, { bg: string; Icon: typeof Bell }> = {
  paid: { bg: "bg-ok-soft", Icon: Check },
  overdue: { bg: "bg-[#FEF3C7]", Icon: TriangleAlert },
  due: { bg: "bg-accent-soft", Icon: Clock },
  usage: { bg: "bg-accent-soft", Icon: Zap },
  milestone: { bg: "bg-subtle", Icon: TrendingUp },
  reported: { bg: "bg-subtle", Icon: Flag },
  seen: { bg: "bg-subtle", Icon: Eye },
  answer: { bg: "bg-accent-soft", Icon: ClipboardList },
};

/** How many rows show before "See all notifications". */
const FIRST = 6;

function Row({ n, onGo }: { n: ShownNote; onGo: () => void }) {
  const t = TONES[n.tone] ?? TONES.seen;
  const btn = "hit inline-flex items-center rounded-[9px] px-3 py-2 text-xs font-semibold";
  return (
    <div className="relative flex gap-3 border-b border-line px-4 py-3.5 last:border-b-0">
      <span className={cx("grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full text-ink", t.bg)}><t.Icon size={14} strokeWidth={2.2} /></span>
      <div className={cx("min-w-0 flex-1", n.isNew && "pr-4")}>
        <Link href={n.href} onClick={onGo} className="block">
          <span className="block text-[13px] font-semibold leading-[18px]">{n.title}</span>
          <span className="mt-0.5 block text-xs text-muted">{n.meta}</span>
        </Link>
        {(n.action || n.second) && (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {n.action && (
              <Link href={n.action.href} onClick={onGo}
                className={cx(btn, n.action.primary ? "bg-ink text-white hover:bg-ink/90" : "border border-line bg-surface hover:bg-app")}>{n.action.label}</Link>
            )}
            {n.second && <Link href={n.second.href} onClick={onGo} className={cx(btn, "border border-line bg-surface hover:bg-app")}>{n.second.label}</Link>}
          </div>
        )}
      </div>
      {n.isNew && <i role="img" aria-label="New" className="absolute right-4 top-3.5 block h-2 w-2 rounded-full bg-accent" />}
    </div>
  );
}

/** The bell in the top bar and the panel it opens. A bottom sheet on phones. */
export function NotificationBell({ notes, newCount }: { notes: ShownNote[]; newCount: number }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const shown = all ? notes : notes.slice(0, FIRST);
  const fresh = shown.filter((n) => n.isNew);
  const older = shown.filter((n) => !n.isNew);
  const close = () => { setOpen(false); setAll(false); };
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); setAll(false); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  const label = "bg-app px-4 py-2 text-xs font-bold text-muted";

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog"
        aria-label={newCount ? `Notifications, ${newCount} new` : "Notifications"}
        className="relative grid h-11 w-11 place-items-center rounded-[10px] hover:bg-subtle md:h-9 md:w-9 md:border md:border-line md:bg-surface">
        <Bell size={18} strokeWidth={1.8} className="h-[22px] w-[22px] md:h-[18px] md:w-[18px]" />
        {newCount > 0 && <i aria-hidden className="absolute right-[7px] top-[7px] block h-[9px] w-[9px] rounded-full border-2 border-surface bg-accent md:right-[5px] md:top-[4px]" />}
      </button>

      {open && (
        <>
          <button type="button" aria-label="Close notifications" onClick={close} className="fixed inset-0 z-40 cursor-default bg-ink/30 md:bg-transparent" />
          <div role="dialog" aria-label="Notifications"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[80dvh] overflow-y-auto rounded-t-[22px] bg-surface shadow-2xl md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-[58px] md:max-h-[75vh] md:w-[392px] md:rounded-[18px] md:border md:border-line">
            <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-surface px-4 py-3.5">
              <p className="flex-1 font-display text-base font-bold">Notifications</p>
              {newCount > 0 && (
                <form action={markNotificationsRead}>
                  <button type="submit" className="-my-3.5 py-3.5 text-xs leading-4 font-semibold text-accent-ink hover:underline">Mark all read</button>
                </form>
              )}
            </div>

            {notes.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-muted">Nothing yet. Payments, late invoices and page news show up here.</p>
            )}
            {fresh.length > 0 && <p className={label}>NEW</p>}
            {fresh.map((n) => <Row key={n.id} n={n} onGo={close} />)}
            {older.length > 0 && <p className={label}>EARLIER</p>}
            {older.map((n) => <Row key={n.id} n={n} onGo={close} />)}

            {notes.length > FIRST && !all && (
              <button type="button" onClick={() => setAll(true)} className="block w-full bg-app px-4 py-3 text-center text-xs font-semibold text-accent-ink hover:underline">
                See all notifications
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
