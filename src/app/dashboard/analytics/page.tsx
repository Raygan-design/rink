import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BarChart, Breakdown } from "@/components/charts";
import { RangeTabs } from "@/components/RangeTabs";
import { Card, Chip, Empty, PageHeader, Stat } from "@/components/ui";
import { pct, parseRange, rollup } from "@/lib/analytics";
import { shortUrl } from "@/lib/brand";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import { fmtNumber, timeAgo } from "@/lib/utils";

export const metadata = { title: "Analytics" };

export default async function Analytics({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = parseRange((await searchParams).range);
  const { supabase } = await requirePage();
  const { clicks, views } = await loadEvents(supabase, range);
  const c = rollup(clicks, range), v = rollup(views, range);

  // clicks per link, for the "Top links" list
  const perLink = new Map<string, { title: string; slug: string; n: number }>();
  for (const r of clicks) {
    if (!r.link) continue;
    const cur = perLink.get(r.link.id) ?? { title: r.link.title, slug: r.link.slug, n: 0 };
    cur.n++;
    perLink.set(r.link.id, cur);
  }
  const top = [...perLink.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Analytics" sub="See what people tap, where they come from, and when." actions={<RangeTabs base="/dashboard/analytics" current={range} />} />

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Page views" value={fmtNumber(v.total)} />
        <Stat label="Link clicks" value={fmtNumber(c.total)} />
        <Stat label="Click rate" value={v.total ? `${pct(c.total, v.total)}%` : "—"} />
        <Stat label="Unique visitors" value={fmtNumber(v.unique)} />
      </div>

      <Card title="Link clicks over time" sub={`Last ${range} days`} className="mb-5">
        <BarChart data={c.byDay} />
      </Card>

      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <Card title="Top links" sub="Click one for details">
          {top.length === 0 ? <p className="text-sm text-muted">Nothing yet.</p> : (
            <ul className="space-y-1">
              {top.map(([id, l]) => (
                <li key={id}>
                  <Link href={`/dashboard/analytics/${id}`} className="-mx-2 flex items-center gap-2 rounded-xl px-2 py-2.5 hover:bg-app">
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{l.title}</span><span className="text-xs text-muted">/l/{l.slug}</span></span>
                    <span className="text-sm font-bold">{fmtNumber(l.n)}</span><ChevronRight size={16} className="text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Where clicks come from"><Breakdown rows={c.sources} total={c.total} /></Card>
        <Card title="Countries"><Breakdown rows={c.countries} total={c.total} /></Card>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <Card title="Devices"><Breakdown rows={c.devices} total={c.total} /></Card>
        <Card title="Where page views come from" className="lg:col-span-2"><Breakdown rows={v.sources} total={v.total} /></Card>
      </div>

      <Card title="Recent clicks" sub="Newest first">
        {clicks.length === 0 ? <Empty title="No clicks in this period" body="Share your link and they'll show up here." /> : (
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead><tr className="text-xs text-muted"><th className="px-2 py-2 font-medium">When</th><th className="px-2 font-medium">Link</th><th className="px-2 font-medium">Location</th><th className="px-2 font-medium">Device</th><th className="px-2 font-medium">Source</th><th className="px-2 font-medium">Bio link</th></tr></thead>
              <tbody className="divide-y divide-line">
                {clicks.slice(0, 20).map((r, i) => (
                  <tr key={i}>
                    <td className="px-2 py-3 font-semibold whitespace-nowrap">{timeAgo(r.ts)}</td>
                    <td className="px-2">{r.link && <Chip>{shortUrl(r.link.slug).replace(/^https?:\/\//, "")}</Chip>}</td>
                    <td className="px-2">{[r.city, r.country].filter(Boolean).join(", ") || "Unknown"}</td>
                    <td className="px-2 text-muted">{[r.os, r.browser].filter(Boolean).join(" · ")}</td>
                    <td className="px-2">{r.referrer ?? "Direct"}</td>
                    <td className="px-2">{r.bio_tag ? <Chip tone="muted">{r.bio_tag}</Chip> : <span className="text-muted">No tag</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
