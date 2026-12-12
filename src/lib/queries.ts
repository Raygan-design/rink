import type { SupabaseClient } from "@supabase/supabase-js";
import { sinceIso } from "@/lib/analytics";
import { pageThrough } from "@/lib/page-through";
import type { EventRow } from "@/lib/types";

export type ClickRow = EventRow & { link: { id: string; slug: string; title: string; destination?: string } | null };

const EVENT_COLS = "ts,country,city,device,browser,os,referrer,bio_tag,visitor_hash";

/** How many rows of each kind are read at most (read a page at a time; the database stops at 1,000 per request). */
export const EVENT_CEILING = 20_000;

/** Page views and link clicks for the logged-in user (row level security scopes them). */
export async function loadEvents(supabase: SupabaseClient, days: number, linkId?: string, ceiling = EVENT_CEILING) {
  const since = sinceIso(days);
  const clicks = pageThrough<unknown>(() => {
    let q = supabase.from("clicks").select(`${EVENT_COLS},link:links(id,slug,title,destination)`)
      .gte("ts", since).order("ts", { ascending: false });
    if (linkId) q = q.eq("link_id", linkId);
    return q as never;
  }, ceiling);
  const views = linkId ? Promise.resolve({ rows: [] as unknown[], capped: false, error: null as string | null })
    : pageThrough<unknown>(() => supabase.from("page_views").select(EVENT_COLS).gte("ts", since).order("ts", { ascending: false }) as never, ceiling);
  const [c, v] = await Promise.all([clicks, views]);
  return {
    clicks: c.rows as unknown as ClickRow[],
    views: v.rows as unknown as EventRow[],
    /** true when either load failed: the empty lists then mean "unknown", not "nothing happened" */
    failed: Boolean(c.error || v.error),
    /** true when there were more rows than were read: the numbers are for the newest ones only */
    capped: c.capped || v.capped,
    shown: Math.max(c.rows.length, v.rows.length),
  };
}

/** Only the newest few taps (for the live feed on Home), so Home does not pull thousands of rows when the totals come from the database. */
export async function loadLatestClicks(supabase: SupabaseClient, limit: number, days: number) {
  const { data, error } = await supabase.from("clicks").select(`${EVENT_COLS},link:links(id,slug,title,destination)`)
    .gte("ts", sinceIso(days)).order("ts", { ascending: false }).limit(limit);
  return { clicks: (data ?? []) as unknown as ClickRow[], failed: Boolean(error) };
}
