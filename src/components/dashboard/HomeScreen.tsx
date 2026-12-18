import Link from "next/link";
import { ArrowUpRight, Bell, Palette, Plus, Sparkles } from "lucide-react";
import { NewInvoiceChooser } from "@/components/invoices/ChooseTemplate";
import { BrandTile } from "@/components/BrandIcon";
import { ShareButton } from "@/components/ShareButton";
import { AddLinkBar } from "@/components/dashboard/AddLinkBar";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { DashPage } from "@/components/dashboard/DashPage";
import { HomeChart, type DayPoint } from "@/components/dashboard/HomeChart";
import { HomeChartEmpty } from "@/components/dashboard/HomeChartEmpty";
import { FirstTip, SetupChecklist, type SetupStep } from "@/components/dashboard/SetupChecklist";
import { Illustration } from "@/components/Illustration";
import { StatCard } from "@/components/StatCard";
import { SmartPausedNotice } from "@/components/smart/SmartPausedNotice";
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
  /** a small line under the number (money in another currency) */
  foot?: string;
}

export interface HomeMoney {
  /** any invoice made yet */
  any: boolean;
  /** the invoices could not be loaded: say so instead of showing zeros */
  failed?: boolean;
  /** money in other currencies, already formatted */
  others?: string[];
  paid: string; waiting: string; late: string;
  /** the bar: how much of the whole each part is, 0–1 */
  parts: { paid: number; waiting: number; late: number };
  owing: { id: string; name: string; when: string; late: boolean; amount: string }[];
}

export interface HomeData {
  title: string;
  url: string;
  name: string;
  page: Pick<PageRow, "display_name" | "bio" | "avatar_url" | "layout" | "theme" | "username" | "socials"> & { id?: string };
  blocks: BlockRow[];
  /** "6 cards · Sunrise look" */
  cardsLine: string;
  topCard: string | null;
  topPlace: string | null;
  steps: { done: boolean; label: string; action: StepAction }[];
  tiles: HomeTile[];
  days: DayPoint[];
  /** how many days back this plan may look; the chart's 14 and 30 day tabs are locked beyond it (default: all open) */
  maxDays?: number;
  clicks: { title: string; meta: string; ago: string; brand: string | null }[];
  idea: { title: string; cta: string; href: string };
  money: HomeMoney;
  /** new answers to your forms, nobody has opened yet */
  forms?: { unread: number };
  /** Smart rules the plan has paused (kept safe); Home shows a note you can close */
  pausedRules?: number;
  /** the latest taps could not be loaded */
  clicksFailed?: boolean;
  /** the newest tap is under 10 minutes old */
  fresh?: boolean;
  /** a brand-new account with nothing happening yet: the first-time Home (Figma D1 · Home · First time) */
  first?: { steps: SetupStep[]; igUrl: string };
}

/** The four numbers before there is anything to count: a soft dash, and when it will fill up. */
const FIRST_TILES = [
  ["Page views", "Fills up when people open your page"],
  ["Card taps", "Every tap on a card of your page"],
  ["Money in this month", "Shows when you mark an invoice paid"],
  ["Waiting to be paid", "Invoices you sent that are still open"],
] as const;

const card = "rounded-[20px] border border-line bg-surface";
const newBtn = "mt-auto inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-accent md:h-[34px] text-[13px] font-semibold text-white hover:brightness-95";
const ghostBtn = "inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] border border-line md:h-[34px] bg-surface px-3 text-[13px] font-semibold hover:bg-subtle";

export function HomeScreen({ d, demo, base = "/dashboard" }: { d: HomeData; demo?: boolean; base?: string }) {
  const doneCount = d.steps.filter((s) => s.done).length;
  const next = d.steps.find((s) => !s.done);
  const inv = `${base}/invoices`;
  // each number opens the screen that explains it
  const tileLink = (label: string) => ({
    "Page views": { href: `${base}/analytics?show=views`, more: "Page views: how many times your page was opened. See them by day, where from and who" },
    "Card taps": { href: `${base}/analytics?show=taps`, more: "Card taps: taps on the cards on your page. One visit can have several. See which cards and where from" },
    "Money in this month": { href: `${inv}/analytics`, more: "See your invoice numbers" },
    "Waiting to be paid": { href: `${inv}/analytics`, more: "See who still owes you" },
  } as Record<string, { href: string; more: string } | undefined>)[label];
  const first = d.first;
  return (
    <DashPage
      demo={demo}
      title={d.title}
      actionsOnPhone={!!first}
      actions={<>
        <ShareButton url={d.url} name={d.name} label="Share page" />
      </>}
    >
      <div className="-mt-1 flex flex-col gap-4">
        {/* phone only: paste a link to add it, then your live page with its preview (a first-time Home shows the checklist and the page card further down instead) */}
        {!first && <AddLinkBar base={base} />}
        {first && <SetupChecklist steps={first.steps} />}
        <section className={cx(card, "flex gap-3.5 p-3.5 md:hidden", first && "hidden")}>
          <div className="relative w-[84px] shrink-0 self-start overflow-hidden rounded-[18px] bg-ink p-[3px]" aria-hidden>
            <div className="pointer-events-none h-[172px] select-none overflow-hidden rounded-[15px]" style={{ background: d.page.theme.bg }}>
              <div style={{ zoom: 0.2, width: 390, height: 860 }}><PublicPage page={d.page} blocks={d.blocks} preview /></div>
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="w-fit rounded-full bg-ok-soft px-2 py-[3px] text-xs font-semibold text-ok-ink">● Live</span>
            <p className="font-display text-base font-bold leading-tight">Your page is live</p>
            <a href={d.url} target="_blank" rel="noopener noreferrer" className="-my-3.5 truncate py-3.5 text-sm font-semibold hover:underline">{d.url.replace(/^https?:\/\//, "")}</a>
            <p className="text-xs text-muted">{d.cardsLine.split(" · ")[0]} · {d.tiles[0]?.value ?? "0"} {d.tiles[0]?.value === "1" ? "visit" : "visits"} this week</p>
            <Link href={`${base}/editor`} className="mt-1 inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-ink px-3 text-[13px] font-semibold text-white hover:bg-ink/90"><Palette size={15} /> Edit page</Link>
            <div className="grid grid-cols-2 gap-2">
              <CopyBtn text={d.url} className={ghostBtn} />
              <div className="grid [&>button]:h-11"><ShareButton url={d.url} name={d.name} kind="ghost" label="Share" /></div>
            </div>
          </div>
        </section>

        {/* 1 · four numbers (Figma V3 number cards: name, number, change; no bars or icons) */}
        <div className="grid grid-cols-2 gap-3 md:gap-4 min-[1180px]:grid-cols-4">
          {first
            ? FIRST_TILES.map(([label, hint]) => <StatCard key={label} empty label={label} value="—" note={hint} href={tileLink(label)?.href} more={tileLink(label)?.more} />)
            : d.tiles.map((t) => (
              <StatCard key={t.label} label={t.label} value={t.value} full={t.full} change={t.delta ?? null} note={t.note} noteTone={t.noteTone} href={tileLink(t.label)?.href} more={tileLink(t.label)?.more}
                foot={t.foot} tall={d.tiles.some((x) => x.foot)} />
            ))}
        </div>

        {/* Smart rules paused by the plan: kept safe, a note you can close */}
        {!first && !!d.pausedRules && <SmartPausedNotice count={d.pausedRules} dismissable />}

        {/* new answers to your forms */}
        {!first && !!d.forms?.unread && (
          <Link href={`${base}/forms`} className="row-tap flex min-h-11 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5 text-[13px]">
            <span className="grid h-7 min-w-7 place-items-center rounded-full bg-accent-soft px-2 text-xs font-bold text-accent-ink">{d.forms.unread}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{d.forms.unread === 1 ? "1 new answer to your forms" : `${d.forms.unread} new answers to your forms`}</span>
            <span className="shrink-0 text-xs font-semibold text-muted">See answers</span>
          </Link>
        )}

        {/* 2 · the chart and your page */}
        <div className="grid gap-4 min-[1180px]:grid-cols-3">
          <section className={cx(card, "flex h-[292px] min-w-0 flex-col p-[18px] min-[1180px]:col-span-2")}>
            {first ? <HomeChartEmpty url={d.url} /> : <HomeChart days={d.days} maxDays={d.maxDays} />}
          </section>

          <section className={cx(card, "min-w-0 flex-col gap-3 p-[18px] min-[1180px]:h-[292px]", first ? "flex" : "hidden md:flex")}>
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
              {([["Top card", d.topCard], ["Biggest source", d.topPlace]] as const).map(([k, v]) => (
                <div key={k} className="min-w-0 rounded-xl bg-app px-3 py-2.5">
                  <p className="text-xs font-medium text-muted">{k}</p>
                  <p className="truncate text-xs font-semibold">{v ?? (first ? "Nothing yet" : "Shows after a few visits")}</p>
                </div>
              ))}
            </div>
            <div className="mt-auto flex gap-2">
              <Link href={`${base}/editor`} className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-ink px-3 text-[13px] font-semibold text-white hover:bg-ink/90 md:h-[34px]"><Palette size={15} className="shrink-0 max-[359px]:hidden" /> Edit page</Link>
              <CopyBtn text={d.url} icon={false} className={ghostBtn} />
              <ShareButton url={d.url} name={d.name} kind="ghost" label="QR" qr />
            </div>
          </section>
        </div>

        {/* 3 · live clicks, invoices, the idea */}
        <div className="grid gap-4 min-[880px]:grid-cols-2 min-[1180px]:grid-cols-3">
          <section className={cx(card, "flex min-w-0 flex-col gap-3 p-[18px]", first ? "min-[1180px]:h-[276px]" : "min-[1180px]:h-[300px]")}>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Latest taps</h2>
              {d.clicks.length > 0 && d.fresh && <span className="rounded-full bg-ok-soft px-2 py-[3px] text-xs font-semibold text-ok-ink">● now</span>}
              {first
                ? <span className="ml-auto rounded-full bg-subtle px-2 py-[3px] text-[11px] font-semibold text-muted">Quiet</span>
                : <Link href={`${base}/analytics`} className="hit -my-2.5 ml-auto py-2.5 pl-3 text-xs font-semibold text-muted hover:text-ink">See all</Link>}
            </div>
            {d.clicks.length === 0 && d.clicksFailed ? (
              <p className="my-auto text-center text-xs text-muted">Couldn&apos;t load this right now. Refresh to try again.</p>
            ) : d.clicks.length === 0 ? (
              <>
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 text-center">
                  <Illustration name="live-clicks" className="w-28" />
                  <p className="text-sm font-semibold">Your first tap will show up here</p>
                  <p className="max-w-[300px] text-xs leading-4 text-muted">Every tap on your links appears here, live, with where it came from.</p>
                </div>
                <CopyBtn text={d.url} label="Copy your link" className={cx(ghostBtn, "w-full")} />
              </>
            ) : (
              // each tap is a row of its own, with a thin line between rows, so four taps fill the card evenly
              <div className="-mt-1 flex flex-col divide-y divide-line">
                {d.clicks.slice(0, 4).map((r, i) => (
                  <div key={i} className="flex items-center gap-3 py-3 first:pt-1.5">
                    {r.brand ? <BrandTile k={r.brand} size={32} radius={10} /> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent-ink"><ArrowUpRight size={16} /></span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold leading-[18px]">{r.title}</span>
                      <span className="block truncate text-xs leading-4 text-muted">{r.meta}</span>
                    </span>
                    <span className="shrink-0 text-xs font-medium text-muted">{r.ago}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={cx(card, "flex min-w-0 flex-col gap-3 p-[18px]", first ? "min-[1180px]:h-[276px]" : "min-[1180px]:h-[300px]")}>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Invoices</h2>
              {d.money.any && <Link href={inv} className="hit -my-2.5 ml-auto py-2.5 pl-3 text-xs font-semibold text-accent-ink hover:underline">See all</Link>}
            </div>
            {d.money.failed ? (
              <p className="my-auto text-center text-xs text-muted">Couldn&apos;t load this right now. Refresh to try again.</p>
            ) : d.money.any ? (
              <>
                <div className="flex h-3 gap-[3px] overflow-hidden rounded" aria-label="Paid, waiting and late">
                  {d.money.parts.paid > 0 && <i className="block h-full rounded bg-ok" style={{ flexGrow: d.money.parts.paid }} />}
                  {d.money.parts.waiting > 0 && <i className="block h-full rounded bg-accent" style={{ flexGrow: d.money.parts.waiting }} />}
                  {d.money.parts.late > 0 && <i className="block h-full rounded bg-danger" style={{ flexGrow: d.money.parts.late }} />}
                  {d.money.parts.paid + d.money.parts.waiting + d.money.parts.late === 0 && <i className="block h-full flex-1 rounded bg-subtle" />}
                </div>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-muted">
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-ok" /> Paid this month {d.money.paid}</span>
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-accent" /> Not due yet {d.money.waiting}</span>
                  <span className="flex items-center gap-1.5"><i className="block h-[7px] w-[7px] rounded-full bg-danger" /> Late {d.money.late}</span>
                </p>
                {d.money.owing.length === 0
                  ? <p className="text-xs text-muted">Nobody owes you right now.</p>
                  : d.money.owing.slice(0, 3).map((o) => (
                    <Link key={o.id} href={`${inv}/${o.id}`} className="row-tap -mx-2 flex min-h-11 items-center gap-2.5 rounded-[10px] px-2 py-1 md:min-h-0">
                      <ClientDot name={o.name} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{o.name}</span>
                        <span className={cx("block text-xs", o.late ? "text-danger" : "text-muted")}>{o.when}</span>
                      </span>
                      <span className="text-[13px] font-semibold">{o.amount}</span>
                    </Link>
                  ))}
                {d.money.owing.length > 3 && (
                  <p className="text-xs text-muted">and {d.money.owing.length - 3} more. <Link href={inv} className="hit font-semibold text-accent-ink hover:underline">See all</Link></p>
                )}
              </>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 text-center">
                <Illustration name="invoice" className="w-[132px]" />
                <p className="text-sm font-semibold">Get paid for your work</p>
                <p className="max-w-[300px] text-xs leading-4 text-muted">Make an invoice in a minute and send the link on WhatsApp.</p>
              </div>
            )}
            <div className="mt-auto">
              <NewInvoiceChooser demo={demo} className="w-full" label={d.money.any ? "New invoice" : "Make your first invoice"} buttonClass={cx(newBtn, "w-full")} />
            </div>
          </section>

          {first ? <FirstTip igUrl={first.igUrl} /> : (
          <section className="flex min-w-0 flex-col gap-3 rounded-[20px] bg-ink p-[18px] text-white min-[880px]:col-span-2 min-[1180px]:col-span-1 min-[1180px]:h-[300px]">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-accent-ink"><Sparkles size={14} /> Idea for you</p>
            <p className="font-display text-lg font-bold leading-[23px]">{d.idea.title}</p>
            {next && (
              <div className="mt-auto flex flex-col gap-2 rounded-[14px] bg-[#252B37] p-3">
                <div className="flex items-center text-xs"><span className="font-semibold">Finish setting up</span><span className="ml-auto text-[#A4A7AE]">{doneCount} of {d.steps.length}</span></div>
                <div className="h-1.5 rounded-[3px] bg-white/15"><div className="h-full rounded-[3px] bg-accent" style={{ width: `${(doneCount / d.steps.length) * 100}%` }} /></div>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="min-w-0 flex-1"><Bell size={12} className="mr-1 inline text-[#A4A7AE]" />Next: {next.label.charAt(0).toLowerCase() + next.label.slice(1)}</span>
                  {next.action.kind === "link"
                    ? <Link href={next.action.href} className="-my-2.5 shrink-0 py-2.5 pl-2 font-semibold text-accent-ink hover:underline">{next.action.label}</Link>
                    : next.action.kind === "copy"
                      ? <CopyBtn text={next.action.text} label={next.action.label} icon={false} className="hit shrink-0 font-semibold text-accent-ink hover:underline" />
                      : <ShareButton url={d.url} name={d.name} kind="onDark" label={next.action.label} />}
                </div>
              </div>
            )}
            <Link href={d.idea.href} className={cx("hit inline-flex h-11 md:h-[34px] w-fit items-center rounded-[10px] bg-accent px-3 text-[13px] font-semibold text-white hover:brightness-95", !next && "mt-auto")}>{d.idea.cta}</Link>
          </section>)}
        </div>
      </div>
    </DashPage>
  );
}
