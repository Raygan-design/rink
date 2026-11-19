import Link from "next/link";
import { ArrowUpRight, Check, MousePointerClick, Palette, Sparkles } from "lucide-react";
import { BrandTile, PlaceTile } from "@/components/BrandIcon";
import { ShareButton } from "@/components/ShareButton";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { DashPage } from "@/components/dashboard/DashPage";
import { Spark } from "@/components/dashboard/Spark";
import { PublicPage } from "@/components/public/PublicPage";
import type { BlockRow, PageRow } from "@/lib/types";
import { cx, fmtNumber } from "@/lib/utils";

/**
 * Home (Figma D1). Everything it shows is worked out by the page that loads
 * it (src/app/dashboard/page.tsx) or by the sample data (/demo/dash), so this
 * only draws.
 */

export type StepAction =
  | { kind: "link"; label: string; href: string }
  | { kind: "copy"; label: string; text: string }
  | { kind: "share"; label: string };

export interface HomeTile {
  label: string;
  value: string;
  /** daily numbers for the little bar chart; none for Top place */
  spark?: number[];
  note: string;
  tone: "ok" | "bad" | "muted";
  /** Top place: the brand to show beside the name */
  brand?: string | null;
}

export interface HomeData {
  title: string;
  url: string;
  name: string;
  /** "Free · 312 of 1,000 clicks this month"; null when the plan has no cap */
  planChip: string | null;
  page: Pick<PageRow, "display_name" | "bio" | "avatar_url" | "layout" | "theme" | "username" | "socials"> & { id?: string };
  blocks: BlockRow[];
  /** "6 cards · Sunrise theme" */
  cardsLine: string;
  steps: { done: boolean; label: string; action: StepAction }[];
  tiles: HomeTile[];
  clicks: { title: string; meta: string; ago: string; brand: string | null }[];
  idea: { title: string; cta: string; href: string };
  places: { key: string; label: string; abbr: string; color: string; visits: number }[];
}

const card = "rounded-[20px] border border-line bg-surface";
const ghostBtn = "inline-flex h-[34px] items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-semibold hover:bg-subtle";
const stepBtn = "inline-flex shrink-0 items-center rounded-[10px] bg-subtle px-3 py-2 text-[13px] font-semibold hover:bg-line";

export function HomeScreen({ d, demo, base = "/dashboard" }: { d: HomeData; demo?: boolean; base?: string }) {
  const doneCount = d.steps.filter((s) => s.done).length;
  return (
    <DashPage
      demo={demo}
      max="max-w-none"
      title={d.title}
      actions={<>
        {d.planChip && (
          <Link href={`${base}/settings?tab=billing`} className="hidden rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold text-muted hover:text-ink lg:block">{d.planChip}</Link>
        )}
        <ShareButton url={d.url} name={d.name} label="Share page" />
      </>}
    >
      <div className="grid items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        {/* left: your page, then setting up */}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-1">
          <section className={cx(card, "flex flex-col gap-3.5 p-5")}>
            <div className="flex items-center gap-3.5">
              <div className="relative h-[150px] w-[96px] shrink-0 overflow-hidden rounded-2xl border border-line" style={{ background: d.page.theme.bg }}>
                <div className="pointer-events-none absolute left-0 top-0 w-[390px] origin-top-left scale-[0.246]" aria-hidden>
                  <PublicPage page={d.page} blocks={d.blocks} preview />
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="w-fit rounded-full bg-ok-soft px-2 py-[3px] text-[11px] font-semibold text-ok">● Live</span>
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="truncate font-display text-lg font-bold hover:underline">{d.url.replace(/^https?:\/\//, "")}</a>
                <span className="text-xs text-muted">{d.cardsLine}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Link href={`${base}/editor`} className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-ink px-3 text-[13px] font-semibold text-white hover:bg-ink/90"><Palette size={15} /> Edit page</Link>
              <CopyBtn text={d.url} className={cx(ghostBtn, "w-20")} />
              <ShareButton url={d.url} name={d.name} kind="ghost" label="QR" qr />
            </div>
          </section>

          {doneCount < d.steps.length && (
            <section className={cx(card, "flex flex-col gap-2.5 p-5")}>
              <div className="flex items-center"><h2 className="text-[15px] font-semibold">Finish setting up</h2><span className="ml-auto text-xs text-muted">{doneCount} of {d.steps.length}</span></div>
              <div className="h-1.5 rounded-[3px] bg-subtle"><div className="h-full rounded-[3px] bg-accent" style={{ width: `${(doneCount / d.steps.length) * 100}%` }} /></div>
              <ul className="flex flex-col gap-2.5">
                {d.steps.map((s) => (
                  <li key={s.label} className="flex min-h-8 items-center gap-2.5 py-[5px]">
                    {s.done
                      ? <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-ok text-white"><Check size={13} strokeWidth={3} /></span>
                      : <span className="h-[22px] w-[22px] shrink-0 rounded-full border border-[#D9D6CC]" />}
                    <span className={cx("min-w-0 flex-1 text-[13px]", s.done ? "text-muted" : "font-semibold")}>{s.label}</span>
                    {!s.done && (s.action.kind === "link"
                      ? <Link href={s.action.href} className={stepBtn}>{s.action.label}</Link>
                      : s.action.kind === "copy"
                        ? <CopyBtn text={s.action.text} label={s.action.label} icon={false} className={stepBtn} />
                        : <ShareButtonStep url={d.url} name={d.name} label={s.action.label} />)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* right: numbers, live clicks, idea, where you share */}
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            {d.tiles.map((t) => (
              <div key={t.label} className={cx(card, "flex min-w-0 flex-col gap-2 p-4")}>
                <p className="text-xs font-medium text-muted">{t.label}</p>
                {t.spark ? (
                  <div className="flex items-end gap-2">
                    <span className="min-w-0 flex-1 truncate font-display text-2xl font-bold leading-[31px]">{t.value}</span>
                    <Spark values={t.spark} />
                  </div>
                ) : (
                  <div className="flex min-w-0 items-center gap-2">
                    {t.brand && <BrandTile k={t.brand} size={26} radius={8} />}
                    <span className="min-w-0 truncate font-display text-xl font-bold leading-[26px]">{t.value}</span>
                  </div>
                )}
                <p className={cx("text-xs font-medium", t.tone === "ok" ? "text-ok" : t.tone === "bad" ? "text-danger" : "text-muted")}>{t.note}</p>
              </div>
            ))}
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
            <section className={cx(card, "p-5")}>
              <div className="flex items-center gap-2 pb-2.5">
                <h2 className="text-[15px] font-semibold">Live clicks</h2>
                {d.clicks.length > 0 && <span className="rounded-full bg-ok-soft px-2 py-[3px] text-[11px] font-semibold text-ok">● now</span>}
                <Link href={`${base}/analytics`} className="ml-auto text-xs font-semibold text-muted hover:text-ink">See all in Insights</Link>
              </div>
              {d.clicks.length === 0 ? (
                <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
                  <MousePointerClick size={26} className="text-muted/60" />
                  <p className="text-sm font-semibold">Clicks will show up here</p>
                  <p className="max-w-xs text-xs text-muted">With where people came from, where they are and when.</p>
                </div>
              ) : (
                <ul>
                  {d.clicks.map((r, i) => (
                    <li key={i} className="flex items-center gap-2.5 border-t border-line py-2.5">
                      {r.brand ? <BrandTile k={r.brand} size={28} radius={8} /> : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-accent-soft text-accent"><ArrowUpRight size={15} /></span>}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{r.title}</span>
                        <span className="mt-px block truncate text-xs text-muted">{r.meta}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted">{r.ago}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="flex flex-col gap-3.5">
              <section className="flex flex-col gap-2.5 rounded-[20px] bg-ink p-5 text-white">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-accent"><Sparkles size={16} /> Idea for you</p>
                <p className="font-display text-[17px] font-bold leading-[23px]">{d.idea.title}</p>
                <Link href={d.idea.href} className="inline-flex h-8 w-fit items-center rounded-[10px] bg-accent px-3 text-[13px] font-semibold text-white hover:brightness-95">{d.idea.cta}</Link>
              </section>
              <section className={cx(card, "flex flex-col gap-2 p-5")}>
                <h2 className="text-sm font-semibold">Where you share</h2>
                {d.places.length === 0 ? (
                  <p className="text-xs leading-relaxed text-muted">Use a different link in your Instagram, TikTok and YouTube bios to see which place brings people. <Link href={`${base}/bio-links`} className="font-semibold text-ink hover:underline">Set it up</Link></p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {d.places.map((p) => (
                      <li key={p.key + p.label} className="flex items-center gap-2.5 py-1">
                        <PlaceTile k={p.key} size={24} abbr={p.abbr} color={p.color} />
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{p.label}</span>
                        <span className="text-[13px] font-semibold">{fmtNumber(p.visits)} visits</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </DashPage>
  );
}

/** "Share" in Finish setting up: opens the share sheet, styled like the other step buttons. */
function ShareButtonStep({ url, name, label }: { url: string; name: string; label: string }) {
  return <ShareButton url={url} name={name} kind="step" label={label} />;
}
