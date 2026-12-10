import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import type { Filters, Selection } from "@/lib/range";
import { tzFromCookie, withDefaultPlaces, type Places, type RawLinkStats, type RawPageStats } from "@/lib/stats";

/** Server-side loading for the analytics screens. Each call runs as the signed-in person, so only their own data comes back. */

/** The viewer's time zone, from the cookie the dashboard sets. */
export async function viewerTimeZone() {
  const saved = (await cookies()).get("rink_tz")?.value;
  if (saved) return tzFromCookie(saved);
  // the first visit, before the browser has told us: the host knows roughly where the request came from
  return tzFromCookie((await headers()).get("x-vercel-ip-timezone"));
}

/** null when the reporting functions are not installed yet (migration 0012 not run), so the screens fall back to the older counting. */
export async function loadLinkStats(supabase: SupabaseClient, linkId: string, days: number, tz: string): Promise<RawLinkStats | null> {
  const { data, error } = await supabase.rpc("link_stats", { p_link: linkId, p_days: days, p_tz: tz });
  if (error) reportStatsError("link_stats_range", error);
  if (error || !data) return null;
  return data as RawLinkStats;
}

export async function loadPageStats(supabase: SupabaseClient, pageId: string, days: number, tz: string): Promise<RawPageStats | null> {
  const { data, error } = await supabase.rpc("page_stats", { p_page: pageId, p_days: days, p_tz: tz });
  if (error) reportStatsError("page_stats_range", error);
  if (error || !data) return null;
  return data as RawPageStats;
}

/** Your tagged places, by tag: "ig" → Instagram bio on the Instagram platform. */
export async function loadPlaces(supabase: SupabaseClient, pageId: string): Promise<Places> {
  const { data } = await supabase.from("bio_links").select("tag,label,platform").eq("page_id", pageId);
  return withDefaultPlaces(new Map((data ?? []).map((b) => [b.tag as string, { label: b.label as string, platform: b.platform as string }])));
}

/**
 * The same, for any period and filters (migration 0014). null until that migration has been run; callers then fall back
 * to the 7/30/90-day functions above. The period must already have been checked against the plan (see range.ts).
 */
/** A stats query that fails (not just "that function is not installed yet") is written to the server log and Sentry, so partial numbers never appear without anyone knowing. */
function reportStatsError(fn: string, error: { code?: string; message: string }) {
  if (error.code === "PGRST202" || error.code === "42883") return; // the function is not installed yet: the old way is expected
  console.error(`[stats] ${fn} failed:`, error.message);
  Sentry.captureMessage(`stats query failed: ${fn}: ${error.message}`, "error");
}

export async function loadLinkStatsRange(supabase: SupabaseClient, linkId: string, sel: Selection, filters: Filters, tz: string): Promise<RawLinkStats | null> {
  const { data, error } = await supabase.rpc("link_stats_range", { p_link: linkId, p_from: sel.from, p_to: sel.to, p_tz: tz, p_filters: filters });
  if (error) reportStatsError("link_stats_range", error);
  if (error || !data) return null;
  return data as RawLinkStats;
}

export async function loadPageStatsRange(supabase: SupabaseClient, pageId: string, sel: Selection, filters: Filters, tz: string): Promise<RawPageStats | null> {
  const { data, error } = await supabase.rpc("page_stats_range", { p_page: pageId, p_from: sel.from, p_to: sel.to, p_tz: tz, p_filters: filters });
  if (error) reportStatsError("page_stats_range", error);
  if (error || !data) return null;
  return data as RawPageStats;
}

/**
 * One call for a screen: the range function (any period, filters) if migration 0014 has been run; otherwise the
 * 7/30/90-day function (no filters); otherwise null and the screen counts from recent rows.
 */
export async function loadPageStatsFor(supabase: SupabaseClient, pageId: string, sel: Selection, filters: Filters, tz: string): Promise<RawPageStats | null> {
  const r = await loadPageStatsRange(supabase, pageId, sel, filters, tz);
  if (r) return r;
  if (Object.keys(filters).length === 0 && (sel.days === 7 || sel.days === 30 || sel.days === 90) && ["7", "30", "90"].includes(sel.key)) return loadPageStats(supabase, pageId, sel.days, tz);
  return null;
}
export async function loadLinkStatsFor(supabase: SupabaseClient, linkId: string, sel: Selection, filters: Filters, tz: string): Promise<RawLinkStats | null> {
  const r = await loadLinkStatsRange(supabase, linkId, sel, filters, tz);
  if (r) return r;
  if (Object.keys(filters).length === 0 && (sel.days === 7 || sel.days === 30 || sel.days === 90) && ["7", "30", "90"].includes(sel.key)) return loadLinkStats(supabase, linkId, sel.days, tz);
  return null;
}
