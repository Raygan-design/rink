import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { RangeTabs } from "@/components/RangeTabs";
import { DashPage } from "@/components/dashboard/DashPage";
import { DayChart } from "@/components/insights/DayChart";
import { Bars, Panel, Stat } from "@/components/insights/parts";
import type { InsightsData } from "@/lib/insights";
import { fmtNumber } from "@/lib/utils";

/** Insights (Figma D4): the week in one sentence, four numbers, then the details. */
export function InsightsScreen({ d, base = "/dashboard", demo }: { d: InsightsData; base?: string; demo?: boolean }) {
  const rate = d.views ? Math.min(100, Math.round((d.taps / d.views) * 100)) : null;
  const q = d.range === 7 ? "" : `?range=${d.range}`;
  return (
    <DashPage demo={demo} title="Insights" actionsOnPhone={false} actions={<RangeTabs base={`${base}/analytics`} current={d.range} maxDays={d.maxDays} />}>
      <div className="flex flex-col gap-4">
        <div className="-mb-1 md:hidden"><RangeTabs short base={`${base}/analytics`} current={d.range} maxDays={d.maxDays} /></div>
        <section className="flex flex-col gap-1.5 rounded-[20px] bg-accent-soft p-[18px] md:p-[22px]">
          {d.headline ? (
            <>
              <p className="font-display text-[17px] font-bold leading-[23px] md:text-[22px] md:leading-[28px]">{d.headline}</p>
              {d.summary && <p className="text-[13px] text-[#5A4A45] md:text-sm">{d.summary}</p>}
            </>
          ) : (
            <>
              <p className="font-display text-[22px] font-bold leading-[28px]">No visits yet</p>
              <p className="text-sm text-[#5A4A45]">Share your page link and this fills up. Every visit and every tap is counted, with where it came from and when.</p>
            </>
          )}
        </section>

        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <Stat label="Page views" value={fmtNumber(d.views)} note="Times your page was opened" phoneNote="Times opened" />
          <Stat label="Link taps" value={fmtNumber(d.taps)} note="Taps on any card" phoneNote="Taps on a card" />
          <Stat label="Tap rate" value={rate === null ? "—" : `${rate}%`} note={rate === null ? "Out of 100 visitors, how many tapped" : `Out of 100 visitors, ${rate} tapped`} phoneNote="Of 100, who tapped" />
          <Stat label="People" value={fmtNumber(d.people)} note="Each person counted once a day" phoneNote="Different visitors" />
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <DayChart title="Visits and taps per day" days={d.days} switchable />
          <Panel title="Top cards" gap={false}>
            {d.top.length === 0 ? (
              <p className="border-t border-line py-3 text-[13px] text-muted">No taps yet. When people tap your cards, the most tapped show here.</p>
            ) : d.top.map((l) => (
              <Link key={l.id} href={`${base}/analytics/${l.id}${q}`} className="row-tap group -mx-2 flex items-center gap-2.5 border-t border-line px-2 py-[9px]">
                {l.tile ? <BrandTile k={l.tile} size={26} radius={7} />
                  : <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] bg-accent-soft text-xs font-bold text-accent">{(l.title || "?").slice(0, 1).toUpperCase()}</span>}
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium group-hover:underline">{l.title}</span>
                <span className="text-[13px] font-semibold">{fmtNumber(l.taps)}</span>
                <ChevronRight size={14} className="row-chev shrink-0 text-[#A3A198]" />
              </Link>
            ))}
          </Panel>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-3">
          <Panel title="Where they came from" aside="app or site"><Bars rows={d.sources} /></Panel>
          <Panel title="Where they are"><Bars rows={d.countries} /></Panel>
          <Panel title="What they use"><Bars rows={d.devices} /></Panel>
        </div>
      </div>
    </DashPage>
  );
}
