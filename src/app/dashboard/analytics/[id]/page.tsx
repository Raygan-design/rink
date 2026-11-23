import { notFound } from "next/navigation";
import { BRAND, brandKeyForUrl } from "@/components/BrandIcon";
import { LinkDataScreen } from "@/components/links/LinkDataScreen";
import { parseRange, sinceIso } from "@/lib/analytics";
import { shortUrl } from "@/lib/brand";
import { buildLinkData } from "@/lib/insights";
import { historyDaysFor } from "@/lib/plan-limits";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { hostOf, shortAgo } from "@/lib/utils";

export const metadata = { title: "Link shortener" };

export default async function LinkAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, user, page } = await requirePage();
  const maxDays = await historyDaysFor(supabase, user.id);
  const range = Math.min(parseRange(sp.range), maxDays);
  const [{ data }, { count: onPage }, { data: bios }, { clicks }, { count: before }] = await Promise.all([
    supabase.from("links").select("*").eq("id", id).maybeSingle(),
    supabase.from("blocks").select("id", { count: "exact", head: true }).eq("link_id", id),
    supabase.from("bio_links").select("tag,label").eq("page_id", page.id),
    loadEvents(supabase, range, id),
    // the period before, only to say "+12% vs last week"
    supabase.from("clicks").select("ts", { count: "exact", head: true }).eq("link_id", id).gte("ts", sinceIso(range * 2)).lt("ts", sinceIso(range)),
  ]);
  if (!data) notFound();
  const link = data as LinkRow;
  const places = new Map((bios ?? []).map((b) => [b.tag as string, { label: b.label as string }]));
  const s = buildLinkData({ clicks, range, prevClicks: range * 2 <= maxDays ? before ?? 0 : null, places, ago: shortAgo });
  const expired = !!(link.expires_at && new Date(link.expires_at).getTime() < Date.now());
  const made = new Date(link.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <LinkDataScreen error={sp.error} d={{
      id: link.id,
      title: link.title || hostOf(link.destination),
      tile: brandKeyForUrl(link.destination),
      short: shortUrl(link.slug),
      slug: link.slug,
      line: `Goes to ${link.destination.replace(/^https?:\/\/(www\.)?/, "")} · ${onPage ? "On your page · " : ""}Made ${made}`,
      status: expired ? "Expired" : link.active ? "Active" : "Paused",
      range, maxDays,
      ...s,
    }} />
  );
}
