import { brandKeyForUrl } from "@/components/BrandIcon";
import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { sinceIso } from "@/lib/analytics";
import { buildInsights } from "@/lib/insights";
import { filtersAllowedFor } from "@/lib/plan-limits";
import { planNow } from "@/lib/plan-switch-server";
import { loadEvents } from "@/lib/queries";
import { loadPageStatsFor, loadPlaces, viewerTimeZone } from "@/lib/stats-load";
import { buildControls, limitTable, parseFilters, hasFilters, parseSelection, planNeeded, todayIn, type Params } from "@/lib/range";
import { mapPageStats, withoutQr } from "@/lib/stats";
import { ruleLabel } from "@/lib/smart";
import { requirePage } from "@/lib/session";
import { hostOf } from "@/lib/utils";
import { pageUrl } from "@/lib/brand";

export const metadata = { title: "Link insights" };

export default async function Analytics({ searchParams }: { searchParams: Promise<Params & { show?: string; export?: string }> }) {
  const { supabase, user, page } = await requirePage();
  const { plan, on, limits } = await planNow(supabase, user.id);
  const table = limitTable(on); // the same limits the database uses (never the app switch alone)
  const maxDays = limits.historyDays;
  const sp = await searchParams;
  const show = sp.show === "taps" || sp.show === "people" || sp.show === "rate" ? sp.show : "views";
  const tz = await viewerTimeZone();
  const today = todayIn(tz);
  // the period asked for in the address; one the plan cannot open becomes the last 7 days, with a note saying why
  const { sel, blocked } = parseSelection(sp, plan, today, table);
  // Free has no filters: any in the address are dropped (the database refuses them too) and the Filter button shows locked
  const filtersLocked = !filtersAllowedFor(plan, on);
  // QR scan numbers are a Pro feature once paid plans are on: no QR filter, no QR counts from the server
  const qrOpen = !on || plan !== "free";
  const askedFilters = parseFilters(sp, qrOpen);
  const qrAsked = sp.src === "qr" && !qrOpen;
  const filters = filtersLocked ? {} : askedFilters;
  const cleanSp = filtersLocked ? { ...sp, src: undefined, country: undefined, device: undefined, city: undefined, browser: undefined, os: undefined } : qrAsked ? { ...sp, src: undefined } : sp;
  const controls = { ...buildControls("/dashboard/analytics", cleanSp, sel, plan, today, undefined, table), filtersLocked };
  const exportNote = sp.export === "plan" ? "Pro feature: downloading your insights. Upgrade to Pro to get the spreadsheet." : sp.export === "empty" ? "No rows for these filters, so there is nothing to download." : undefined;
  // Ideas for you is a Starter feature (PLAN-GATES a_ideas): Free sees it locked
  const ideasOpen = !on || plan !== "free";
  const filterNote = filtersLocked && hasFilters(askedFilters) ? "Insight filters come with Starter. Showing everything instead." : qrAsked ? "QR scan numbers come with Starter. Showing everything instead." : undefined;
  const notice = filterNote ?? (blocked ? `${blocked.label} comes with ${planNeeded(blocked, today, table)}. Showing the last 7 days instead.` : exportNote);
  const range = [7, 30, 90].includes(sel.days ?? 0) ? (sel.days as number) : 7;

  // the exact way: the database adds everything up for this period and these filters, in your time zone (migrations 0012 to 0014)
  const rawAll = await loadPageStatsFor(supabase, page.id, sel, filters, tz);
  const raw = rawAll && !qrOpen ? withoutQr(rawAll) : rawAll;
  if (raw) {
    const [{ data: linkRows }, places, { data: cardRows }, failures] = await Promise.all([
      supabase.from("links").select("id,title,destination"), loadPlaces(supabase, page.id),
      supabase.from("blocks").select("link_id").eq("page_id", page.id).not("link_id", "is", null),
      // counting problems in the last 24 hours (migration 0015; none if it has not been run)
      supabase.from("tracking_failures").select("id", { count: "exact", head: true }).gte("ts", new Date(Date.now() - 86_400_000).toISOString()),
    ]);
    const cards = new Map((linkRows ?? []).map((l) => [l.id as string, { title: (l.title as string) || hostOf(l.destination as string), tile: brandKeyForUrl((l.destination as string) ?? "") }]));
    const q = new URLSearchParams({ kind: "page" });
    for (const k of ["range", "from", "to", ...(filtersLocked ? [] : ["src", "country", "device", "city", "browser", "os"])] as ("range" | "from" | "to" | "src" | "country" | "device" | "city" | "browser" | "os")[]) if (sp[k]) q.set(k, sp[k]!);
    const cardList = [...new Set((cardRows ?? []).map((r) => r.link_id as string))].map((id) => ({ id, title: cards.get(id)?.title ?? "A card" }));
    const failed = failures.count ?? 0;
    return <InsightsScreen shareUrl={pageUrl(page.username)} show={show} controls={raw.options ? controls : undefined} notice={notice}
      warning={failed > 0 ? `Some visits or taps in the last 24 hours may not have been counted (${failed} counting ${failed === 1 ? "problem" : "problems"}). If it keeps happening, write to support.` : undefined}
      d={mapPageStats(raw, { places, cards, maxDays, sel, today, filters, canExport: limits.csvExport, exportHref: `/dashboard/analytics/export?${q}`,
        smartLabels: new Map((page.smart_rules ?? []).map((r) => [r.id, ruleLabel(r)])),
        ideas: { base: "/dashboard", hasSmartRules: (page.smart_rules ?? []).some((r) => r.enabled), cards: cardList, canSmart: limits.smartRules !== 0, hideIdeas: !ideasOpen } })} ideasLocked={!ideasOpen} qrLocked={!qrOpen} />;
  }

  // the older way, until migration 0012 has been run
  const [{ clicks, views, capped }, { data: linkRows }, { count: prevViews }, { count: prevClicks }] = await Promise.all([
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
  const cappedNote = capped ? `Showing the newest ${Math.max(clicks.length, views.length).toLocaleString("en-US")} visits and taps. Pick a shorter period to see everything.` : undefined;
  return <InsightsScreen show={show} notice={notice ?? cappedNote} d={buildInsights({ range, maxDays, views, clicks, prevViews: prevViews ?? 0, prevClicks: prevClicks ?? 0, links })} shareUrl={pageUrl(page.username)} />;
}
