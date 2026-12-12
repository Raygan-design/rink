import { notFound } from "next/navigation";
import { BRAND, brandKeyForUrl } from "@/components/BrandIcon";
import { LinkDataScreen } from "@/components/links/LinkDataScreen";
import { sinceIso } from "@/lib/analytics";
import { shortUrl } from "@/lib/brand";
import { buildLinkData } from "@/lib/insights";
import { loadLinkStatsFor, loadPlaces, viewerTimeZone } from "@/lib/stats-load";
import { buildControls, parseFilters, parseSelection, planNeeded, todayIn, type Params } from "@/lib/range";
import { mapLinkStats } from "@/lib/stats";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { hostOf, shortAgo } from "@/lib/utils";

export const metadata = { title: "Link shortener" };

export default async function LinkAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Params & { error?: string; export?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, user, page } = await requirePage();
  const plan = await getPlan(supabase, user.id);
  const maxDays = PLAN_LIMITS[plan].historyDays;
  const tz = await viewerTimeZone();
  const today = todayIn(tz);
  // the period asked for in the address; one the plan cannot open becomes the last 7 days, with a note saying why
  const { sel, blocked } = parseSelection(sp, plan, today);
  const filters = parseFilters(sp);
  const controls = buildControls(`/dashboard/analytics/${id}`, sp, sel, plan, today);
  const exportNote = sp.export === "plan" ? "Downloads are on the Starter plan and above." : sp.export === "empty" ? "No rows for these filters, so there is nothing to download." : undefined;
  const notice = blocked ? `${blocked.label} is on the ${planNeeded(blocked, today)} plan and above. Showing the last 7 days.` : exportNote;
  const range = [7, 30, 90].includes(sel.days ?? 0) ? (sel.days as number) : 7;
  // the exact way (migrations 0012 to 0014); null until they have been run
  const raw = await loadLinkStatsFor(supabase, id, sel, filters, tz);
  const [{ data }, { count: onPage }, places, events, prev] = await Promise.all([
    supabase.from("links").select("*").eq("id", id).maybeSingle(),
    supabase.from("blocks").select("id", { count: "exact", head: true }).eq("link_id", id),
    loadPlaces(supabase, page.id),
    raw ? Promise.resolve({ clicks: [] as Awaited<ReturnType<typeof loadEvents>>["clicks"], capped: false }) : loadEvents(supabase, range, id),
    // the period before, only to say "+12% vs last week" (older way)
    raw ? Promise.resolve({ count: 0 }) : supabase.from("clicks").select("ts", { count: "exact", head: true }).eq("link_id", id).gte("ts", sinceIso(range * 2)).lt("ts", sinceIso(range)),
  ]);
  if (!data) notFound();
  const link = data as LinkRow;
  const stats = raw
    ? mapLinkStats(raw, { places, ago: shortAgo, canExport: PLAN_LIMITS[plan].csvExport, exportHref: `/dashboard/analytics/export?${new URLSearchParams({ kind: "link", id, ...Object.fromEntries((["range", "from", "to", "src", "country", "device", "city", "browser", "os"] as const).filter((k) => sp[k]).map((k) => [k, sp[k]!])) })}`, sel, today, filters })
    : buildLinkData({ clicks: events.clicks, range, prevClicks: range * 2 <= maxDays ? prev.count ?? 0 : null, places: new Map([...places].map(([k, v]) => [k, { label: v.label }])), ago: shortAgo });
  const expired = !!(link.expires_at && new Date(link.expires_at).getTime() < Date.now());
  const made = new Date(link.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz });

  return (
    <LinkDataScreen error={sp.error} notice={notice ?? (events.capped ? `Showing the newest ${events.clicks.length.toLocaleString("en-US")} taps. Pick a shorter period to see everything.` : undefined)} controls={raw?.options ? controls : undefined} d={{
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
