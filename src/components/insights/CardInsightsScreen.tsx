import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { DashPage } from "@/components/dashboard/DashPage";
import { CardActions } from "@/components/insights/CardActions";
import { DayChart } from "@/components/insights/DayChart";
import { Bars, Panel, Stat } from "@/components/insights/parts";
import type { CardInsightsData } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";

const STATUS = {
  Active: "bg-ok-soft text-ok-ink",
  Paused: "bg-subtle text-muted",
  Expired: "bg-[#FEF3F2] text-danger",
} as const;

/** Insights for one card or short link (Figma D5). */
export function CardInsightsScreen({ d, slug, base = "/dashboard", error, demo }: { d: CardInsightsData; slug: string; base?: string; error?: string; demo?: boolean }) {
  const q = d.range === 7 ? "" : `?range=${d.range}`;
  const period = d.range === 7 ? "this week" : `in ${d.range} days`;
  return (
    <DashPage demo={demo}
      title={<span className="flex min-w-0 items-center gap-3">
        <Link href={`${base}/analytics${q}`} className="-my-3 flex shrink-0 items-center gap-1 py-3 pr-1 font-sans text-[13px] font-medium text-muted hover:text-ink">
          <ChevronLeft size={16} /> Insights
        </Link>
        <span className="truncate">{d.title}</span>
      </span>}
      actions={<CardActions id={d.id} short={d.short} slug={slug} paused={d.status === "Paused"} back={`/dashboard/analytics/${d.id}`} demo={demo} />}>
      <div className="flex flex-col gap-4">
        {error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

        <section className="flex items-center gap-3.5 rounded-[20px] border border-line bg-surface p-5">
          {d.tile ? <BrandTile k={d.tile} size={44} radius={12} />
            : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft font-display text-lg font-bold text-accent">{(d.title || "?").slice(0, 1).toUpperCase()}</span>}
          <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <p className="truncate text-[15px] font-semibold text-accent">{d.short.replace(/^https?:\/\//, "")}</p>
            <p className="truncate text-xs text-muted">{d.line}</p>
          </div>
          <span className={cx("shrink-0 rounded-full px-2 py-[3px] text-xs font-semibold leading-[13px]", STATUS[d.status])}>{d.status}</span>
        </section>

        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <Stat big={false} label={`Taps ${period}`} value={fmtNumber(d.taps)} />
          <Stat big={false} label="People" value={fmtNumber(d.people)} />
          <Stat big={false} label="Best day" value={d.bestDay} />
          <Stat big={false} label="Top place" value={d.topPlace} />
        </div>

        <DayChart title="Taps per day" days={d.days} show="taps" height={140} />

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Latest taps" gap={false} titlePad={false}>
            {d.latest.length === 0 ? (
              <p className="border-t border-line py-3 text-[13px] text-muted">No taps yet. Share this link and each tap shows here, with the time and place.</p>
            ) : d.latest.map((t) => (
              <div key={t.id} className="flex items-center gap-3.5 border-t border-line py-2.5 text-[13px]">
                <span className="w-[60px] shrink-0 font-semibold">{t.when}</span>
                <span className="min-w-0 flex-1 truncate sm:w-40 sm:flex-none">{t.where}</span>
                <span className="hidden w-[140px] truncate text-muted sm:block">{t.from}</span>
                <span className="hidden flex-1 sm:block" />
                <span className="shrink-0 text-xs text-muted">{t.device}</span>
              </div>
            ))}
          </Panel>
          <Panel title="Where they came from"><Bars rows={d.places} /></Panel>
        </div>
      </div>
    </DashPage>
  );
}
