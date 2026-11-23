import { brandKeyForUrl } from "@/components/BrandIcon";
import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { parseRange, sinceIso } from "@/lib/analytics";
import { buildInsights } from "@/lib/insights";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { loadEvents } from "@/lib/queries";
import { loadPageStats, loadPlaces, viewerTimeZone } from "@/lib/stats-load";
import { mapPageStats } from "@/lib/stats";
import { requirePage } from "@/lib/session";
import { hostOf } from "@/lib/utils";
import { pageUrl } from "@/lib/brand";

export const metadata = { title: "Insights" };

export default async function Analytics({ searchParams }: { searchParams: Promise<{ range?: string; show?: string }> }) {
  const { supabase, user, page } = await requirePage();
  const plan = await getPlan(supabase, user.id);
  const maxDays = PLAN_LIMITS[plan].historyDays;
  const sp = await searchParams;
  const range = Math.min(parseRange(sp.range), maxDays);
  const show = sp.show === "taps" || sp.show === "people" || sp.show === "rate" ? sp.show : "views";
  const tz = await viewerTimeZone();

  // the new way: the database adds everything up exactly, in your time zone (migration 0012)
  const raw = await loadPageStats(supabase, page.id, range, tz);
  if (raw) {
    const [{ data: linkRows }, places] = await Promise.all([supabase.from("links").select("id,title,destination"), loadPlaces(supabase, page.id)]);
    const cards = new Map((linkRows ?? []).map((l) => [l.id as string, { title: (l.title as string) || hostOf(l.destination as string), tile: brandKeyForUrl((l.destination as string) ?? "") }]));
    return <InsightsScreen shareUrl={pageUrl(page.username)} show={show}
      d={mapPageStats(raw, { places, cards, maxDays, canExport: PLAN_LIMITS[plan].csvExport, exportHref: `/dashboard/analytics/export?kind=page&range=${range}` })} />;
  }

  // the older way, until migration 0012 has been run
  const [{ clicks, views }, { data: linkRows }, { count: prevViews }, { count: prevClicks }] = await Promise.all([
    loadEvents(supabase, range),
    supabase.from("links").select("id,title,destination"),
    // the period before, only to say "up 18% on last week"
    supabase.from("page_views").select("ts", { count: "exact", head: true }).gte("ts", sinceIso(range * 2)).lt("ts", sinceIso(range)),
    supabase.from("clicks").select("ts", { count: "exact", head: true }).gte("ts", sinceIso(range * 2)).lt("ts", sinceIso(range)),
  ]);
  const links = (linkRows ?? []).map((l) => ({
    id: l.id as string, title: (l.title as string) || hostOf(l.destination as string), destination: l.destination as string,
    tile: brandKeyForUrl((l.destination as string) ?? ""),
  }));
  return <InsightsScreen show={show} d={buildInsights({ range, maxDays, views, clicks, prevViews: prevViews ?? 0, prevClicks: prevClicks ?? 0, links })} shareUrl={pageUrl(page.username)} />;
}
