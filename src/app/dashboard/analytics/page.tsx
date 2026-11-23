import { brandKeyForUrl } from "@/components/BrandIcon";
import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { sinceIso } from "@/lib/analytics";
import { buildInsights } from "@/lib/insights";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { loadEvents } from "@/lib/queries";
import { loadPageStatsFor, loadPlaces, viewerTimeZone } from "@/lib/stats-load";
import { buildControls, parseFilters, parseSelection, planNeeded, todayIn, type Params } from "@/lib/range";
import { mapPageStats } from "@/lib/stats";
import { requirePage } from "@/lib/session";
import { hostOf } from "@/lib/utils";
import { pageUrl } from "@/lib/brand";

export const metadata = { title: "Insights" };

export default async function Analytics({ searchParams }: { searchParams: Promise<Params & { show?: string }> }) {
  const { supabase, user, page } = await requirePage();
  const plan = await getPlan(supabase, user.id);
  const maxDays = PLAN_LIMITS[plan].historyDays;
  const sp = await searchParams;
  const show = sp.show === "taps" || sp.show === "people" || sp.show === "rate" ? sp.show : "views";
  const tz = await viewerTimeZone();
  const today = todayIn(tz);
  // the period asked for in the address; one the plan cannot open becomes the last 7 days, with a note saying why
  const { sel, blocked } = parseSelection(sp, plan, today);
  const filters = parseFilters(sp);
  const controls = buildControls("/dashboard/analytics", sp, sel, plan, today);
  const notice = blocked ? `${blocked.label} is on the ${planNeeded(blocked, today)} plan and above. Showing the last 7 days.` : undefined;
  const range = [7, 30, 90].includes(sel.days ?? 0) ? (sel.days as number) : 7;

  // the exact way: the database adds everything up for this period and these filters, in your time zone (migrations 0012 to 0014)
  const raw = await loadPageStatsFor(supabase, page.id, sel, filters, tz);
  if (raw) {
    const [{ data: linkRows }, places] = await Promise.all([supabase.from("links").select("id,title,destination"), loadPlaces(supabase, page.id)]);
    const cards = new Map((linkRows ?? []).map((l) => [l.id as string, { title: (l.title as string) || hostOf(l.destination as string), tile: brandKeyForUrl((l.destination as string) ?? "") }]));
    const q = new URLSearchParams({ kind: "page" });
    for (const k of ["range", "from", "to", "src", "country", "device"] as const) if (sp[k]) q.set(k, sp[k]!);
    return <InsightsScreen shareUrl={pageUrl(page.username)} show={show} controls={raw.options ? controls : undefined} notice={notice}
      d={mapPageStats(raw, { places, cards, maxDays, sel, today, filters, canExport: PLAN_LIMITS[plan].csvExport, exportHref: `/dashboard/analytics/export?${q}` })} />;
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
  return <InsightsScreen show={show} notice={notice} d={buildInsights({ range, maxDays, views, clicks, prevViews: prevViews ?? 0, prevClicks: prevClicks ?? 0, links })} shareUrl={pageUrl(page.username)} />;
}
