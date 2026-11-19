import type { SupabaseClient } from "@supabase/supabase-js";
import { shortUrl } from "@/lib/brand";
import { VIEW_MILESTONES, type PageFacts } from "@/lib/notifications";
import { clicksThisMonth, getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/**
 * Looks up the page facts the notifications panel talks about: a views
 * milestone, how close they are to the free click limit, and links paused
 * after reports. Each lookup is on its own, so one failing never hides the rest.
 */
export async function pageFacts(supabase: SupabaseClient, userId: string, pageId: string | null): Promise<PageFacts> {
  const facts: PageFacts = {};
  await Promise.all([
    (async () => {
      if (!pageId) return;
      const { count } = await supabase.from("page_views").select("id", { count: "exact", head: true }).eq("page_id", pageId);
      const passed = [...VIEW_MILESTONES].reverse().find((m) => (count ?? 0) >= m);
      if (!passed) return;
      const { data } = await supabase.from("page_views").select("ts").eq("page_id", pageId).order("ts", { ascending: true }).range(passed - 1, passed - 1);
      if (data?.[0]?.ts) facts.milestone = { views: passed, at: data[0].ts as string };
    })().catch(() => {}),
    (async () => {
      const [plan, used] = await Promise.all([getPlan(supabase, userId), clicksThisMonth(supabase, userId)]);
      const now = new Date();
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
      facts.clicks = {
        used, cap: PLAN_LIMITS[plan].clicks, monthStart: start.toISOString(),
        resets: next.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
      };
    })().catch(() => {}),
    (async () => {
      const { data: links } = await supabase.from("links").select("id,slug").eq("owner", userId).eq("locked", true).eq("disabled_reason", "reported");
      if (!links?.length) return;
      // reports are server-only, so their time comes from the service role
      const when = new Map<string, string>();
      if (hasAdmin()) {
        const { data: reps } = await createAdmin().from("reports").select("link_id,created_at").in("link_id", links.map((l) => l.id)).order("created_at", { ascending: false });
        for (const r of reps ?? []) if (r.link_id && !when.has(r.link_id as string)) when.set(r.link_id as string, r.created_at as string);
      }
      facts.reported = links.map((l) => ({ slug: l.slug as string, short: shortUrl(l.slug as string).replace(/^https?:\/\//, ""), at: when.get(l.id as string) ?? new Date(0).toISOString() }));
    })().catch(() => {}),
  ]);
  return facts;
}
