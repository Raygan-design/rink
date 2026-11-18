import Link from "next/link";
import { BarChart3, ChevronRight, MousePointerClick } from "lucide-react";
import { BarChart, Breakdown } from "@/components/charts";
import { RangeTabs } from "@/components/RangeTabs";
import { BrandTile, brandKeyForUrl } from "@/components/BrandIcon";
import { DashPage } from "@/components/dashboard/DashPage";
import { Card, Chip, Empty } from "@/components/ui";
import { pct, parseRange, rollup } from "@/lib/analytics";
import { loadEvents } from "@/lib/queries";
import { historyDaysFor } from "@/lib/plan-limits";
import { requirePage } from "@/lib/session";
import { countryName, fmtNumber, plural, timeAgo } from "@/lib/utils";

export const metadata = { title: "Insights" };

function Explained({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-[20px] border border-line bg-surface p-5">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl font-bold leading-none">{value}</p>
      <p className="mt-2.5 text-xs leading-snug text-muted">{note}</p>
    </div>
  );
}

export default async function Analytics({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { supabase, user } = await requirePage();
  const maxDays = await historyDaysFor(supabase, user.id);
  const range = Math.min(parseRange((await searchParams).range), maxDays);
  const [{ clicks, views }, { data: linkRows }] = await Promise.all([
    loadEvents(supabase, range),
    supabase.from("links").select("id,title,slug,active,destination").order("created_at", { ascending: false }),
  ]);
  const c = rollup(clicks, range), v = rollup(views, range);

  const perLink = new Map<string, number>();
  for (const r of clicks) if (r.link) perLink.set(r.link.id, (perLink.get(r.link.id) ?? 0) + 1);
  const ranked = (linkRows ?? [])
    .map((l) => ({ ...l, n: perLink.get(l.id) ?? 0 }))
    .sort((a, b) => b.n - a.n);
  const maxN = Math.max(1, ...ranked.map((l) => l.n));

  const countries = c.countries.map(([k, n]) => [countryName(k === "Direct / unknown" ? null : k), n] as [string, number]);
  const topSource = c.sources[0], topCountry = countries[0], topLink = ranked[0];
  const hasData = v.total + c.total > 0;
  const rate = v.total ? Math.min(100, pct(c.total, v.total)) : 0;

  return (
    <DashPage title="Insights" sub="How your page and cards are doing, in plain words." actions={<RangeTabs base="/dashboard/analytics" current={range} maxDays={maxDays} />}>

      <section className="mb-5 rounded-[20px] bg-accent-soft p-6">
        {hasData ? (
          <>
            <p className="font-display text-2xl font-bold leading-snug md:text-[28px]">
              In the last {range} days, {plural(v.total, "person", "people")} opened your page and {plural(c.total, "link tap")} followed.
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              {topLink && topLink.n > 0 && <li>Your top link is <b>{topLink.title}</b> with {plural(topLink.n, "click")}.</li>}
              {topSource && c.total > 0 && <li>Most clicks came from <b>{topSource[0] === "Direct / unknown" ? "people who opened your link directly" : topSource[0]}</b>.</li>}
              {topCountry && c.total > 0 && topCountry[0] !== "Unknown" && <li>Most visitors are in <b>{topCountry[0]}</b>.</li>}
              {v.total > 0 && <li>Out of every 100 visitors, <b>{Math.round(rate)}</b> tapped a link.</li>}
            </ul>
          </>
        ) : (
          <div>
            <p className="font-display text-2xl font-bold">No visits yet</p>
            <p className="mt-1 text-sm text-muted">Share your page link and this fills up. Every tap on a link is counted, with where it came from and when.</p>
          </div>
        )}
      </section>

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Explained label="Page views" value={fmtNumber(v.total)} note="Times your page was opened." />
        <Explained label="Link taps" value={fmtNumber(c.total)} note="Times someone tapped a card or link." />
        <Explained label="Tap rate" value={v.total ? `${rate}%` : "—"} note="Out of 100 visitors, how many tapped something." />
        <Explained label="People" value={fmtNumber(v.unique)} note="Different visitors (a person counts once a day)." />
      </div>

      <Card title="Taps per day" sub={`Last ${range} days`} className="mb-5">
        <BarChart data={c.byDay} />
      </Card>

      <Card title="Top cards and links" sub="Tap one to see its taps, places and times" className="mb-5">
        {ranked.length === 0 ? (
          <Empty icon={<BarChart3 size={26} />} title="No links yet" body="Add a link on your Page and it shows up here." />
        ) : (
          <ul className="-mx-2 divide-y divide-line">
            {ranked.map((l) => (
              <li key={l.id}>
                <Link href={`/dashboard/analytics/${l.id}`} className="flex items-center gap-4 rounded-xl px-2 py-3.5 hover:bg-app">
                  {brandKeyForUrl(l.destination ?? "") ? <BrandTile k={brandKeyForUrl(l.destination ?? "")!} size={32} radius={9} /> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-accent-soft text-xs font-bold text-accent">{(l.title || "?").slice(0, 1).toUpperCase()}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2"><span className="truncate text-sm font-semibold">{l.title || "Untitled"}</span>{!l.active && <Chip tone="muted">Paused</Chip>}</span>
                    <span className="mt-2 block h-1.5 rounded-full bg-subtle"><i className="block h-full rounded-full bg-accent" style={{ width: `${l.n ? Math.max(3, (l.n / maxN) * 100) : 0}%` }} /></span>
                  </span>
                  <span className="w-20 text-right"><span className="block font-display text-lg font-bold leading-none">{fmtNumber(l.n)}</span><span className="text-[11px] text-muted">{l.n === 1 ? "click" : "clicks"}</span></span>
                  <ChevronRight size={18} className="shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <Card title="Where they came from" sub="app or site">
          <Breakdown rows={c.sources.map(([k, n]) => [k === "Direct / unknown" ? "Opened your link directly" : k, n] as [string, number])} total={c.total} />
          <p className="mt-3 text-[11px] leading-relaxed text-muted">“Directly” means they typed it, scanned your QR code, or came from an app that hides where people come from.</p>
        </Card>
        <Card title="Where people are"><Breakdown rows={countries} total={c.total} /></Card>
        <Card title="What they use"><Breakdown rows={c.devices} total={c.total} /></Card>
      </div>

      <Card title="Recent clicks" sub="Newest first">
        {clicks.length === 0 ? <Empty icon={<MousePointerClick size={26} />} title="No clicks in this period" body="Share your link and they'll show up here." /> : (
          <ul className="-mx-2 divide-y divide-line">
            {clicks.slice(0, 15).map((r, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-2 py-3 text-sm">
                <span className="w-24 shrink-0 font-semibold">{timeAgo(r.ts)}</span>
                <span className="min-w-0 flex-1 truncate">
                  <b>{r.link?.title ?? "A link"}</b>
                  <span className="text-muted"> · {[r.city, countryName(r.country)].filter((x) => x && x !== "Unknown").join(", ") || "Unknown place"} · {r.referrer ? `from ${r.referrer}` : "opened directly"}</span>
                </span>
                <span className="text-xs text-muted">{r.device ?? ""}</span>
                {r.bio_tag && <Chip tone="muted">{r.bio_tag}</Chip>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </DashPage>
  );
}
