import type { SupabaseClient } from "@supabase/supabase-js";
import { shortUrl } from "@/lib/brand";
import { type PageFacts } from "@/lib/notifications";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/**
 * Looks up the page facts the notifications panel talks about: short links paused
 * after reports. Each lookup is on its own, so one failing never hides the rest.
 */
export async function pageFacts(supabase: SupabaseClient, userId: string): Promise<PageFacts> {
  const facts: PageFacts = {};
  await Promise.all([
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
