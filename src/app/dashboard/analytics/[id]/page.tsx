import { notFound } from "next/navigation";
import { BRAND, brandKeyForUrl } from "@/components/BrandIcon";
import { LinkDataScreen } from "@/components/links/LinkDataScreen";
import { parseRange, sinceIso } from "@/lib/analytics";
import { shortUrl } from "@/lib/brand";
import { buildLinkData } from "@/lib/insights";
import { loadLinkStats, loadPlaces, viewerTimeZone } from "@/lib/stats-load";
import { mapLinkStats } from "@/lib/stats";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { hostOf, shortAgo } from "@/lib/utils";

export const metadata = { title: "Link shortener" };

export default async function LinkAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, user, page } = await requirePage();
  const plan = await getPlan(supabase, user.id);
  const maxDays = PLAN_LIMITS[plan].historyDays;
  const range = Math.min(parseRange(sp.range), maxDays);
  const tz = await viewerTimeZone();
  // the new way: the database adds everything up exactly, in your time zone (migration 0012); null until it has been run
  const raw = await loadLinkStats(supabase, id, range, tz);
  const [{ data }, { count: onPage }, places, events, prev] = await Promise.all([
    supabase.from("links").select("*").eq("id", id).maybeSingle(),
    supabase.from("blocks").select("id", { count: "exact", head: true }).eq("link_id", id),
    loadPlaces(supabase, page.id),
    raw ? Promise.resolve({ clicks: [] as Awaited<ReturnType<typeof loadEvents>>["clicks"] }) : loadEvents(supabase, range, id),
    // the period before, only to say "+12% vs last week" (older way)
    raw ? Promise.resolve({ count: 0 }) : supabase.from("clicks").select("ts", { count: "exact", head: true }).eq("link_id", id).gte("ts", sinceIso(range * 2)).lt("ts", sinceIso(range)),
  ]);
  if (!data) notFound();
  const link = data as LinkRow;
  const stats = raw
    ? mapLinkStats(raw, { places, ago: shortAgo, canExport: PLAN_LIMITS[plan].csvExport, exportHref: `/dashboard/analytics/export?kind=link&id=${id}&range=${range}` })
    : buildLinkData({ clicks: events.clicks, range, prevClicks: range * 2 <= maxDays ? prev.count ?? 0 : null, places: new Map([...places].map(([k, v]) => [k, { label: v.label }])), ago: shortAgo });
  const expired = !!(link.expires_at && new Date(link.expires_at).getTime() < Date.now());
  const made = new Date(link.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <LinkDataScreen error={sp.error} d={{
      id: link.id,
      title: link.title || hostOf(link.destination),
      tile: brandKeyForUrl(link.destination),
      short: shortUrl(link.slug),
      slug: link.slug,
      line: `Goes to ${link.destination.replace(/^https?:\/\/(www\.)?/, "")} · ${onPage ? "On your page · " : ""}Made ${made}`,
      status: expired ? "Expired" : link.active ? "Active" : "Paused",
      protected: !!link.password_hash,
      range, maxDays,
      ...stats,
    }} />
  );
}
