import { LinksScreen } from "@/components/links/LinksScreen";
import { BRAND } from "@/lib/brand";
import { linkItem } from "@/lib/link-items";
import { getPlan, limitsFor } from "@/lib/plan-limits";
import { plansEnforced } from "@/lib/plan-switch-server";
import { viewerTimeZone } from "@/lib/stats-load";
import { pageThrough } from "@/lib/page-through";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";

export const metadata = { title: "Link shortener" };

type Row = LinkRow;
const LINKS_CEILING = 5000;

export default async function Links({ searchParams }: { searchParams: Promise<{ error?: string; new?: string }> }) {
  const { error, new: newSlug } = await searchParams;
  const { supabase, user } = await requirePage();
  const tz = await viewerTimeZone();
  const [plan, listed, { data: onPageRows }, overview] = await Promise.all([
    getPlan(supabase, user.id),
    // the plain list: no counting of click rows here (totals come from the overview below). Read a page at a time (the database stops at 1,000 per request), newest first, up to a ceiling.
    pageThrough<LinkRow>(() => supabase.from("links").select("*").order("created_at", { ascending: false }).order("id"), LINKS_CEILING),
    supabase.from("blocks").select("link_id").not("link_id", "is", null),
    supabase.rpc("links_overview", { p_tz: tz }),
  ]);
  const limits = limitsFor(plan, await plansEnforced());
  const all = listed.rows as Row[];
  const onPage = new Set((onPageRows ?? []).map((r) => r.link_id as string));
  // links made for cards on the page come first, then the ones made by hand
  const links = [...all.filter((l) => onPage.has(l.id)), ...all.filter((l) => !onPage.has(l.id))];

  // the database's overview (migration 0030): total and last-7-days per link, grouped there. null until it is installed
  const over = overview.error ? null : new Map(((overview.data ?? []) as { link_id: string; total: number | string; week: number[] }[]).map((r) => [r.link_id, r]));
  const byLink = new Map<string, string[]>();
  const totals = new Map<string, number>();
  if (!over) {
    const { data: t } = await supabase.from("links").select("id, clicks(count)");
    for (const r of (t ?? []) as unknown as { id: string; clicks: { count: number }[] }[]) totals.set(r.id, r.clicks?.[0]?.count ?? 0);
    // older way, bounded: only this person's links, the last week, at most 5000 rows, one pass
    const { data: week } = await supabase.from("clicks").select("link_id,ts").in("link_id", all.map((l) => l.id).slice(0, 300)).gte("ts", new Date(Date.now() - 8 * 86_400_000).toISOString()).limit(5000);
    for (const c of week ?? []) { const k = c.link_id as string; const arr = byLink.get(k); if (arr) arr.push(c.ts as string); else byLink.set(k, [c.ts as string]); }
  }
  const items = links.map((l) => {
    const o = over?.get(l.id);
    return o ? linkItem(l, onPage.has(l.id), o.week, { total: Number(o.total), tz }) : linkItem(l, onPage.has(l.id), byLink.get(l.id) ?? [], { tz, total: totals.get(l.id) });
  });
  const fresh = newSlug ? items.find((l) => l.slug.toLowerCase() === newSlug.toLowerCase()) ?? null : null;
  return (
    <LinksScreen
      links={items} fresh={fresh} cappedAt={listed.capped ? LINKS_CEILING : undefined}
      host={BRAND.host} protection={limits.linkProtection} error={error}
      reported={links.filter((l) => l.locked && l.disabled_reason === "reported").length}
    />
  );
}
