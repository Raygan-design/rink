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
  };
}
