import Link from "next/link";
import { ArrowUpRight, Bell, MousePointerClick, Palette, Plus, Sparkles } from "lucide-react";
import { createInvoice } from "@/app/dashboard/invoices/actions";
import { BrandTile } from "@/components/BrandIcon";
import { ShareButton } from "@/components/ShareButton";
import { AddLinkBar } from "@/components/dashboard/AddLinkBar";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { DashPage } from "@/components/dashboard/DashPage";
import { HomeChart, type DayPoint } from "@/components/dashboard/HomeChart";
import { StatCard } from "@/components/StatCard";
import { ClientDot } from "@/components/invoices/ClientDot";
import { PublicPage } from "@/components/public/PublicPage";
import type { BlockRow, PageRow } from "@/lib/types";
import { cx } from "@/lib/utils";

/**
 * Home (Figma D1, redesigned 19 Nov). Three rows, every card in a row the same
 * height: four numbers; the visits chart and your page; live clicks, invoices,
 * and the idea with what is left to set up. Everything it shows is worked out
 * by src/app/dashboard/page.tsx (or the sample data), so this only draws.
 */

export type StepAction =
  | { kind: "link"; label: string; href: string }
  | { kind: "copy"; label: string; text: string }
  | { kind: "share"; label: string };

export interface HomeTile {
  label: string;
  value: string;
  /** the whole figure when `value` was shortened (900K, 1.2M) */
  full?: string;
  /** "+18%" with an arrow, then "vs last week" */
  delta?: { text: string; good: boolean; after: string };
  /** plain words under the number when there is no change to show */
  note?: string;
  noteTone?: "muted" | "bad";
}

export interface HomeMoney {
  /** any invoice made yet */
  any: boolean;
  paid: string; waiting: string; late: string;
  /** the bar: how much of the whole each part is, 0–1 */
  parts: { paid: number; waiting: number; late: number };
  owing: { id: string; name: string; when: string; late: boolean; amount: string }[];
}

export interface HomeData {
  title: string;
  url: string;
  name: string;
  /** "Free · 312 of 1,000 clicks this month"; null when the plan has no cap */
  planChip: string | null;
  page: Pick<PageRow, "display_name" | "bio" | "avatar_url" | "layout" | "theme" | "username" | "socials"> & { id?: string };
  blocks: BlockRow[];
  /** "6 cards · Sunrise look" */
  cardsLine: string;
  topCard: string | null;
  topPlace: string | null;
  steps: { done: boolean; label: string; action: StepAction }[];
  tiles: HomeTile[];
  days: DayPoint[];
  clicks: { title: string; meta: string; ago: string; brand: string | null }[];
  idea: { title: string; cta: string; href: string };
  money: HomeMoney;
}

const card = "rounded-[20px] border border-line bg-surface";
const newBtn = "mt-auto inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-accent md:h-[34px] text-[13px] font-semibold text-white hover:brightness-95";
const ghostBtn = "inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] border border-line md:h-[34px] bg-surface px-3 text-[13px] font-semibold hover:bg-subtle";

export function HomeScreen({ d, demo, base = "/dashboard" }: { d: HomeData; demo?: boolean; base?: string }) {
  const doneCount = d.steps.filter((s) => s.done).length;
  const next = d.steps.find((s) => !s.done);
  const inv = `${base}/invoices`;
  return (
    <DashPage
      demo={demo}
      title={d.title}
      actionsOnPhone={false}
      actions={<>
        {d.planChip && (
          <Link href={`${base}/settings?tab=billing`} className="hidden rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold text-muted hover:text-ink lg:block">{d.planChip}</Link>
        )}
        <ShareButton url={d.url} name={d.name} label="Share page" />
      </>}
    >
      <div className="-mt-1 flex flex-col gap-4">
        {/* phone only: paste a link to add it, then your live page with its preview */}
        <AddLinkBar base={base} />
        <section className={cx(card, "flex gap-3.5 p-3.5 md:hidden")}>
          <div className="relative w-[84px] shrink-0 self-start overflow-hidden rounded-[18px] bg-ink p-[3px]" aria-hidden>
            <div className="pointer-events-none h-[172px] select-none overflow-hidden rounded-[15px]" style={{ background: d.page.theme.bg }}>
              <div style={{ zoom: 0.2, width: 390, height: 860 }}><PublicPage page={d.page} blocks={d.blocks} preview /></div>
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="w-fit rounded-full bg-ok-soft px-2 py-[3px] text-xs font-semibold text-ok-ink">● Live</span>
            <p className="font-display text-base font-bold leading-tight">Your page is live</p>
            <a href={d.url} target="_blank" rel="noopener noreferrer" className="-my-3.5 truncate py-3.5 text-sm font-semibold hover:underline">{d.url.replace(/^https?:\/\//, "")}</a>
            <p className="text-xs text-muted">{d.cardsLine.split(" · ")[0]} · {d.tiles[0]?.value ?? "0"} visits this week</p>
            <Link href={`${base}/editor`} className="mt-1 inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-ink px-3 text-[13px] font-semibold text-white hover:bg-ink/90"><Palette size={15} /> Edit page</Link>
            <div className="grid grid-cols-2 gap-2">
              <CopyBtn text={d.url} className={ghostBtn} />
              <div className="grid [&>button]:h-11"><ShareButton url={d.url} name={d.name} kind="ghost" label="Share" /></div>
            </div>
          </div>
        </section>

        {/* 1 · four numbers (Figma V3 number cards: name, number, change; no bars or icons) */}
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {d.tiles.map((t) => (
            <StatCard key={t.label} label={t.label} value={t.value} full={t.full} change={t.delta ?? null} note={t.note} noteTone={t.noteTone} />
          ))}
        </div>

        {/* 2 · the chart and your page */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className={cx(card, "flex h-[280px] min-w-0 flex-col p-[18px]")}>
            <HomeChart days={d.days} />
          </section>

          <section className={cx(card, "hidden min-w-0 flex-col gap-3 p-[18px] md:flex lg:h-[280px]")}>
            <div className="flex items-center gap-3">
              <div className="relative h-[104px] w-16 shrink-0 overflow-hidden rounded-xl border-[3px] border-ink" style={{ background: d.page.theme.bg }}>
                <div className="pointer-events-none absolute left-0 top-0 w-[390px] origin-top-left scale-[0.149]" aria-hidden>
                  <PublicPage page={d.page} blocks={d.blocks} preview />
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="w-fit rounded-full bg-ok-soft px-2 py-[3px] text-xs font-semibold text-ok-ink">● Live</span>
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="-my-1.5 truncate py-1.5 font-display text-base font-bold hover:underline">{d.url.replace(/^https?:\/\//, "")}</a>
                <span className="text-xs text-muted">{d.cardsLine}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([["Top card", d.topCard], ["Top place", d.topPlace]] as const).map(([k, v]) => (
                <div key={k} className="min-w-0 rounded-xl bg-app px-3 py-2.5">
                  <p className="text-xs font-medium text-muted">{k}</p>
                  <p className="truncate text-xs font-semibold">{v ?? "Shows after a few visits"}</p>
                </div>
              ))}
            </div>
            <div className="mt-auto flex gap-2">
              <Link href={`${base}/editor`} className="inline-flex h-[34px] flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-ink px-3 text-[13px] font-semibold text-white hover:bg-ink/90"><Palette size={15} /> Edit page</Link>
              <CopyBtn text={d.url} icon={false} className={ghostBtn} />
              <ShareButton url={d.url} name={d.name} kind="ghost" label="QR" qr />
            </div>
          </section>
        </div>

        {/* 3 · live clicks, invoices, the idea */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <section className={cx(card, "flex min-w-0 flex-col gap-[11px] p-[18px] lg:h-[300px]")}>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Live clicks</h2>
              {d.clicks.length > 0 && <span className="rounded-full bg-ok-soft px-2 py-[3px] text-xs font-semibold text-ok-ink">● now</span>}
              <Link href={`${base}/analytics`} className="hit -my-2.5 ml-auto py-2.5 pl-3 text-xs font-semibold text-muted hover:text-ink">See all</Link>
            </div>
            {d.clicks.length === 0 ? (
              <div className="grid flex-1 place-items-center gap-1.5 rounded-2xl border border-dashed border-line px-6 py-6 text-center">
                <MousePointerClick size={24} className="text-muted/60" />
                <p className="text-sm font-semibold">Clicks will show up here</p>
                <p className="max-w-xs text-xs text-muted">With where people came from, where they are and when.</p>
              </div>
            ) : d.clicks.map((r, i) => (
              <div key={i} className="flex items-center gap-2.5">
                {r.brand ? <BrandTile k={r.brand} size={28} radius={8} /> : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-accent-soft text-accent"><ArrowUpRight size={15} /></span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{r.title}</span>
                  <span className="block truncate text-xs text-muted">{r.meta}</span>
                </span>
                <span className="shrink-0 text-xs font-medium text-muted">{r.ago}</span>
              </div>
            ))}
          </section>

          <section className={cx(card, "flex min-w-0 flex-col gap-3 p-[18px] lg:h-[300px]")}>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Invoices</h2>
              <Link href={inv} className="hit -my-2.5 ml-auto py-2.5 pl-3 text-xs font-semibold text-accent hover:underline">See all</Link>
            </div>
            {d.money.any ? (
              <>
                <div className="flex h-3 gap-[3px] overflow-hidden rounded" aria-label="Paid, waiting and late">
                  {d.money.parts.paid > 0 && <i className="block h-full rounded bg-ok" style={{ flexGrow: d.money.parts.paid }} />}
                  {d.money.parts.waiting > 0 && <i className="block h-full rounded bg-accent" style={{ flexGrow: d.money.parts.waiting }} />}
                  {d.money.parts.late > 0 && <i className="block h-full rounded bg-danger" style={{ flexGrow: d.money.parts.late }} />}
                  {d.money.parts.paid + d.money.parts.waiting + d.money.parts.late === 0 && <i className="block h-full flex-1 rounded bg-subtle" />}
                </div>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-muted">
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-ok" /> Paid {d.money.paid}</span>
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-accent" /> Waiting {d.money.waiting}</span>
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-danger" /> Late {d.money.late}</span>
                </p>
                {d.money.owing.length === 0
                  ? <p className="text-xs text-muted">Nobody owes you right now.</p>
                  : d.money.owing.map((o) => (
                    <Link key={o.id} href={`${inv}/${o.id}`} className="row-tap -mx-2 flex min-h-11 items-center gap-2.5 rounded-[10px] px-2 py-1 md:min-h-0">
                      <ClientDot name={o.name} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{o.name}</span>
                        <span className={cx("block text-xs", o.late ? "text-danger" : "text-muted")}>{o.when}</span>
                      </span>
                      <span className="text-[13px] font-semibold">{o.amount}</span>
                    </Link>
                  ))}
              </>
            ) : (
              <p className="text-[13px] text-muted">Make a branded invoice in a minute, send the link, and see where it stands here.</p>
            )}
            {demo
              ? <Link href={`${inv}/inv13/edit`} className={newBtn}><Plus size={15} /> New invoice</Link>
              : <form action={createInvoice} className="mt-auto"><button className={cx(newBtn, "w-full")}><Plus size={15} /> New invoice</button></form>}
          </section>

          <section className="flex min-w-0 flex-col gap-3 rounded-[20px] bg-ink p-[18px] text-white md:col-span-2 lg:col-span-1 lg:h-[300px]">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-accent"><Sparkles size={14} /> Idea for you</p>
            <p className="font-display text-lg font-bold leading-[23px]">{d.idea.title}</p>
            {next && (
              <div className="mt-auto flex flex-col gap-2 rounded-[14px] bg-[#252B37] p-3">
                <div className="flex items-center text-xs"><span className="font-semibold">Finish setting up</span><span className="ml-auto text-[#A4A7AE]">{doneCount} of {d.steps.length}</span></div>
                <div className="h-1.5 rounded-[3px] bg-white/15"><div className="h-full rounded-[3px] bg-accent" style={{ width: `${(doneCount / d.steps.length) * 100}%` }} /></div>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="min-w-0 flex-1 truncate"><Bell size={12} className="mr-1 inline text-[#A4A7AE]" />Next: {next.label.charAt(0).toLowerCase() + next.label.slice(1)}</span>
                  {next.action.kind === "link"
                    ? <Link href={next.action.href} className="-my-2.5 shrink-0 py-2.5 pl-2 font-semibold text-accent hover:underline">{next.action.label}</Link>
                    : next.action.kind === "copy"
                      ? <CopyBtn text={next.action.text} label={next.action.label} icon={false} className="hit shrink-0 font-semibold text-accent hover:underline" />
                      : <ShareButton url={d.url} name={d.name} kind="onDark" label={next.action.label} />}
                </div>
              </div>
            )}
            <Link href={d.idea.href} className={cx("hit inline-flex h-[34px] w-fit items-center rounded-[10px] bg-accent px-3 text-[13px] font-semibold text-white hover:brightness-95", !next && "mt-auto")}>{d.idea.cta}</Link>
          </section>
        </div>
      </div>
    </DashPage>
  );
}
