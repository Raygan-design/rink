import Link from "next/link";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { RangeTabs } from "@/components/RangeTabs";
import { PageAlert } from "@/components/PageAlert";
import { ActiveFilters, DateRange, FilterBar } from "@/components/insights/Controls";
import type { Controls } from "@/lib/range";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { Illustration } from "@/components/Illustration";
import { DashPage } from "@/components/dashboard/DashPage";
import { Overview } from "@/components/insights/Overview";
import { Words } from "@/components/insights/Words";
import { SourcesRing } from "@/components/insights/SourcesRing";
import { TabbedPanels } from "@/components/insights/TabbedPanels";
import { IdeasLocked } from "@/components/insights/Ideas";
import { BestDay, BestTime, CountPanel, CsvButton, IdeasPanel, QrPanel, SmartPanel } from "@/components/insights/extra";
import { Panel } from "@/components/insights/parts";
import { flagOf, periodWords, type BarRow, type InsightsData } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";

/**
 * Insights (Figma D4), read top to bottom:
 * the week in one line → the period → Overview (four numbers, tap one for its
 * chart) → which cards get tapped and where people come from → where they are
 * and what they use.
 */
export function InsightsScreen({ d, base = "/dashboard", demo, shareUrl, show, controls, notice, warning, ideasLocked, qrLocked }: { /** Free: "Ideas for you" is shown locked (Starter) */ ideasLocked?: boolean; /** Free: the QR scans panel is locked (Starter and Pro have it) */ qrLocked?: boolean; /** counting problems lately: some visits may be missing */ warning?: string; d: InsightsData; /** the period menu and filters (left out on the sample screens, which keep the simple 7/30/90 tabs) */ controls?: Controls; /** "90 days is on the Pro plan and above. Showing the last 7 days." */ notice?: string; show?: "views" | "taps" | "rate" | "people"; base?: string; demo?: boolean; /** your page link, for the Copy button when nobody has visited yet */ shareUrl?: string }) {
  const q = d.range === 7 ? "" : `?range=${d.range}`;
  const words = d.period ? { now: d.period.now, before: d.period.before ?? "" } : periodWords(d.range);
  const filtered = (d.filtering?.active.length ?? 0) > 0;
  // the account has had visits or taps before, so an empty period is "try a longer one", not "share your link"
  const life = d.extra?.lifetime;
  const hasHistory = Boolean(life && (life.total > 0 || (life.views ?? 0) > 0 || (life.taps ?? 0) > 0));
  return (
    <DashPage demo={demo} title="Link insights" snug>
      <div className="flex flex-col gap-3 md:gap-4">
        {warning && <PageAlert param="warning" message={warning} />}
        {notice && <PageAlert tone="notice" param="notice" message={notice} />}
        {/* the week in one line, then the period */}
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-6">
          <div className="min-w-0">
            <p className="font-display text-lg font-bold leading-snug md:text-[22px] md:leading-[28px]">{d.headline ?? (filtered ? "Nothing matches these filters" : hasHistory ? "No visits in this period" : "No visits yet")}</p>
            <p className="mt-1 max-w-[720px] text-[13px] text-muted md:text-sm">
              {d.headline ? d.summary : filtered ? "Nothing in this period matches. Remove a filter, or pick a longer period." : hasHistory ? "No visits in this period. Try a longer one." : "Share your page link and this fills up. Every visit and every tap is counted, with where it came from and when."}
            </p>
          </div>
          {!controls && (
            <div className="shrink-0">
              <span className="md:hidden"><RangeTabs short base={`${base}/analytics`} current={d.range} maxDays={d.maxDays} /></span>
              <span className="hidden md:block"><RangeTabs base={`${base}/analytics`} current={d.range} maxDays={d.maxDays} /></span>
              <p className="mt-1.5 text-xs text-muted md:text-right">Compared with {words.before}</p>
              {d.extra && <div className="mt-2 md:flex md:justify-end"><CsvButton extra={d.extra} /></div>}
            </div>
          )}
        </div>

        {/* the period, the filters and the download, in one row (Figma "Date range and filters") */}
        {controls && (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2 md:min-h-10">
              <DateRange controls={controls} label={d.period?.label} />
              <div className="flex items-center gap-2 md:ml-auto">
                {d.filtering && <FilterBar filtering={d.filtering} controls={controls} />}
                {d.extra && <CsvButton extra={d.extra} />}
              </div>
            </div>
            <p className="text-xs text-muted">
              <span className="hidden md:inline">{d.period?.label}{d.period?.sub && d.period.key !== "custom" ? " · " : ""}</span>{d.period?.sub && d.period.key !== "custom" ? d.period.sub : ""}
              {d.period?.before ? ` · Compared with ${d.period.before}` : " · Nothing earlier to compare with"}
              {d.period && d.period.gran !== "day" ? ` · Drawn by the ${d.period.gran}` : ""}
            </p>
            {d.filtering && <ActiveFilters filtering={d.filtering} controls={controls} what="visits" />}
          </div>
        )}

        {/* nobody has visited yet: say what this screen will show, and the one thing to do */}
        {!d.headline && !filtered && !hasHistory && shareUrl && (
          <section className="flex flex-col items-center gap-2 rounded-[20px] border border-line bg-surface px-6 py-7 text-center">
            <Illustration name="insights" className="w-[150px]" />
            <h2 className="font-display text-xl font-bold">Insights fill up as people visit</h2>
            <p className="max-w-[460px] text-sm leading-[21px] text-muted">See who visits, which cards they tap, and where they come from. Share your link to get the first numbers.</p>
            <CopyBtn text={shareUrl} label="Copy my link" className="hit mt-1 inline-flex h-10 items-center justify-center gap-[7px] rounded-[11px] bg-accent px-4 text-[13px] font-semibold text-white hover:brightness-95 [&_svg]:text-white" />
          </section>
        )}

        <Overview initial={show} gran={d.period?.gran} rate={d.rate} views={d.views} taps={d.taps} people={d.people} tappers={d.tappers} change={d.change} days={d.days} before={words.before} />

        <Words open={d.views < 100} />

        {ideasLocked ? <IdeasLocked /> : d.ideas && <IdeasPanel ideas={d.ideas} />}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_384px]">
          <TopCards d={d} base={base} q={q} />
          <Sources rows={d.sources} visits={d.views} tip={d.ruleTip} />
        </div>

        <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
          <Panel big title="Countries" aside="where your visitors are">
            <ShareRows rows={d.countries} nameW="md:w-[130px]" empty="Nobody yet."
              lead={(r) => <span className="shrink-0 text-[15px] leading-4 md:text-lg md:leading-[18px]">{flagOf(r.code) || "🌍"}</span>} />
          </Panel>
          <Panel big title="Devices" aside="what they use">
            <ShareRows rows={d.devices} nameW="md:w-[110px]" empty="Nothing yet." lead={(r) => {
              const Icon = r.label === "Computer" ? Monitor : r.label === "Tablet" ? Tablet : Smartphone;
              return <span className="grid h-[18px] w-[15px] shrink-0 place-items-center text-ink md:h-8 md:w-8 md:rounded-[9px] md:bg-[#F9FAFB]"><Icon className="size-[15px] md:size-4" strokeWidth={1.6} /></span>;
            }} />
          </Panel>
        </div>

        {/* newer: when they visit, more about who they are, and the totals since the start */}
        {d.extra && <>
          <TabbedPanels label="Best day or best time" cols={2} tabs={[
            { key: "day", label: "Best day", node: <BestDay extra={d.extra} what="visit" /> },
            { key: "time", label: "Best time", node: <BestTime extra={d.extra} what="visit" /> },
          ]} />
          <TabbedPanels label="Cities, browsers or systems" cols={3} tabs={[
            { key: "cities", label: "Cities", node: <CountPanel title="Top cities" rows={d.extra.cities} /> },
            { key: "browser", label: "Browser", node: <CountPanel title="Browser" rows={d.extra.browsers} /> },
            { key: "system", label: "System", node: <CountPanel title="System" rows={d.extra.systems} /> },
          ]} />
          {d.extra.tapSources && d.extra.tapSources.length > 0 && (
            <CountPanel title="Where card taps come from" aside="app, site or link name" rows={d.extra.tapSources} />
          )}
          {d.smart && <SmartPanel results={d.smart} />}
          <QrPanel scans={d.extra.qr} views={d.views} label={d.period?.label} locked={qrLocked} />
        </>}
      </div>
    </DashPage>
  );
}

/** The most tapped cards: the card, a bar for its share, and its taps with the share under it (Figma D4 "Top cards"). */
function TopCards({ d, base, q }: { d: InsightsData; base: string; q: string }) {
  const all = Math.max(1, d.taps);
  const most = Math.max(1, ...d.top.map((l) => l.taps));
  return (
    <Panel big title="Top cards" aside="most tapped first">
      {d.top.length === 0 ? (
        <p className="border-t border-line py-4 text-[13px] text-muted">No taps yet. When people tap your cards, the most tapped show here.</p>
      ) : (
        <>
          {d.top.map((l) => {
            const share = Math.round((l.taps / all) * 100);
            return (
              <Link key={l.id} href={`${base}/analytics/${l.id}${q}`}
                className="row-tap group flex h-11 items-center gap-2.5 md:h-14 md:gap-3 md:border-b md:border-subtle">
                {l.tile ? (
                  <>
                    <span className="md:hidden"><BrandTile k={l.tile} size={30} radius={7} /></span>
                    <span className="hidden md:block"><BrandTile k={l.tile} size={32} radius={7} /></span>
                  </>
                ) : <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[7px] bg-accent-soft text-xs font-bold text-accent md:h-8 md:w-8">{(l.title || "?").slice(0, 1).toUpperCase()}</span>}
                <span className="flex min-w-0 max-w-[190px] flex-1 flex-col gap-[5px] md:max-w-[360px] md:gap-1.5">
                  <span className="truncate text-[13px] font-semibold leading-4 md:text-sm md:leading-[17px]">{l.title}</span>
                  <span className="block h-1.5 rounded-full bg-subtle"><i className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(3, Math.round((l.taps / most) * 100))}%` }} /></span>
                </span>
                <span className="ml-auto flex flex-col items-end gap-px">
                  <span className="font-display text-sm font-bold leading-[18px] md:text-[15px] md:leading-[19px]">{fmtNumber(l.taps)}</span>
                  <span className="hidden text-xs font-medium leading-[15px] text-muted md:block">{share}%</span>
                </span>
                <span aria-hidden className="row-chev w-1.5 text-base leading-[19px] text-[#666C77] md:w-[7px] md:text-lg md:leading-[22px]">›</span>
              </Link>
            );
          })}
          <Link href={`${base}/links`} className="hit w-fit text-[13px] font-semibold leading-4 text-accent hover:underline">See all links</Link>
        </>
      )}
    </Panel>
  );
}

/** Where visits came from: a ring you can hover (see SourcesRing). */
// with the tip, the header, ring and tip spread over the card's full height (Figma: 29px between each)
function Sources({ rows, visits, tip }: { rows: BarRow[]; visits: number; tip?: { label: string; href: string; kind?: "rule" | "card" } }) {
  return (
    <Panel big title="Where they came from" aside="app, site or link name" className={tip ? "justify-between" : undefined}>
      {rows.length === 0 ? <p className="py-2 text-[13px] text-muted">Nothing yet.</p> : <SourcesRing rows={rows} visits={visits} />}
      {/* Figma "Tip": 14px in, 12px corners, a soft orange wash, the sentence, then the link */}
      {tip && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-accent-soft p-3.5">
          <p className="text-[13px] leading-4 text-ink">{tip.label} sends the most people. {tip.kind === "card" ? "Put your best card first so they see it right away." : "Greet them with a Smart rule."}</p>
          <Link href={tip.href} className="hit text-[13px] font-semibold leading-4 text-accent hover:underline">{tip.kind === "card" ? "Edit your page →" : "Make a rule →"}</Link>
        </div>
      )}
    </Panel>
  );
}

/** One line each: a flag or icon, the name, a bar that is as full as its share, and the share (Figma D4 "Countries" and "Devices"). */
function ShareRows({ rows, lead, empty, nameW }: { rows: BarRow[]; lead: (r: BarRow) => React.ReactNode; empty: string; /** the fixed width of the name on a computer */ nameW: string }) {
  if (!rows.length) return <p className="py-2 text-[13px] text-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3 md:gap-3.5">
      {rows.map((r) => (
        <li key={r.label} className="group flex items-center gap-2.5 md:gap-3">
          {lead(r)}
          <span className={cx("w-[104px] min-w-0 shrink truncate text-[13px] font-medium md:text-sm", nameW)}>{r.label}</span>
          <span className="block h-1.5 w-[124px] min-w-6 shrink rounded-full bg-subtle md:w-[300px]"><i className="block h-full rounded-full bg-accent" style={{ width: `${r.pct ? Math.max(2, r.pct) : 0}%` }} /></span>
          <span className="ml-auto text-xs font-semibold md:text-[13px]">
            {r.n !== undefined ? <><span className="group-hover:hidden">{r.pct}%</span><span className="hidden group-hover:inline">{fmtNumber(r.n)} · {r.pct}%</span></> : `${r.pct}%`}
          </span>
        </li>
      ))}
    </ul>
  );
}
