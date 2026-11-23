import { brandKeyForUrl } from "@/components/BrandIcon";
import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { parseRange, sinceIso } from "@/lib/analytics";
import { buildInsights } from "@/lib/insights";
import { historyDaysFor } from "@/lib/plan-limits";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import { hostOf } from "@/lib/utils";
import { pageUrl } from "@/lib/brand";

export const metadata = { title: "Insights" };

export default async function Analytics({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { supabase, user, page } = await requirePage();
  const maxDays = await historyDaysFor(supabase, user.id);
  const range = Math.min(parseRange((await searchParams).range), maxDays);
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
  return <InsightsScreen d={buildInsights({ range, maxDays, views, clicks, prevViews: prevViews ?? 0, prevClicks: prevClicks ?? 0, links })} shareUrl={pageUrl(page.username)} />;
}
