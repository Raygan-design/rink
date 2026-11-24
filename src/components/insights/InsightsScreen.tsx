import Link from "next/link";
import { ChevronRight, Monitor, Smartphone, Tablet } from "lucide-react";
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
import { BestDay, BestTime, CountPanel, CsvButton, IdeasPanel, QrPanel, SmartPanel } from "@/components/insights/extra";
import { Panel } from "@/components/insights/parts";
import { flagOf, periodWords, type BarRow, type InsightsData } from "@/lib/insights";
import { fmtNumber } from "@/lib/utils";

/**
 * Insights (Figma D4), read top to bottom:
 * the week in one line → the period → Overview (four numbers, tap one for its
 * chart) → which cards get tapped and where people come from → where they are
 * and what they use.
 */
export function InsightsScreen({ d, base = "/dashboard", demo, shareUrl, show, controls, notice, warning }: { /** counting problems lately: some visits may be missing */ warning?: string; d: InsightsData; /** the period menu and filters (left out on the sample screens, which keep the simple 7/30/90 tabs) */ controls?: Controls; /** "90 days is on the Pro plan and above. Showing the last 7 days." */ notice?: string; show?: "views" | "taps" | "rate" | "people"; base?: string; demo?: boolean; /** your page link, for the Copy button when nobody has visited yet */ shareUrl?: string }) {
  const q = d.range === 7 ? "" : `?range=${d.range}`;
  const words = d.period ? { now: d.period.now, before: d.period.before ?? "" } : periodWords(d.range);
  const filtered = (d.filtering?.active.length ?? 0) > 0;
  return (
    <DashPage demo={demo} title="Insights">
      <div className="flex flex-col gap-3 md:gap-5">
        {warning && <PageAlert param="warning" message={warning} />}
        {notice && <PageAlert tone="notice" param="notice" message={notice} />}
        {/* the week in one line, then the period */}
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-6">
          <div className="min-w-0">
            <p className="font-display text-lg font-bold leading-snug md:text-[22px] md:leading-[28px]">{d.headline ?? (filtered ? "Nothing matches these filters" : "No visits yet")}</p>
            <p className="mt-1 max-w-[720px] text-[13px] text-muted md:text-sm">
              {d.headline ? d.summary : filtered ? "Nothing in this period matches. Remove a filter, or pick a longer period." : "Share your page link and this fills up. Every visit and every tap is counted, with where it came from and when."}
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
            <div className="flex flex-wrap items-center gap-2.5 md:gap-3">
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
        {!d.headline && !filtered && shareUrl && (
          <section className="flex flex-col items-center gap-2 rounded-[20px] border border-line bg-surface px-6 py-7 text-center">
            <Illustration name="insights" className="w-[150px]" />
            <h2 className="font-display text-xl font-bold">Insights fill up as people visit</h2>
            <p className="max-w-[460px] text-sm leading-[21px] text-muted">See who visits, which cards they tap, and where they come from. Share your link to get the first numbers.</p>
            <CopyBtn text={shareUrl} label="Copy my link" className="hit mt-1 inline-flex h-10 items-center justify-center gap-[7px] rounded-[11px] bg-accent px-4 text-[13px] font-semibold text-white hover:brightness-95 [&_svg]:text-white" />
          </section>
        )}

        <Overview initial={show} gran={d.period?.gran} rate={d.rate} views={d.views} taps={d.taps} people={d.people} change={d.change} days={d.days} before={words.before} />

        <Words open={d.views < 100} />

        {d.ideas && <IdeasPanel ideas={d.ideas} />}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <TopCards d={d} base={base} q={q} />
          <Sources rows={d.sources} visits={d.views} />
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Countries" aside="where your visitors are">
            <ShareRows rows={d.countries} lead={(r) => <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-app text-[15px] leading-none">{flagOf(r.code) || "🌍"}</span>} empty="Nobody yet." />
          </Panel>
          <Panel title="Devices" aside="what they use">
            <ShareRows rows={d.devices} empty="Nothing yet." lead={(r) => {
              const Icon = r.label === "Computer" ? Monitor : r.label === "Tablet" ? Tablet : Smartphone;
              return <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-app text-ink"><Icon size={14} /></span>;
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
          <QrPanel scans={d.extra.qr} views={d.views} />
        </>}
      </div>
    </DashPage>
  );
}

/** The most tapped cards, each with its share of all taps. */
function TopCards({ d, base, q }: { d: InsightsData; base: string; q: string }) {
  const all = Math.max(1, d.taps);
  return (
    <Panel title="Top cards" aside="most tapped first" gap={false}
      right={<Link href={`${base}/links`} className="hit -my-2 py-2 text-xs font-semibold text-accent hover:underline">See all links</Link>}>
      {d.top.length === 0 ? (
        <p className="border-t border-line py-4 text-[13px] text-muted">No taps yet. When people tap your cards, the most tapped show here.</p>
      ) : (
        <div className="mt-1">
          <div className="hidden grid-cols-[minmax(0,1fr)_120px_56px_16px] items-center gap-3 border-b border-line pb-2 text-xs font-medium text-muted md:grid">
            <span>Card</span><span>Share of taps</span><span className="text-right">Taps</span><span />
          </div>
          {d.top.map((l) => {
            const share = Math.round((l.taps / all) * 100);
            return (
              <Link key={l.id} href={`${base}/analytics/${l.id}${q}`}
                className="row-tap group -mx-2 grid grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-3 border-b border-line px-2 py-2.5 last:border-b-0 md:grid-cols-[minmax(0,1fr)_120px_56px_16px]">
                <span className="flex min-w-0 items-center gap-2.5">
                  {l.tile ? <BrandTile k={l.tile} size={28} radius={8} />
                    : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent-soft text-xs font-bold text-accent">{(l.title || "?").slice(0, 1).toUpperCase()}</span>}
                  <span className="min-w-0 truncate text-[13px] font-semibold">{l.title}</span>
                </span>
                <span className="hidden items-center gap-2 md:flex">
                  <span className="h-1.5 flex-1 rounded-full bg-subtle"><i className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(3, share)}%` }} /></span>
                  <span className="w-8 text-right text-xs text-muted">{share}%</span>
                </span>
                <span className="text-right font-display text-[15px] font-bold">{fmtNumber(l.taps)}</span>
                <ChevronRight size={15} className="row-chev text-[#717680]" />
              </Link>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

/** Where visits came from: a ring you can hover (see SourcesRing). */
function Sources({ rows, visits }: { rows: BarRow[]; visits: number }) {
  return (
    <Panel title="Where they came from" aside="app, site or link name">
      {rows.length === 0 ? <p className="py-2 text-[13px] text-muted">Nothing yet.</p> : <SourcesRing rows={rows} visits={visits} />}
    </Panel>
  );
}

/** Rows with something in front (a flag, an icon), a share and a bar. */
function ShareRows({ rows, lead, empty }: { rows: BarRow[]; lead: (r: BarRow) => React.ReactNode; empty: string }) {
  if (!rows.length) return <p className="py-2 text-[13px] text-muted">{empty}</p>;
  const top = Math.max(1, ...rows.map((r) => r.pct));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label} className="group flex items-center gap-2.5">
          {lead(r)}
          <span className="flex min-w-0 flex-1 flex-col gap-[5px]">
            <span className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{r.label}</span>
              <span className="text-[13px] font-semibold">
                {r.n !== undefined ? <><span className="group-hover:hidden">{r.pct}%</span><span className="hidden group-hover:inline">{fmtNumber(r.n)} · {r.pct}%</span></> : `${r.pct}%`}
              </span>
            </span>
            <span className="block h-1.5 rounded-full bg-subtle"><i className="block h-full rounded-full bg-accent" style={{ width: `${r.pct ? Math.max(2, (r.pct / top) * 100) : 0}%` }} /></span>
          </span>
        </li>
      ))}
    </ul>
  );
}
