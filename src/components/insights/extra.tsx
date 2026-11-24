import Link from "next/link";
import { Download, Lightbulb, Lock } from "lucide-react";
import { Columns } from "@/components/Columns";
import { Panel } from "@/components/insights/parts";
import type { CountRow, Idea, SmartResult, StatsExtra } from "@/lib/insights";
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
    <Panel title="Best day" aside={`when people ${what}`}>
      {!has ? <p className="py-6 text-[13px] text-muted">Nothing yet.</p> : (
        <>
          <Columns height={140} gap={10} maxBar={34} active={best?.index}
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
    <Panel title="Best time" aside="hour of the day, your time">
      {!has ? <p className="py-6 text-[13px] text-muted">Nothing yet.</p> : (
        <>
          <Columns height={140} gap={3} radius={3} active={best?.index}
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
              <div className="flex items-baseline gap-2 text-[13px]">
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

/** Totals since the beginning, whatever period is chosen above. */
export function AllTime({ title = "All time", aside, items }: { title?: string; aside: string; items: [string, string][] }) {
  return (
    <Panel title={title} aside={aside}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4">
        {items.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <p className="text-xs text-muted">{k}</p>
            <p className="mt-0.5 truncate font-display text-[22px] font-bold leading-tight">{v}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Download the numbers as a spreadsheet. On a plan without it the button is shown with the plan that has it. */
export function CsvButton({ extra, className }: { extra: StatsExtra; className?: string }) {
  const base = "inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-semibold";
  if (extra.canExport) {
    return <a href={extra.exportHref} download data-no-progress className={cx(base, "hover:bg-app active:scale-[0.97]", className)}><Download size={15} /> Download CSV</a>;
  }
  return (
    <span title="Downloads are on the Starter plan and above" aria-disabled className={cx(base, "cursor-not-allowed text-muted", className)}>
      <Lock size={14} /> Download CSV <span className="rounded-full bg-subtle px-2 py-[2px] text-[11px] font-semibold text-muted">Starter</span>
    </span>
  );
}

/** "Ideas for you": a few things worth doing, from the numbers (see ideas.ts). Plain cards, each with one action when there is one. */
export function IdeasPanel({ ideas }: { ideas: Idea[] }) {
  if (ideas.length === 0) return null;
  return (
    <section aria-label="Ideas for you" className="flex flex-col gap-2.5">
      <h2 className="flex items-center gap-1.5 px-1 text-[15px] font-semibold"><Lightbulb size={16} className="text-accent" aria-hidden /> Ideas for you</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {ideas.map((i) => (
          <div key={i.id} className="flex flex-col gap-1.5 rounded-[20px] border border-line bg-surface p-5">
            <p className="text-[14px] font-semibold leading-5">{i.title}</p>
            <p className="text-[13px] leading-5 text-muted">{i.body}</p>
            {i.cta && <Link href={i.cta.href} className="mt-auto pt-2 text-[13px] font-semibold text-accent hover:underline">{i.cta.label} →</Link>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** How each Smart rule did: who was shown it, and how many of them tapped a card. */
export function SmartPanel({ results }: { results: SmartResult[] }) {
  const best = results.filter((r) => r.id !== "" && r.rate !== null && r.people >= 10).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
  const rest = results.find((r) => r.id === "");
  return (
    <Panel title="Smart page" aside="how each rule did">
      <div className="mt-1 overflow-x-auto">
        <div className="min-w-[420px]">
          <div className="grid grid-cols-[minmax(0,1fr)_80px_80px_80px] gap-3 border-b border-line pb-2 text-xs font-medium text-muted"><span>Shown to</span><span className="text-right">People</span><span className="text-right">Tapped</span><span className="text-right">Tap rate</span></div>
          {results.map((r) => (
            <div key={r.id || "none"} className="grid grid-cols-[minmax(0,1fr)_80px_80px_80px] items-center gap-3 border-b border-line py-2.5 text-[13px] last:border-b-0">
              <span className="min-w-0 truncate font-medium" title={r.label}>{r.label}</span>
              <span className="text-right">{fmtNumber(r.people)}</span>
              <span className="text-right">{fmtNumber(r.tappers)}</span>
              <span className="text-right font-semibold">{r.rate === null ? "—" : `${r.rate}%`}</span>
            </div>
          ))}
        </div>
      </div>
      {best && rest && rest.rate !== null && best.rate !== null && best.people >= 10 && rest.people >= 10 && (
        <p className="text-[13px] text-[#535862]">{best.rate > rest.rate ? `“${best.label}” does better than the page without a rule (${best.rate}% against ${rest.rate}%).` : best.rate < rest.rate ? `“${best.label}” does worse than the page without a rule (${best.rate}% against ${rest.rate}%). A different message might help.` : "Your rule and the page without it do the same."}</p>
      )}
      <p className="text-xs text-muted">A person counts once a day. Small groups are chance, so wait for 10 or more people before judging a rule.</p>
    </Panel>
  );
}
