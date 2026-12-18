import { Suspense } from "react";
import { MeButton } from "@/components/dashboard/MeButton";
import { Notifications } from "@/components/dashboard/Notifications";
import { PageEditor } from "@/components/editor/PageEditor";
import { formChoices, withForms } from "@/lib/form-data";
import { requirePage } from "@/lib/session";
import { loadEvents } from "@/lib/queries";
import { pageThrough } from "@/lib/page-through";
import { CARD_NEEDS, cardNeedsFor } from "@/lib/plan-limits";
import { accessFor } from "@/lib/font-access";
import { planNow } from "@/lib/plan-switch-server";
import { loadBilling, testPayments } from "@/lib/billing-server";
import { hasAdmin } from "@/lib/supabase/admin";
import { isOwnSource } from "@/lib/track";
import type { BlockRow } from "@/lib/types";

export const metadata = { title: "Page" };

export default async function PageEditorRoute({ searchParams }: { searchParams: Promise<{ welcome?: string; mode?: string; add?: string; addform?: string }> }) {
  const { welcome, mode, add, addform } = await searchParams;
  const { supabase, page, user } = await requirePage();
  const { data } = await supabase
    .from("blocks")
    .select("*, link:links(slug,destination,title)")
    .eq("page_id", page.id)
    .order("position");

  // plan, and whether limits are in force (the database flag decides: see plan-switch-server.ts)
  const { plan, on, limits } = await planNow(supabase, user.id);

  // "38 clicks this week" and the all-time count on a card's short link (Figma B2). The totals come from the database overview
  // (links_overview, migration 0030: running counters, because the click rows only go back as far as the plan's history).
  const { data: overview, error: overviewError } = await supabase.rpc("links_overview", { p_tz: "UTC" });
  const perLink = new Map<string, number>();
  const totalOf = new Map<string, number>();
  let weekCapped = false;
  if (!overviewError && Array.isArray(overview)) {
    for (const r of overview as { link_id: string; total: number | string; week: number[] }[]) {
      totalOf.set(r.link_id, Number(r.total));
      perLink.set(r.link_id, (r.week ?? []).reduce((a, n) => a + Number(n), 0));
    }
  } else {
    // older way: read a page at a time (the database stops at 1,000 rows per request); the numbers show a "+" if the ceiling was reached
    const weekSince = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const old = await pageThrough<{ link_id: string }>(() => supabase.from("clicks").select("link_id").gte("ts", weekSince).order("ts", { ascending: false }), 50_000);
    weekCapped = old.capped;
    for (const r of old.rows) perLink.set(r.link_id as string, (perLink.get(r.link_id as string) ?? 0) + 1);
    const { data: t } = await supabase.from("links").select("id, clicks(count)");
    for (const r of (t ?? []) as unknown as { id: string; clicks: { count: number }[] }[]) totalOf.set(r.id, r.clicks?.[0]?.count ?? 0);
  }

  const forms = await formChoices(supabase);
  const blocks = await withForms(supabase, ((data ?? []) as unknown as (BlockRow & { link: { slug: string; destination: string; title: string } | null })[]).map((b) => ({
    ...b,
    link: b.link ? { slug: b.link.slug, destination: b.link.destination, title: b.link.title } : null,
    clicks: b.link_id ? totalOf.get(b.link_id) ?? 0 : 0,
    week: b.link_id ? perLink.get(b.link_id) ?? 0 : 0,
  })) as BlockRow[]);

  // Smart tab: a "most visitors come from…" idea. Free and Starter only read as far back as their plan's history.
  const { views } = await loadEvents(supabase, Math.min(30, limits.historyDays), undefined, 5000);
  const counts = new Map<string, number>();
  for (const v of views) if (v.referrer && !isOwnSource(v.referrer)) counts.set(v.referrer, (counts.get(v.referrer) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const suggestion = top && views.length >= 10 ? { source: top[0], pct: Math.round((top[1] / views.length) * 100) } : null;

  // the locked cards open the upgrade window, which pays on this screen: it needs what the pay windows need
  const billing = on && plan !== "pro" ? { ...(hasAdmin() ? await loadBilling(user.id) : { country: null, sub: null, methods: [], receipts: [] }), testMode: testPayments(), email: "" } : undefined;
  return (
    <PageEditor
      cardLocks={Object.fromEntries(Object.keys(CARD_NEEDS).flatMap((k) => { const n = cardNeedsFor(k, plan, on); return n ? [[k, n]] : []; }))}
      billing={billing}
      photoBgLocked={on && plan === "free"}
      fontAccess={accessFor(plan, on)}
      barEnd={<><Suspense fallback={null}><Notifications /></Suspense><Suspense fallback={null}><MeButton /></Suspense></>}
      initialRules={page.smart_rules ?? []}
      suggestion={suggestion}
      ruleCap={limits.smartRules}
      welcome={Boolean(welcome)}
      weekCapped={weekCapped}
      initialAdd={add && add.length < 2000 ? add : undefined}
      forms={forms}
      initialAddForm={addform && forms.some((f) => f.id === addform) ? addform : undefined}
      initialMode={mode === "design" || mode === "smart" ? mode : "content"}
      initialBlocks={blocks}
      initialPage={{
        username: page.username, display_name: page.display_name, bio: page.bio,
        avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [],
      }}
    />
  );
}
