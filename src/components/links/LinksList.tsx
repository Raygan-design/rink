"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, Lock, QrCode, Search, Trash2 } from "lucide-react";
import { BrandTile, brandKeyForUrl } from "@/components/BrandIcon";
import { deleteLink, toggleLink } from "@/app/dashboard/actions";
import { CopyButton } from "@/components/CopyButton";
import { ShareModal } from "@/components/editor/extras";
import { Chip } from "@/components/ui";
import { cx, fmtNumber } from "@/lib/utils";

export interface LinkItem {
  id: string; title: string; host: string; short: string; slug: string;
  clicks: number; active: boolean; expired: boolean; locked: boolean;
  lastClicked: string | null; created: string;
  /** made for a card on the page, rather than by hand */
  onPage: boolean;
  destination: string;
}

const when = (iso: string | null) => {
  if (!iso) return "No clicks yet";
  const d = new Date(iso); const now = new Date();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const same = d.toDateString() === now.toDateString();
  const y = new Date(now.getTime() - 86_400_000).toDateString() === d.toDateString();
  return same ? `Today, ${time}` : y ? `Yesterday, ${time}` : d.toLocaleDateString([], { month: "short", day: "numeric" });
};

export function LinksList({ links }: { links: LinkItem[] }) {
  const [filter, setFilter] = useState<"all" | "page" | "own" | "paused">("all");
  const [q, setQ] = useState("");
  const [qr, setQr] = useState<LinkItem | null>(null);

  const isPaused = (l: LinkItem) => !l.active || l.expired;
  const counts = { all: links.length, page: links.filter((l) => l.onPage).length, own: links.filter((l) => !l.onPage).length, paused: links.filter(isPaused).length };
  const shown = useMemo(() => links.filter((l) =>
    (filter === "all" || (filter === "page" ? l.onPage : filter === "own" ? !l.onPage : isPaused(l))) &&
    (!q.trim() || (l.title + " " + l.host + " " + l.slug).toLowerCase().includes(q.trim().toLowerCase()))), [links, filter, q]);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {([["all", "All"], ["page", "On your page"], ["own", "Your own"], ["paused", "Paused"]] as const).map(([k, n]) => (
          <button key={k} type="button" onClick={() => setFilter(k)}
            className={cx("rounded-full border px-4 py-2 text-[13px] font-semibold", filter === k ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>{n} <span className={filter === k ? "text-white/60" : "text-muted"}>{counts[k]}</span></button>
        ))}
        <label className="relative ml-auto w-full sm:w-64">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search links" aria-label="Search links"
            className="w-full rounded-full border border-line bg-surface py-2 pl-9 pr-4 text-[13px] focus:border-ink" />
        </label>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
        <div className="hidden grid-cols-[minmax(0,1fr)_90px_150px_90px_150px] gap-3 border-b border-line bg-app px-5 py-3 text-xs font-medium text-muted md:grid">
          <span>Link</span><span>Clicks</span><span>Last clicked</span><span>Created</span><span />
        </div>
        {shown.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">No links match.</p>}
        <ul className="divide-y divide-line">
          {shown.map((l, i) => (<Fragment key={l.id}>
            {filter === "all" && (i === 0 || shown[i - 1].onPage !== l.onPage) && (
              <li className="bg-app px-5 py-2.5 text-xs"><b className="font-semibold">{l.onPage ? "On your page" : "Your own short links"}</b> <span className="text-muted">{l.onPage ? "One for each card. Change them from Page." : "For flyers, stories and anywhere else."}</span></li>
            )}
            <li className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-4 hover:bg-app md:grid-cols-[minmax(0,1fr)_90px_150px_90px_150px]">
              <Link href={`/dashboard/analytics/${l.id}`} aria-label={`View stats for ${l.title}`} className="absolute inset-0" />
              <div className="pointer-events-none flex min-w-0 items-center gap-3">
                {brandKeyForUrl(l.destination) ? <BrandTile k={brandKeyForUrl(l.destination)!} size={34} radius={10} /> : <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent"><ArrowUpRight size={16} /></span>}
                <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{l.title}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="pointer-events-auto relative z-10"><Chip>{l.short.replace(/^https?:\/\//, "")}<CopyButton text={l.short} className="-my-1 inline-flex rounded p-1 text-accent" /></Chip></span>
                  <span className="truncate text-xs text-muted">{l.host}</span>
                  {l.locked && <Lock size={13} className="text-muted" aria-label="Password protected" />}
                  {(!l.active || l.expired) && <Chip tone="muted">{l.expired ? "Expired" : "Paused"}</Chip>}
                </div>
                </div>
              </div>
              <div className="pointer-events-none text-right md:text-left"><p className="font-display text-lg font-bold leading-none">{fmtNumber(l.clicks)}</p><p className="mt-0.5 text-[11px] text-muted md:hidden">{l.clicks === 1 ? "click" : "clicks"}</p></div>
              <p className="pointer-events-none hidden text-xs text-muted md:block">{when(l.lastClicked)}</p>
              <p className="pointer-events-none hidden text-xs text-muted md:block">{new Date(l.created).toLocaleDateString([], { month: "short", day: "numeric" })}</p>
              <div className="relative z-10 col-span-2 flex items-center justify-end gap-1 md:col-span-1">
                <button type="button" aria-label="Show QR code" onClick={() => setQr(l)} className="rounded-lg bg-app p-2 hover:bg-subtle"><QrCode size={15} /></button>
                <form action={toggleLink}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="active" value={String(!l.active)} /><button className="rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-subtle">{l.active ? "Pause" : "Resume"}</button></form>
                <form action={deleteLink}><input type="hidden" name="id" value={l.id} /><button aria-label="Delete link" className="rounded-lg p-1.5 text-danger hover:bg-subtle"><Trash2 size={15} /></button></form>
                <ChevronRight size={16} className="pointer-events-none hidden text-muted md:block" />
              </div>
            </li>
          </Fragment>))}
        </ul>
      </div>
      {qr && <ShareModal url={qr.short} name={qr.slug} title="Short link QR" tip={false} onClose={() => setQr(null)} />}
    </>
  );
}
