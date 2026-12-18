import Link from "next/link";
import { ChevronLeft, Globe, Lock } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { DashPage } from "@/components/dashboard/DashPage";
import { Illustration } from "@/components/Illustration";
import { PageAlert } from "@/components/PageAlert";
import { RangeTabs } from "@/components/RangeTabs";
import { ActiveFilters, DateRange, FilterBar } from "@/components/insights/Controls";
import type { Controls } from "@/lib/range";
import { StatCard, type StatChange } from "@/components/StatCard";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { Columns } from "@/components/Columns";
import { TabbedPanels } from "@/components/insights/TabbedPanels";
import { BestDay, BestTime, CountPanel, CsvButton, QrPanel } from "@/components/insights/extra";
import { LinkDataButtons, RenameButton } from "@/components/links/LinkDataActions";
import type { LinkData, LinkDataRow } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";

const STATUS = {
  Active: "bg-ok-soft text-ok-ink",
  Paused: "bg-subtle text-muted",
  Expired: "bg-[#FEF3F2] text-danger",
} as const;

/** One short link's own page (Figma "One link · data" and "One link · no clicks yet"). */
export function LinkDataScreen({ d, base = "/dashboard", error, demo, controls, notice, qrLocked }: { /** Free: the "Link or QR" split is locked (Starter and Pro have it) */ qrLocked?: boolean; d: LinkData; base?: string; error?: string; demo?: boolean; /** the period menu and filters (left out on the sample screen, which keeps the simple tabs) */ controls?: Controls; notice?: string }) {
  const filtered = (d.filtering?.active.length ?? 0) > 0;
  const empty = d.clicks === 0 && !filtered;
  const none = d.clicks === 0;
  // this link has had clicks before: an empty period means "try a longer one", not "share your link"
  const hadClicks = (d.extra?.lifetime.total ?? 0) > 0;
  const back = `/dashboard/analytics/${d.id}`;
  const vs = d.period ? d.period.before : d.range === 7 ? "last week" : `the ${d.range} days before`;
  return (
    <DashPage demo={demo}
      title={<span className="flex min-w-0 items-center gap-3">
        <Link href={`${base}/links`} className="-my-3 flex shrink-0 items-center gap-1 py-3 pr-1 font-sans text-[13px] font-medium text-muted hover:text-ink">
          <ChevronLeft size={16} aria-hidden /> <span className="hidden min-[400px]:inline">Link shortener</span><span className="sr-only min-[400px]:hidden">Back to Link shortener</span>
        </Link>
        <span className="truncate">{d.title}</span>
        <RenameButton id={d.id} title={d.title} back={back} demo={demo} />
      </span>}>
      <div className="flex flex-col gap-4">
        {error && <PageAlert message={error} />}
        {notice && <PageAlert tone="notice" param="notice" message={notice} />}

        <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-5 xl:flex-row xl:items-center">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-2 sm:flex-nowrap">
            {d.tile ? <BrandTile k={d.tile} size={44} radius={12} />
              : <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#3B82F6] text-white"><Globe size={22} /></span>}
            <div className="min-w-0 flex-1 basis-[140px]">
              <p className="line-clamp-2 break-words font-display text-[20px] font-bold leading-tight sm:truncate sm:text-2xl" title={d.short}>{d.short.replace(/^https?:\/\//, "")}</p>
              <p className="mt-0.5 line-clamp-2 break-words text-xs text-muted sm:truncate">{d.line}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 max-sm:basis-full sm:ml-auto xl:ml-4">
              {d.protected && <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold leading-[13px] text-muted"><Lock size={11} /> Password</span>}
              <span className={cx("rounded-full px-2 py-[3px] text-xs font-semibold leading-[13px]", STATUS[d.status])}>{d.status}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LinkDataButtons id={d.id} short={d.short} slug={d.slug} title={d.title} clicks={d.clicks} paused={d.status === "Paused"} back={back} demo={demo} />
          </div>
        </section>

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
              {d.period?.label}{d.period?.sub && d.period.key !== "custom" ? ` · ${d.period.sub}` : ""}
              {d.period?.before ? ` · Compared with ${d.period.before}` : " · Nothing earlier to compare with"}
              {d.period && d.period.gran !== "day" ? ` · Drawn by the ${d.period.gran}` : ""}
            </p>
            {d.filtering && <ActiveFilters filtering={d.filtering} controls={controls} what="clicks" />}
          </div>
        )}

        {/* the same number card as Home and Invoices (Figma "Number cards · every case") */}
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {empty ? <>
            <StatCard empty label="Clicks" value="—" note="Fills up when people click" />
            <StatCard empty label="Today" value="—" note="Nothing yet today" />
            <StatCard empty label="Top source" value="—" note="Shows where clicks come from" />
            <StatCard empty label="Top device" value="—" note="Phone, computer or tablet" />
          </> : <>
            <StatCard label="Clicks" value={fmtNumber(d.clicks)} change={vs ? change(d.change, `vs ${vs}`) : null} note={vs ? undefined : "Everything so far"} />
            {d.today === null
              ? <StatCard label="Per day" value={d.perDay !== null && d.perDay !== undefined ? fmtNumber(d.perDay) : "—"} note="Average over this period" />
              : d.today ? <StatCard label="Today" value={fmtNumber(d.today)} change={change(d.todayChange, "vs yesterday")} />
              : <StatCard label="Today" value="0" note="Nothing yet today" />}
            <StatCard label="Top source" value={d.topSource?.label ?? "—"} note={d.topSource ? `${d.topSource.pct}% of clicks` : "Shows where clicks come from"} />
            <StatCard label="Top device" value={d.topDevice?.label ?? "—"} note={d.topDevice ? `${d.topDevice.pct}% of clicks` : "Phone, computer or tablet"} />
          </>}
        </div>

        {d.extra?.line && !none && <p className="-mt-1 px-1 text-[13px] text-muted md:text-sm">{d.extra.line}</p>}

        <section className="rounded-[20px] border border-line bg-surface p-5">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold">Clicks per {d.period?.gran ?? "day"}</h2>
            {!controls && <>
              <span className="ml-auto hidden sm:block"><RangeTabs base={`${base}/analytics/${d.id}`} current={d.range} maxDays={d.maxDays} /></span>
              <span className="ml-auto sm:hidden"><RangeTabs short base={`${base}/analytics/${d.id}`} current={d.range} maxDays={d.maxDays} /></span>
            </>}
          </div>
          <Bars days={d.days} empty={empty} />
          {empty && <p className="mt-3 text-center text-[13px] text-muted">{hadClicks ? "No clicks in this period. Try a longer one." : "No clicks yet. Share your link and the days fill in here."}</p>}
        </section>

        {none && filtered ? (
          <section className="rounded-[20px] border border-line bg-surface px-5 py-10 text-center">
            <h2 className="font-display text-xl font-bold">Nothing matches these filters</h2>
            <p className="mx-auto mt-1.5 max-w-[420px] text-sm text-muted">There are no clicks in this period with those filters. Remove one, or pick a longer period.</p>
          </section>
        ) : empty ? (
          <section className="flex flex-col items-center rounded-[20px] border border-line bg-surface px-5 py-12 text-center">
            <Illustration name="links" className="w-[190px] md:w-[240px]" />
            <h2 className="mt-4 font-display text-[22px] font-bold leading-tight md:text-2xl">{hadClicks ? "No clicks in this period" : "No clicks yet"}</h2>
            <p className="mt-2 max-w-[460px] text-sm leading-[21px] text-muted">{hadClicks ? "No clicks in this period. Try a longer one." : "Share your link and every click shows up here: when, where from and on what."}</p>
            <CopyBtn text={d.short} icon={false} label="Copy link" className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 text-sm font-semibold text-white hover:brightness-125 active:scale-[0.97]" />
          </section>
        ) : (
          <>
            <div className="grid items-start gap-4 lg:grid-cols-3">
              <Panel title="Location" rows={d.where} />
              <Panel title="Source" rows={d.how} />
              <Panel title="Devices" rows={d.devices} />
            </div>
            <section className="rounded-[20px] border border-line bg-surface p-5">
              <div className="flex items-center gap-3"><h2 className="text-sm font-semibold">Recent clicks</h2>{d.extra && !controls && <span className="ml-auto"><CsvButton extra={d.extra} /></span>}</div>
              <div className="mt-3 text-[13px]">
                <div className="hidden grid-cols-[110px_1fr_1fr_110px] gap-3 pb-2 text-xs font-medium text-muted sm:grid"><span>When</span><span>Location</span><span>Source</span><span>Device</span></div>
                {d.recent.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-line py-3 sm:grid sm:grid-cols-[110px_1fr_1fr_110px]">
                    <span className="font-semibold sm:font-normal">{r.when}</span>
                    <span className="min-w-0 flex-1 truncate sm:flex-none">{r.where}</span>
                    <span className="w-full truncate text-xs text-muted sm:w-auto sm:text-[13px] sm:text-ink">{r.how}</span>
                    <span className="text-xs text-muted sm:text-[13px] sm:text-ink">{r.device}</span>
                  </div>
                ))}
              </div>
            </section>
            {d.extra && <>
              <TabbedPanels label="Best day or best time" cols={2} tabs={[
                { key: "day", label: "Best day", node: <BestDay extra={d.extra} what="click" /> },
                { key: "time", label: "Best time", node: <BestTime extra={d.extra} what="click" /> },
              ]} />
              <TabbedPanels label="Browser, system or how they opened it" cols={3} tabs={[
                { key: "browser", label: "Browser", node: <CountPanel title="Browser" rows={d.extra.browsers} /> },
                { key: "system", label: "System", node: <CountPanel title="System" rows={d.extra.systems} /> },
                { key: "via", label: "Link or QR", node: qrLocked ? <QrPanel scans={0} views={0} locked title="Link or QR code" aside="how they opened it" /> : <CountPanel title="Link or QR code" aside="how they opened it" rows={d.extra.via} accent={(i) => (i === 1 ? "#D97F14" : undefined)} /> },
              ]} />
            </>}
          </>
        )}
      </div>
    </DashPage>
  );
}

/** "+12% vs last week": green up, red down, grey when nothing changed; no line when there is nothing to compare with. */
function change(pct: number | null, after: string): StatChange | null {
  if (pct === null) return null;
  return { text: `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct)}%`, good: pct >= 0, after };
}

function Bars({ days, empty }: { days: LinkData["days"]; empty: boolean }) {
  const many = days.length > 7;
  const step = days.length > 31 ? 14 : days.length > 14 ? 5 : 1;
  // an empty chart is only grey stubs; with clicks every bar can be hovered or tapped for its number
  if (empty) {
    return (
      <div className={cx("mt-4 flex items-end", many ? "gap-1" : "gap-2.5")} style={{ height: 150 }}>
        {days.map((x, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <i className={cx("block w-full bg-subtle", many ? "rounded-[3px]" : "rounded-md")} style={{ height: 8 }} />
            <span className={cx("whitespace-nowrap text-xs text-muted", i % step !== (days.length - 1) % step && "invisible")}>{x.label}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <Columns className="mt-4" height={160} gap={many ? 4 : 10} radius={many ? 3 : 6} active={days.length - 1} labelEvery={step}
      items={days.map((x) => ({ label: x.label, value: x.taps, tip: `${x.title && x.label !== "Today" ? x.title : x.label} · ${fmtNumber(x.taps)} ${x.taps === 1 ? "click" : "clicks"}` }))} />
  );
}

function Panel({ title, rows }: { title: string; rows: LinkDataRow[] }) {
  const top = Math.max(1, ...rows.map((r) => r.pct));
  return (
    <section className="min-w-0 rounded-[20px] border border-line bg-surface p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-3 flex flex-col gap-3">
        {rows.length === 0 && <p className="text-[13px] text-muted">Nothing yet.</p>}
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-2 text-[13px]">
              <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
              <span className="shrink-0 text-muted">{fmtNumber(r.n)} · {r.pct}%</span>
            </div>
            <span className="block h-1.5 rounded-[3px] bg-subtle"><i className="block h-full rounded-[3px] bg-accent" style={{ width: `${Math.max(2, (r.pct / top) * 100)}%` }} /></span>
          </div>
        ))}
      </div>
    </section>
  );
}
