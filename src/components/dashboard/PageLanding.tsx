"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Plus, QrCode, Share2, TrendingDown, TrendingUp } from "lucide-react";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { ShareModal } from "@/components/editor/extras";
import { PublicPage } from "@/components/public/PublicPage";
import type { BlockRow, PageRow } from "@/lib/types";
import { cx } from "@/lib/utils";

export interface LandingTile { label: string; value: string; delta?: { text: string; good: boolean; after: string }; note?: string }

/** Safety net: this screen is for phones. On a wide screen, go to the editor. */
function WideRedirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => { if (window.innerWidth >= 768) router.replace(to); }, [router, to]);
  return null;
}

const round = "h-12 shrink-0 rounded-xl";

/**
 * The Page tab on a phone (Figma "Phone · Page tab · landing"): your address,
 * the real page in a small phone frame, the main buttons, a paste bar and this
 * week's numbers. Everything it shows is worked out by the route.
 */
export function PageLanding({ page, blocks, url, name, base = "/dashboard", tiles, topCard }: {
  page: Pick<PageRow, "display_name" | "bio" | "avatar_url" | "layout" | "theme" | "username" | "socials"> & { id?: string };
  blocks: BlockRow[]; url: string; name: string; base?: string;
  /** Page views, then Card taps */
  tiles: LandingTile[];
  topCard: string | null;
}) {
  const router = useRouter();
  const [sharing, setSharing] = useState(false);
  const [link, setLink] = useState("");
  const editor = `${base}/editor`;
  const shown = url.replace(/^https?:\/\//, "");
  const empty = blocks.length === 0;
  const cut = topCard ? topCard.lastIndexOf(" · ") : -1;
  const topName = topCard ? (cut > 0 ? topCard.slice(0, cut) : topCard) : null;
  const topTaps = topCard && cut > 0 ? topCard.slice(cut + 3) : null;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = link.trim();
    router.push(v ? `${editor}?add=${encodeURIComponent(v)}` : editor);
  };

  return (
    <div className="flex flex-col gap-3">
      <WideRedirect to={editor} />

      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center gap-2">
          <span className="shrink-0 rounded-full bg-ok-soft px-2 py-[3px] text-xs font-semibold text-ok-ink">● Live</span>
          <span className="min-w-0 flex-1 truncate font-display text-[15px] font-bold">{shown}</span>
          <CopyBtn text={url} className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-subtle px-3.5 text-[13px] font-semibold text-ink" />
        </div>

        {empty ? (
          <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl bg-app px-5 py-10 text-center">
            <p className="font-display text-base font-bold">Your page is empty</p>
            <p className="text-sm text-muted">Add a link and it shows up here.</p>
            <Link href={editor} className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-accent px-5 text-sm font-semibold text-white"><Plus size={16} /> Add your first link</Link>
          </div>
        ) : (
          <div className="relative mx-auto mt-4 h-[300px] w-[224px] overflow-hidden rounded-[28px] border-[6px] border-ink bg-ink">
            <div className="pointer-events-none h-[560px] w-[390px] overflow-hidden rounded-[22px] [zoom:0.5436]" aria-hidden>
              <PublicPage page={page} blocks={blocks} preview />
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-surface via-surface/80 to-transparent" />
            <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">Tap the page to edit</span>
            <Link href={editor} aria-label="Edit your page" className="absolute inset-0 z-10" />
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 min-[360px]:flex-nowrap">
          <Link href={editor} className={cx(round, "inline-flex flex-auto min-[360px]:flex-1 items-center justify-center gap-1.5 whitespace-nowrap bg-accent px-3 text-sm font-semibold text-white")}>Edit page</Link>
          <button type="button" onClick={() => setSharing(true)} className={cx(round, "inline-flex items-center justify-center gap-1.5 border border-line bg-surface px-3.5 text-sm font-semibold text-ink hover:bg-subtle")}><Share2 size={16} /> Share</button>
          <a href={`/${page.username}`} target="_blank" rel="noopener noreferrer" aria-label="See your page as a visitor" className={cx(round, "grid w-11 place-items-center border border-line bg-surface text-ink")}><Eye size={18} /></a>
          <button type="button" onClick={() => setSharing(true)} aria-label="QR code" className={cx(round, "grid w-11 place-items-center border border-line bg-surface text-ink")}><QrCode size={18} /></button>
        </div>
      </section>

      <form onSubmit={add} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-2 pl-3.5">
        <input value={link} onChange={(e) => setLink(e.target.value)} type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          placeholder="Paste a link to add it" aria-label="Link to add"
          className="h-11 min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted" />
        <button type="submit" className="inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl bg-accent px-3.5 text-sm font-semibold text-white"><Plus size={16} /> Add</button>
      </form>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold">This week</h2>
        <div className="grid grid-cols-3 gap-2">
          {tiles.slice(0, 2).map((t) => {
            const down = t.delta?.text.trim().startsWith("-") || t.delta?.text.trim().startsWith("−");
            const Icon = down ? TrendingDown : TrendingUp;
            return (
              <div key={t.label} className="min-w-0 rounded-xl bg-app px-3 py-2.5">
                <p className="truncate text-xs font-medium text-muted">{t.label}</p>
                <p className="font-display text-lg font-bold leading-7">{t.value}</p>
                {t.delta
                  ? <p className={cx("flex items-center gap-1 text-xs font-semibold", t.delta.good ? "text-ok-ink" : "text-danger")}><Icon size={12} strokeWidth={2.4} aria-hidden />{t.delta.text}</p>
                  : <p className="truncate text-xs text-muted">{t.note ?? ""}</p>}
              </div>
            );
          })}
          <div className="min-w-0 rounded-xl bg-app px-3 py-2.5">
            <p className="truncate text-xs font-medium text-muted">Top card</p>
            <p className="truncate text-sm font-bold leading-7">{topName ?? "None yet"}</p>
            <p className="truncate text-xs text-muted">{topTaps ? `${topTaps} taps` : "Shows after a few taps"}</p>
          </div>
        </div>
      </section>

      {sharing && <ShareModal url={url} name={name} onClose={() => setSharing(false)} />}
    </div>
  );
}
