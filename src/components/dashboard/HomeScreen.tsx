import Link from "next/link";
import { ArrowUpRight, Bell, MousePointerClick, Palette, Plus, Sparkles } from "lucide-react";
import { createInvoice } from "@/app/dashboard/invoices/actions";
import { BrandTile } from "@/components/BrandIcon";
import { ShareButton } from "@/components/ShareButton";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { DashPage } from "@/components/dashboard/DashPage";
import { HomeChart, type DayPoint } from "@/components/dashboard/HomeChart";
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
  /** small bars on the right; the last one stands out */
  spark?: number[];
  sparkTone?: "accent" | "ok";
  /** an invoice mark instead of bars */
  icon?: "invoice";
  /** "+18%" in a pill, then "vs last week" */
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
const newBtn = "mt-auto inline-flex h-[34px] items-center justify-center gap-1.5 rounded-[10px] bg-accent text-[13px] font-semibold text-white hover:brightness-95";
const ghostBtn = "inline-flex h-[34px] items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-semibold hover:bg-subtle";

function Bars({ values, tone = "accent" }: { values: number[]; tone?: "accent" | "ok" }) {
  const max = Math.max(1, ...values);
  return (
    <span aria-hidden className="flex h-7 shrink-0 items-end gap-[3px]">
      {values.map((v, i) => (
        <i key={i} className={cx("block w-[7px] rounded-[2px]", i === values.length - 1 ? (tone === "ok" ? "bg-ok" : "bg-accent") : tone === "ok" ? "bg-[#CDEBDD]" : "bg-line")}
          style={{ height: `${Math.max(3, Math.round((v / max) * 28))}px` }} />
      ))}
    </span>
  );
}

export function HomeScreen({ d, demo, base = "/dashboard" }: { d: HomeData; demo?: boolean; base?: string }) {
  const doneCount = d.steps.filter((s) => s.done).length;
  const next = d.steps.find((s) => !s.done);
  const inv = `${base}/invoices`;
  return (
    <DashPage
      demo={demo}
      title={d.title}
      actions={<>
        {d.planChip && (
          <Link href={`${base}/settings?tab=billing`} className="hidden rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold text-muted hover:text-ink lg:block">{d.planChip}</Link>
        )}
        <ShareButton url={d.url} name={d.name} label="Share page" />
      </>}
    >
      <div className="-mt-1 flex flex-col gap-4">
        {/* 1 · four numbers */}
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {d.tiles.map((t) => (
            <div key={t.label} className={cx(card, "flex min-w-0 flex-col gap-1.5 p-4 md:p-[18px] lg:h-28")}>
              <p className="truncate text-xs font-medium text-muted">{t.label}</p>
              <div className="flex items-end gap-2">
                <span className="min-w-0 flex-1 truncate font-display text-[22px] font-bold leading-[30px] md:text-[26px] md:leading-[33px]">{t.value}</span>
                {t.spark && <span className="hidden sm:block"><Bars values={t.spark} tone={t.sparkTone} /></span>}
                {t.icon === "invoice" && (
                  <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden className="hidden shrink-0 sm:block">
                    <rect x="2" y="6" width="32" height="24" rx="6" fill="#FFE9E3" />
                    <path d="M10 14h16M10 20h10" stroke="#FF5A36" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                )}
              </div>
              {t.delta ? (
                <p className="flex items-center gap-1.5 text-[11px] text-muted">
                  <span className={cx("rounded-full px-2 py-[2px] font-semibold", t.delta.good ? "bg-ok-soft text-ok" : "bg-[#FEF3F2] text-danger")}>{t.delta.text}</span>
                  <span className="truncate">{t.delta.after}</span>
                </p>
              ) : <p className={cx("truncate text-[11px]", t.noteTone === "bad" ? "font-medium text-danger" : "text-muted")}>{t.note}</p>}
            </div>
          ))}
        </div>

        {/* 2 · the chart and your page */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className={cx(card, "flex h-[280px] min-w-0 flex-col p-[18px]")}>
            <HomeChart days={d.days} />
          </section>

          <section className={cx(card, "flex min-w-0 flex-col gap-3 p-[18px] lg:h-[280px]")}>
            <div className="flex items-center gap-3">
              <div className="relative h-[104px] w-16 shrink-0 overflow-hidden rounded-xl border-[3px] border-ink" style={{ background: d.page.theme.bg }}>
                <div className="pointer-events-none absolute left-0 top-0 w-[390px] origin-top-left scale-[0.149]" aria-hidden>
                  <PublicPage page={d.page} blocks={d.blocks} preview />
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="w-fit rounded-full bg-ok-soft px-2 py-[3px] text-[11px] font-semibold text-ok">● Live</span>
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="-my-1.5 truncate py-1.5 font-display text-base font-bold hover:underline">{d.url.replace(/^https?:\/\//, "")}</a>
                <span className="text-xs text-muted">{d.cardsLine}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([["Top card", d.topCard], ["Top place", d.topPlace]] as const).map(([k, v]) => (
                <div key={k} className="min-w-0 rounded-xl bg-app px-3 py-2.5">
                  <p className="text-[11px] font-medium text-muted">{k}</p>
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
              {d.clicks.length > 0 && <span className="rounded-full bg-ok-soft px-2 py-[3px] text-[11px] font-semibold text-ok">● now</span>}
              <Link href={`${base}/analytics`} className="-my-2.5 ml-auto py-2.5 pl-3 text-xs font-semibold text-muted hover:text-ink">See all</Link>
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
                  <span className="block truncate text-[11px] text-muted">{r.meta}</span>
                </span>
                <span className="shrink-0 text-[11px] font-medium text-muted">{r.ago}</span>
              </div>
            ))}
          </section>

          <section className={cx(card, "flex min-w-0 flex-col gap-3 p-[18px] lg:h-[300px]")}>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Invoices</h2>
              <Link href={inv} className="-my-2.5 ml-auto py-2.5 pl-3 text-xs font-semibold text-accent hover:underline">See all</Link>
            </div>
            {d.money.any ? (
              <>
                <div className="flex h-3 gap-[3px] overflow-hidden rounded" aria-label="Paid, waiting and late">
                  {d.money.parts.paid > 0 && <i className="block h-full rounded bg-ok" style={{ flexGrow: d.money.parts.paid }} />}
                  {d.money.parts.waiting > 0 && <i className="block h-full rounded bg-accent" style={{ flexGrow: d.money.parts.waiting }} />}
                  {d.money.parts.late > 0 && <i className="block h-full rounded bg-danger" style={{ flexGrow: d.money.parts.late }} />}
                  {d.money.parts.paid + d.money.parts.waiting + d.money.parts.late === 0 && <i className="block h-full flex-1 rounded bg-subtle" />}
                </div>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-muted">
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-ok" /> Paid {d.money.paid}</span>
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-accent" /> Waiting {d.money.waiting}</span>
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-danger" /> Late {d.money.late}</span>
                </p>
                {d.money.owing.length === 0
                  ? <p className="text-xs text-muted">Nobody owes you right now.</p>
                  : d.money.owing.map((o) => (
                    <Link key={o.id} href={`${inv}/${o.id}`} className="row-tap -mx-2 flex items-center gap-2.5 rounded-[10px] px-2 py-1">
                      <ClientDot name={o.name} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{o.name}</span>
                        <span className={cx("block text-[11px]", o.late ? "text-danger" : "text-muted")}>{o.when}</span>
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
              <div className="mt-auto flex flex-col gap-2 rounded-[14px] bg-[#2A2926] p-3">
                <div className="flex items-center text-xs"><span className="font-semibold">Finish setting up</span><span className="ml-auto text-[#A9A79E]">{doneCount} of {d.steps.length}</span></div>
                <div className="h-1.5 rounded-[3px] bg-white/15"><div className="h-full rounded-[3px] bg-accent" style={{ width: `${(doneCount / d.steps.length) * 100}%` }} /></div>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="min-w-0 flex-1 truncate"><Bell size={12} className="mr-1 inline text-[#A9A79E]" />Next: {next.label.charAt(0).toLowerCase() + next.label.slice(1)}</span>
                  {next.action.kind === "link"
                    ? <Link href={next.action.href} className="-my-2.5 shrink-0 py-2.5 pl-2 font-semibold text-accent hover:underline">{next.action.label}</Link>
                    : next.action.kind === "copy"
                      ? <CopyBtn text={next.action.text} label={next.action.label} icon={false} className="shrink-0 font-semibold text-accent hover:underline" />
                      : <ShareButton url={d.url} name={d.name} kind="onDark" label={next.action.label} />}
                </div>
              </div>
            )}
            <Link href={d.idea.href} className={cx("inline-flex h-[34px] w-fit items-center rounded-[10px] bg-accent px-3 text-[13px] font-semibold text-white hover:brightness-95", !next && "mt-auto")}>{d.idea.cta}</Link>
          </section>
        </div>
      </div>
    </DashPage>
  );
}
