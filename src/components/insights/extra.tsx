import { Download, Lock } from "lucide-react";
import { LockTag, LockTrigger } from "@/components/plan/PlanLock";
import { LOCKS } from "@/lib/plan-copy";
import { Columns } from "@/components/Columns";
import { Panel } from "@/components/insights/parts";
import type { CountRow, SmartResult, StatsExtra } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";

/** The newer analytics panels, shared by Insights and a short link's own page (Figma "Best day", "Best time", "Browser", "All time"). */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const unit = (what: string, n: number) => `${fmtNumber(n)} ${n === 1 ? what : what + "s"}`;

/** Bars for the days of the week (best one in full orange). Hover or tap a bar for its number. */
export function BestDay({ extra, what }: { extra: StatsExtra; what: string }) {
  const best = extra.bestDay;
  const has = extra.weekdays.some((n) => n > 0);
  return (
    <Panel title="Best day" aside={`when people ${what}`} quiet>
      {!has ? <p className="py-6 text-[13px] text-muted">Nothing yet.</p> : (
        <>
          <Columns height={130} heightPhone={120} gap={8} maxBar={26} radius={5} active={best?.index}
            items={extra.weekdays.map((n, i) => ({ label: DAYS[i], value: n, tip: `${FULL[i]} · ${unit(what, n)}` }))} />
          {/* a best day from a handful of visits is just chance, so we wait for enough */}
          <p className="text-[13px] text-[#535862]">{best ? `${best.label} is the best day: ${fmtNumber(best.n)}.` : `Your best day shows once there are about 20 ${what}s.`}</p>
        </>
      )}
    </Panel>
  );
}

const hourName = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;

/** Bars for the 24 hours of the day, in your time. Hover or tap a bar for its number. */
export function BestTime({ extra, what }: { extra: StatsExtra; what: string }) {
  const best = extra.bestHour;
  const has = extra.hours.some((n) => n > 0);
  const tick = (h: number) => (h % 6 === 0 ? (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`) : "");
  return (
    <Panel title="Best time" aside="by hour, in your time zone" quiet>
      {!has ? <p className="py-6 text-[13px] text-muted">Nothing yet.</p> : (
        <>
          <Columns height={130} heightPhone={120} gap={3} radius={2} maxBar={8} active={best?.index}
            items={extra.hours.map((n, h) => ({ label: tick(h), value: n, tip: `${hourName(h)} · ${unit(what, n)}` }))} />
          <p className="text-[13px] text-[#535862]">{best ? `Most ${what}s come around ${best.label}.` : `Your best time shows once there are about 20 ${what}s.`}</p>
        </>
      )}
    </Panel>
  );
}

/** A list where each line has its count and share ("38 · 60%"). */
export function CountPanel({ title, aside, rows, empty = "Nothing yet.", accent }: { title: string; aside?: string; rows: CountRow[]; empty?: string; accent?: (i: number) => string | undefined }) {
  const top = Math.max(1, ...rows.map((r) => r.pct));
  return (
    <Panel title={title} aside={aside} className="min-w-0">
      {rows.length === 0 ? <p className="py-2 text-[13px] text-muted">{empty}</p> : (
        <div className="flex flex-col gap-3">
          {rows.map((r, i) => (
            <div key={r.label} className="flex flex-col gap-1.5">
              <div className="flex items-baseline gap-2 text-[13px] leading-[18px]">
                <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
                <span className="shrink-0 text-muted">{fmtNumber(r.n)} · {r.pct}%</span>
              </div>
              <span className="block h-1.5 rounded-[3px] bg-subtle"><i className="block h-full rounded-[3px] bg-accent" style={{ width: `${Math.max(2, (r.pct / top) * 100)}%`, background: accent?.(i) }} /></span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/** How many people scanned the page's QR code in this period, and what share of all page views that is. Says what to do when nobody has. */
export function QrPanel({ scans, views, label, locked, title = "QR code scans", aside = "times your page's QR code was scanned" }: { /** panel heading */ title?: string; aside?: string; scans: number; views: number; /** the period, small above the number ("This week") */ label?: string; /** Free only: QR scan counts come with Starter and Pro */ locked?: boolean }) {
  if (locked) {
    return (
      <Panel title={title} aside={aside} right={<LockTag tag="Starter" />}>
        <LockTrigger lock="qrScans" className="flex w-full flex-col gap-1 rounded-2xl bg-app px-4 py-3.5 text-left hover:bg-subtle">
          <span className="text-[14px] font-semibold leading-5">QR scan counts come with Starter</span>
          <span className="text-[13px] leading-5 text-muted">{LOCKS.qrScans.reason}</span>
          <span className="pt-1 text-[13px] font-semibold text-accent">Upgrade to see QR scan counts →</span>
        </LockTrigger>
      </Panel>
    );
  }
  const share = views > 0 ? Math.round((scans / views) * 100) : 0;
  return (
    <Panel title={title} aside={aside}>
      <div className="flex flex-col gap-3 md:min-h-[50px] md:flex-row md:justify-between md:gap-6">
        <div className="flex flex-col gap-0.5">
          {label && <p className="text-xs leading-[15px] text-muted">{label}</p>}
          <p className="font-display text-[22px] font-bold leading-7">{fmtNumber(scans)}</p>
        </div>
        <p className="text-[13px] leading-4 text-muted md:max-w-[560px] md:text-right">
          {scans > 0 ? `${share}% of your page views in this period.` : "No scans in this period. QR codes come with Starter: print one on a flyer, a menu or a poster, and its scans are counted on their own."}
        </p>
      </div>
    </Panel>
  );
}

/** Download the numbers as a spreadsheet. On a plan without it the button is shown with the plan that has it. */
export function CsvButton({ extra, className }: { extra: StatsExtra; className?: string }) {
  const base = "relative inline-flex h-9 w-9 items-center justify-center gap-2 border border-line bg-surface text-[13px] font-semibold md:w-auto md:px-3.5";
  // the locked one reads "lock, CSV, Starter" on a phone (a round-ended pill, 6px between) and "lock, Download CSV, Starter" on a computer
  if (extra.canExport) {
    return <a href={extra.exportHref} data-no-progress aria-label="Download CSV" className={cx(base, "rounded-xl before:absolute before:-inset-1 before:content-[''] hover:bg-app active:scale-[0.97]", className)}><Download size={15} aria-hidden /> <span className="hidden md:inline">Download CSV</span></a>;
  }
  return (
    <LockTrigger lock="insightCsv" className={cx(base, "w-auto gap-1.5 rounded-[18px] pl-3 pr-2.5 text-muted hover:text-ink md:gap-2 md:rounded-xl md:pl-3.5", className)}>
      <Lock size={11} aria-hidden /> <span className="md:hidden">CSV</span><span className="hidden md:inline">Download CSV</span> <LockTag tag="Pro" className="px-[7px] py-[2px]" />
    </LockTrigger>
  );
}

export { IdeasPanel } from "@/components/insights/Ideas";

/** How each Smart rule did: who was shown it, and how many of them tapped a card. */
export function SmartPanel({ results }: { results: SmartResult[] }) {
  const best = results.filter((r) => r.id !== "" && r.rate !== null && r.people >= 10).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
  const rest = results.find((r) => r.id === "");
  return (
    <Panel title="Smart page" aside="how each rule did">
      {/* a computer: a table with a thin line above each row; a phone: each rule on two lines */}
      <div className="hidden flex-col gap-3 md:flex">
        <div className="grid grid-cols-[minmax(0,1fr)_80px_80px_80px] gap-3 text-xs font-medium leading-5 text-muted"><span>Shown to</span><span className="text-right">People</span><span className="text-right">Tapped</span><span className="text-right">Tap rate</span></div>
        {results.map((r) => (
          <div key={r.id || "none"} className="contents">
            <i aria-hidden className="block h-px bg-line" />
            <div className="grid h-8 grid-cols-[minmax(0,1fr)_80px_80px_80px] items-center gap-3 text-[13px]">
              <span className="min-w-0 truncate font-medium" title={r.label}>{r.label}</span>
              <span className="text-right">{fmtNumber(r.people)}</span>
              <span className="text-right">{fmtNumber(r.tappers)}</span>
              <span className="text-right font-semibold">{r.rate === null ? "—" : `${r.rate}%`}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 md:hidden">
        {results.map((r) => (
          <div key={r.id || "none"} className="flex min-h-10 flex-col gap-0.5">
            <span className="min-w-0 truncate text-[13px] font-medium" title={r.label}>{r.label}</span>
            <span className="text-xs text-muted">{fmtNumber(r.people)} people · {fmtNumber(r.tappers)} tapped · {r.rate === null ? "—" : `${r.rate}%`} tap rate</span>
          </div>
        ))}
      </div>
      {best && rest && rest.rate !== null && best.rate !== null && best.people >= 10 && rest.people >= 10 && (
        <p className="text-[13px] leading-5 text-[#535862]">{best.rate > rest.rate ? `“${best.label}” does better than the page without a rule (${best.rate}% against ${rest.rate}%).` : best.rate < rest.rate ? `“${best.label}” does worse than the page without a rule (${best.rate}% against ${rest.rate}%). A different message might help.` : "Your rule and the page without it do the same."}</p>
      )}
      <p className="text-xs text-muted">A person counts once a day. Small groups are chance, so wait for 10 or more people before judging a rule.</p>
    </Panel>
  );
}
