"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, Check, Clock, Eye, TriangleAlert } from "lucide-react";
import { markNotificationsRead } from "@/app/dashboard/notifications-actions";
import type { Note, NoteTone } from "@/lib/notifications";
import { cx } from "@/lib/utils";

type Shown = Note & { isNew: boolean };

const TONES: Record<NoteTone, { bg: string; fg: string; Icon: typeof Bell }> = {
  paid: { bg: "bg-ok-soft", fg: "text-ok", Icon: Check },
  overdue: { bg: "bg-[#FEF3C7]", fg: "text-[#B45309]", Icon: TriangleAlert },
  due: { bg: "bg-accent-soft", fg: "text-accent", Icon: Clock },
  seen: { bg: "bg-subtle", fg: "text-muted", Icon: Eye },
  warn: { bg: "bg-[#FEF3C7]", fg: "text-[#B45309]", Icon: TriangleAlert },
  info: { bg: "bg-subtle", fg: "text-muted", Icon: Bell },
};

function Row({ n, onGo }: { n: Shown; onGo: () => void }) {
  const t = TONES[n.tone] ?? TONES.info;
  return (
    <div className="flex gap-3 border-b border-line px-4 py-3.5 last:border-0">
      <span className={cx("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full", t.bg, t.fg)}><t.Icon size={15} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold leading-snug">{n.title}</p>
        <p className="mt-0.5 text-xs text-muted">{n.meta}</p>
        <Link href={n.href} onClick={onGo}
          className="mt-2 inline-flex rounded-[9px] border border-line px-3 py-1.5 text-xs font-semibold hover:bg-app">
          {n.action ?? "Open"}
        </Link>
      </div>
      {n.isNew && <i aria-hidden className="mt-1.5 block h-2 w-2 shrink-0 rounded-full bg-accent" />}
    </div>
  );
}

/** The bell in the top bar and the panel it opens. */
export function NotificationBell({ notes, newCount }: { notes: Shown[]; newCount: number }) {
  const [open, setOpen] = useState(false);
  const fresh = notes.filter((n) => n.isNew);
  const older = notes.filter((n) => !n.isNew);
  const close = () => setOpen(false);

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        aria-label={newCount ? `Notifications, ${newCount} new` : "Notifications"}
        className="relative grid h-9 w-9 place-items-center rounded-[10px] border border-line bg-surface hover:bg-subtle">
        <Bell size={18} />
        {newCount > 0 && <i aria-hidden className="absolute right-[7px] top-[6px] block h-2.5 w-2.5 rounded-full border-2 border-surface bg-accent" />}
      </button>

      {open && (
        <>
          <button type="button" aria-label="Close notifications" onClick={close} className="fixed inset-0 z-40 cursor-default" />
          <div className="fixed inset-x-3 bottom-3 z-50 max-h-[72dvh] overflow-y-auto rounded-[18px] border border-line bg-surface shadow-2xl md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-11 md:max-h-[70vh] md:w-[392px]">
            <div className="sticky top-0 flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
              <p className="flex-1 font-display text-base font-bold">Notifications</p>
              {newCount > 0 && (
                <form action={markNotificationsRead}>
                  <button type="submit" className="text-xs font-semibold text-accent">Mark all read</button>
                </form>
              )}
            </div>

            {notes.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-muted">Nothing yet. Invoices you send will show up here.</p>
            )}
            {fresh.length > 0 && <p className="bg-app px-4 py-1.5 text-[11px] font-bold text-muted">NEW</p>}
            {fresh.map((n) => <Row key={n.id} n={n} onGo={close} />)}
            {older.length > 0 && <p className="bg-app px-4 py-1.5 text-[11px] font-bold text-muted">EARLIER</p>}
            {older.map((n) => <Row key={n.id} n={n} onGo={close} />)}
          </div>
        </>
      )}
    </div>
  );
}
