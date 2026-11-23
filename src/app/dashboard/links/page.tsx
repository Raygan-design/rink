import { LinksScreen } from "@/components/links/LinksScreen";
import { BRAND } from "@/lib/brand";
import { linkItem } from "@/lib/link-items";
import { clicksThisMonth, fmtLimit, getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";

export const metadata = { title: "Link shortener" };

type Row = LinkRow & { clicks: { count: number }[] };

export default async function Links({ searchParams }: { searchParams: Promise<{ error?: string; new?: string }> }) {
  const { error, new: newSlug } = await searchParams;
  const { supabase, user } = await requirePage();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [plan, used, { data }, { data: onPageRows }, { data: week }] = await Promise.all([
    getPlan(supabase, user.id),
    clicksThisMonth(supabase, user.id),
    supabase.from("links").select("*, clicks(count)").order("created_at", { ascending: false }),
    supabase.from("blocks").select("link_id").not("link_id", "is", null),
    supabase.from("clicks").select("link_id,ts").gte("ts", weekAgo).limit(20000),
  ]);
  const limits = PLAN_LIMITS[plan];
  const all = (data ?? []) as unknown as Row[];
  const onPage = new Set((onPageRows ?? []).map((r) => r.link_id as string));
  // links made for cards on the page come first, then the ones made by hand
  const links = [...all.filter((l) => onPage.has(l.id)), ...all.filter((l) => !onPage.has(l.id))];
  const byLink = new Map<string, string[]>();
  for (const c of week ?? []) { const k = c.link_id as string; byLink.set(k, [...(byLink.get(k) ?? []), c.ts as string]); }
  const capped = limits.clicks !== null && used >= limits.clicks
    ? { plan, title: `${fmtLimit(used)} of ${fmtLimit(limits.clicks)} tracked clicks used this month`, used, of: limits.clicks }
    : null;

  const items = links.map((l) => linkItem(l, onPage.has(l.id), byLink.get(l.id) ?? []));
  const fresh = newSlug ? items.find((l) => l.slug.toLowerCase() === newSlug.toLowerCase()) ?? null : null;
  return (
    <LinksScreen
      links={items} fresh={fresh}
      host={BRAND.host} protection={limits.linkProtection} error={error} capped={capped}
      reported={links.filter((l) => l.locked && l.disabled_reason === "reported").length}
    />
  );
}
