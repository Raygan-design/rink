import type { SupabaseClient } from "@supabase/supabase-js";
import { sinceIso } from "@/lib/analytics";
import type { EventRow } from "@/lib/types";

export type ClickRow = EventRow & { link: { id: string; slug: string; title: string; destination?: string } | null };

const EVENT_COLS = "ts,country,city,device,browser,os,referrer,bio_tag,visitor_hash";

/** Page views and link clicks for the logged-in user (row level security scopes them). */
export async function loadEvents(supabase: SupabaseClient, days: number, linkId?: string) {
  const since = sinceIso(days);
  let clicks = supabase.from("clicks").select(`${EVENT_COLS},link:links(id,slug,title,destination)`)
    .gte("ts", since).order("ts", { ascending: false }).limit(5000);
  if (linkId) clicks = clicks.eq("link_id", linkId);
  const views = supabase.from("page_views").select(EVENT_COLS)
    .gte("ts", since).order("ts", { ascending: false }).limit(5000);
  const [c, v] = await Promise.all([clicks, linkId ? Promise.resolve({ data: [] }) : views]);
  return {
    clicks: (c.data ?? []) as unknown as ClickRow[],
    views: (v.data ?? []) as unknown as EventRow[],
    /** true when either load failed: the empty lists then mean "unknown", not "nothing happened" */
    failed: Boolean(c.error || (v as { error?: unknown }).error),
  };
}

/** Only the newest few taps (for the live feed on Home), so Home does not pull thousands of rows when the totals come from the database. */
export async function loadLatestClicks(supabase: SupabaseClient, limit: number, days: number) {
  const { data, error } = await supabase.from("clicks").select(`${EVENT_COLS},link:links(id,slug,title,destination)`)
    .gte("ts", sinceIso(days)).order("ts", { ascending: false }).limit(limit);
  return { clicks: (data ?? []) as unknown as ClickRow[], failed: Boolean(error) };
}
