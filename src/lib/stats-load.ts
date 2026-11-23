import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { tzFromCookie, withDefaultPlaces, type Places, type RawLinkStats, type RawPageStats } from "@/lib/stats";

/** Server-side loading for the analytics screens. Each call runs as the signed-in person, so only their own data comes back. */

/** The viewer's time zone, from the cookie the dashboard sets. */
export async function viewerTimeZone() {
  return tzFromCookie((await cookies()).get("rink_tz")?.value);
}

/** null when the reporting functions are not installed yet (migration 0012 not run), so the screens fall back to the older counting. */
export async function loadLinkStats(supabase: SupabaseClient, linkId: string, days: number, tz: string): Promise<RawLinkStats | null> {
  const { data, error } = await supabase.rpc("link_stats", { p_link: linkId, p_days: days, p_tz: tz });
  if (error || !data) return null;
  return data as RawLinkStats;
}

export async function loadPageStats(supabase: SupabaseClient, pageId: string, days: number, tz: string): Promise<RawPageStats | null> {
  const { data, error } = await supabase.rpc("page_stats", { p_page: pageId, p_days: days, p_tz: tz });
  if (error || !data) return null;
  return data as RawPageStats;
}

/** Your tagged places, by tag: "ig" → Instagram bio on the Instagram platform. */
export async function loadPlaces(supabase: SupabaseClient, pageId: string): Promise<Places> {
  const { data } = await supabase.from("bio_links").select("tag,label,platform").eq("page_id", pageId);
  return withDefaultPlaces(new Map((data ?? []).map((b) => [b.tag as string, { label: b.label as string, platform: b.platform as string }])));
}
