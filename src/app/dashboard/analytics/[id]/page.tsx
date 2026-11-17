import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BarChart, Breakdown } from "@/components/charts";
import { CopyButton } from "@/components/CopyButton";
import { Card, Chip, Empty, PageHeader, Stat } from "@/components/ui";
import { parseRange, rollup } from "@/lib/analytics";
import { shortUrl } from "@/lib/brand";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { fmtNumber, hostOf, timeAgo } from "@/lib/utils";
import { RangeTabs } from "@/components/RangeTabs";

export const metadata = { title: "Link analytics" };

export default async function LinkAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string }> }) {
  const { id } = await params;
  const range = parseRange((await searchParams).range);
  const { supabase } = await requirePage();
  const { data } = await supabase.from("links").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const link = data as LinkRow;
  const { clicks } = await loadEvents(supabase, range, id);
  const c = rollup(clicks, range);
  const tags = new Map<string, number>();
  for (const r of clicks) tags.set(r.bio_tag ?? "No tag", (tags.get(r.bio_tag ?? "No tag") ?? 0) + 1);

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/dashboard/analytics" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"><ArrowLeft size={15} /> Analytics</Link>
      <PageHeader
        title={link.title || hostOf(link.destination)}
        sub={undefined}
        actions={<RangeTabs base={`/dashboard/analytics/${id}`} current={range} />}
      />
      <div className="-mt-3 mb-6 flex flex-wrap items-center gap-2.5">
        <Chip>{shortUrl(link.slug).replace(/^https?:\/\//, "")}<CopyButton text={shortUrl(link.slug)} className="-my-1 inline-flex rounded p-1 text-accent" /></Chip>
        <ArrowRight size={14} className="text-muted" />
        <span className="text-sm text-muted">{link.destination}</span>
        <Chip tone={link.active ? "ok" : "muted"}>{link.active ? "Active" : "Paused"}</Chip>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat label="Clicks" value={fmtNumber(c.total)} />
        <Stat label="Unique visitors" value={fmtNumber(c.unique)} />
        <Stat label="Last clicked" value={clicks[0] ? timeAgo(clicks[0].ts) : "—"} />
      </div>

      <Card title="Clicks over time" sub={`Last ${range} days, this link only`} className="mb-5"><BarChart data={c.byDay} /></Card>

      <div className="mb-5 grid gap-5 lg:grid-cols-4">
        <Card title="Where they came from"><Breakdown rows={c.sources} total={c.total} /></Card>
        <Card title="Bio link used"><Breakdown rows={[...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)} total={c.total} /></Card>
        <Card title="Countries"><Breakdown rows={c.countries} total={c.total} /></Card>
        <Card title="Devices"><Breakdown rows={c.devices} total={c.total} /></Card>
      </div>

      <Card title="Click log" sub="Newest first. Only this link.">
        {clicks.length === 0 ? <Empty title="No clicks yet" body="Share this short link and every click will be listed here with time and place." /> : (
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead><tr className="text-xs text-muted"><th className="px-2 py-2 font-medium">When</th><th className="px-2 font-medium">Location</th><th className="px-2 font-medium">Device</th><th className="px-2 font-medium">Came from</th><th className="px-2 font-medium">Bio link</th></tr></thead>
              <tbody className="divide-y divide-line">
                {clicks.slice(0, 50).map((r, i) => (
                  <tr key={i}>
                    <td className="px-2 py-3 whitespace-nowrap"><span className="font-semibold">{new Date(r.ts).toLocaleString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span></td>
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
