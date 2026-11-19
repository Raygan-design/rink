import { notFound } from "next/navigation";
import { BRAND, brandKeyForUrl } from "@/components/BrandIcon";
import { CardInsightsScreen } from "@/components/insights/CardInsightsScreen";
import { parseRange } from "@/lib/analytics";
import { shortUrl } from "@/lib/brand";
import { buildCardInsights, deviceWord } from "@/lib/insights";
import { historyDaysFor } from "@/lib/plan-limits";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { countryName, hostOf, shortAgo } from "@/lib/utils";

export const metadata = { title: "Card insights" };

export default async function LinkAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, user, page } = await requirePage();
  const maxDays = await historyDaysFor(supabase, user.id);
  const range = Math.min(parseRange(sp.range), maxDays);
  const [{ data }, { count: onPage }, { data: bios }, { clicks }] = await Promise.all([
    supabase.from("links").select("*").eq("id", id).maybeSingle(),
    supabase.from("blocks").select("id", { count: "exact", head: true }).eq("link_id", id),
    supabase.from("bio_links").select("tag,label,platform").eq("page_id", page.id),
    loadEvents(supabase, range, id),
  ]);
  if (!data) notFound();
  const link = data as LinkRow;
  const places = new Map((bios ?? []).map((b) => [b.tag as string, { label: b.label as string, tile: BRAND[b.platform as string] ? (b.platform as string) : null }]));
  const s = buildCardInsights({ clicks, range, places });
  const expired = !!(link.expires_at && new Date(link.expires_at).getTime() < Date.now());
  const made = new Date(link.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <CardInsightsScreen slug={link.slug} error={sp.error} d={{
      id: link.id,
      title: link.title || hostOf(link.destination),
      tile: brandKeyForUrl(link.destination),
      short: shortUrl(link.slug),
      line: `Goes to ${link.destination.replace(/^https?:\/\/(www\.)?/, "")} · ${onPage ? "On your page" : "Your own link"} · made ${made}`,
      status: expired ? "Expired" : link.active ? "Active" : "Paused",
      range,
      taps: s.taps, people: s.people, bestDay: s.bestDay, topPlace: s.topPlace, days: s.days, places: s.places,
      latest: clicks.slice(0, 5).map((r, i) => ({
        id: `${r.ts}-${i}`,
        when: shortAgo(r.ts),
        where: [r.city, countryName(r.country)].filter((x) => x && x !== "Unknown").join(", ") || "Unknown place",
        from: s.from(r),
        device: deviceWord(r.device),
      })),
    }} />
  );
}
