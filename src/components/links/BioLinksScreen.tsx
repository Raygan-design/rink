import Link from "next/link";
import { Lock, Sparkles, Trash2 } from "lucide-react";
import { deleteBioLink } from "@/app/dashboard/actions";
import { PlaceTile } from "@/components/BrandIcon";
import { DashPage } from "@/components/dashboard/DashPage";
import { LINK_TABS, SectionTabs } from "@/components/dashboard/SectionTabs";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { AddPlaceButton } from "@/components/links/AddPlace";
import { cx, fmtNumber } from "@/lib/utils";

/** Links · Where you share (Figma D3). */

export interface PlaceRow {
  id: string;
  key: string;
  label: string;
  abbr: string;
  color: string;
  url: string;
  visits: number;
  taps: number;
  /** visits per day, last 7 days, oldest first */
  spark: number[];
}

const COLS = "grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[360px_280px_90px_90px_90px_130px]";

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <span aria-hidden className="flex h-6 w-[110px] items-end gap-[3px]">
      {values.map((v, i) => (
        <i key={i} className={cx("block flex-1 rounded-[2px]", i === values.length - 1 ? "bg-accent" : "bg-line")} style={{ height: `${Math.max(4, Math.round((v / max) * 24))}px` }} />
      ))}
    </span>
  );
}

export function BioLinksScreen({
  places, limit, insight, platforms, error, base = "/dashboard", demo,
}: {
  places: PlaceRow[];
  /** when the plan's places are all used: "3 of 3 places used on Free. Starter gives you 10." */
  limit: string | null;
  insight: string;
  platforms: { key: string; label: string; abbr: string; color: string }[];
  error?: string; base?: string; demo?: boolean;
}) {
  const rated = places.filter((p) => p.visits >= 5);
  const best = rated.length >= 2 ? rated.reduce((a, b) => (b.taps / b.visits > a.taps / a.visits ? b : a)) : null;
  return (
    <DashPage demo={demo} title="Links" actions={<SectionTabs items={LINK_TABS("places", base)} />}>
      <div className="flex flex-col gap-4">
        {error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

        <div className="flex flex-col gap-3.5 rounded-[20px] bg-accent-soft p-[18px] sm:flex-row sm:items-center">
          <Sparkles size={20} className="hidden shrink-0 text-accent sm:block" />
          <p className="flex-1 text-sm text-[#5A4A45]">Put a different link in each place you share your page, and see which place brings people in. Visitors still land on the same page.</p>
          <AddPlaceButton platforms={platforms} disabled={!!limit} plansHref={`${base}/settings?tab=billing`} demo={demo} />
        </div>

        {limit && (
          <div className="flex items-center gap-2.5 rounded-xl bg-[#FFF4D6] px-4 py-2.5 text-[13px] text-[#7A5A00]">
            <Lock size={15} className="shrink-0" />
            <span className="flex-1 font-medium">{limit}</span>
            <Link href={`${base}/settings?tab=billing`} className="shrink-0 font-semibold hover:underline">See plans</Link>
          </div>
        )}

        <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
          <div className={cx("hidden gap-3.5 bg-app px-5 py-2.5 text-xs font-semibold text-muted lg:grid", COLS)}>
            <span>Place</span><span>Link to copy</span><span>Visits</span><span>Taps</span><span>Tap rate</span><span>Last 7 days</span>
          </div>
          {places.map((p) => (
            <div key={p.id} className={cx("group relative grid items-center gap-x-3.5 gap-y-2 border-t border-line px-5 py-3.5 first:border-t-0 lg:first:border-t", COLS)}>
              <span className="flex min-w-0 items-center gap-2.5">
                <PlaceTile k={p.key} size={32} abbr={p.abbr} color={p.color} />
                <span className="truncate text-sm font-semibold">{p.label}</span>
                {best?.id === p.id && <span className="shrink-0 rounded-full bg-ok-soft px-2 py-[3px] text-[11px] font-semibold text-ok">Best tap rate</span>}
              </span>
              <span className="col-span-2 row-start-2 lg:col-span-1 lg:row-start-auto">
                <CopyBtn text={p.url} icon={false} className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-[5px] text-xs font-semibold text-[#C2371A] hover:brightness-95">
                  <span className="truncate">{p.url.replace(/^https?:\/\//, "")}</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>
                </CopyBtn>
              </span>
              <span className="hidden text-sm font-semibold lg:block">{fmtNumber(p.visits)}</span>
              <span className="hidden text-sm font-semibold lg:block">{fmtNumber(p.taps)}</span>
              <span className="hidden text-sm font-semibold lg:block">{p.visits ? `${Math.round((p.taps / p.visits) * 100)}%` : "—"}</span>
              <span className="text-right text-sm font-semibold lg:hidden">{fmtNumber(p.visits)} <span className="text-xs font-normal text-muted">visits</span></span>
              <span className="hidden items-center lg:flex"><Spark values={p.spark} /></span>
              {!demo && (
                <form action={deleteBioLink} className="absolute right-3 top-1/2 -translate-y-1/2 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
                  <input type="hidden" name="id" value={p.id} />
                  <button aria-label={`Remove ${p.label}`} title="Remove this place" className="grid h-8 w-8 place-items-center rounded-lg bg-surface text-danger shadow-sm hover:bg-[#FEF3F2]"><Trash2 size={15} /></button>
                </form>
              )}
            </div>
          ))}
          <div className="flex items-center gap-2.5 border-t border-line px-5 py-3.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#B9B6A8] text-sm font-bold text-white">?</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">Everything else</span>
              <span className="mt-px block text-[11px] text-muted">Your main link. We guess the place from where people came from.</span>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3.5 rounded-[20px] bg-ink p-5 text-white sm:flex-row sm:items-center">
          <Sparkles size={18} className="hidden shrink-0 text-accent sm:block" />
          <p className="flex-1 font-display text-base font-bold leading-[22px]">{insight}</p>
          <Link href={`${base}/editor?mode=smart`} className="inline-flex h-8 w-fit shrink-0 items-center rounded-[10px] bg-accent px-3 text-[13px] font-semibold hover:brightness-95">Make a Smart rule</Link>
        </div>
      </div>
    </DashPage>
  );
}
