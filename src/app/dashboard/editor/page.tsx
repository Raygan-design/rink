import { Suspense } from "react";
import { MeButton } from "@/components/dashboard/MeButton";
import { Notifications } from "@/components/dashboard/Notifications";
import { PageEditor } from "@/components/editor/PageEditor";
import { formChoices, withForms } from "@/lib/form-data";
import { requirePage } from "@/lib/session";
import { loadEvents } from "@/lib/queries";
import { pageThrough } from "@/lib/page-through";
import { CARD_NEEDS, cardNeeds, fontCapFor, getPlan, PLAN_LIMITS, plansOn } from "@/lib/plan-limits";
import { plansEnforced } from "@/lib/plan-switch-server";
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
    .select("*, link:links(slug,destination,title,clicks(count))")
    .eq("page_id", page.id)
    .order("position");

  // "38 clicks this week" on a card's short link (Figma B2)
  // read a page at a time (the database stops at 1,000 rows per request); the numbers show a "+" if the ceiling was reached
  const weekSince = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { rows: week, capped: weekCapped } = await pageThrough<{ link_id: string }>(() => supabase.from("clicks").select("link_id").gte("ts", weekSince).order("ts", { ascending: false }), 50_000);
  const perLink = new Map<string, number>();
  for (const r of week) perLink.set(r.link_id as string, (perLink.get(r.link_id as string) ?? 0) + 1);

  const forms = await formChoices(supabase);
  const blocks = await withForms(supabase, ((data ?? []) as unknown as (BlockRow & { link: { slug: string; destination: string; title: string; clicks?: { count: number }[] } | null })[]).map((b) => ({
    ...b,
    link: b.link ? { slug: b.link.slug, destination: b.link.destination, title: b.link.title } : null,
    clicks: b.link?.clicks?.[0]?.count ?? 0,
    week: b.link_id ? perLink.get(b.link_id) ?? 0 : 0,
  })) as BlockRow[]);

  // Smart tab: plan limit and a "most visitors come from…" idea.
  const [plan, { views }] = await Promise.all([getPlan(supabase, user.id), loadEvents(supabase, 30, undefined, 5000)]);
  const counts = new Map<string, number>();
  for (const v of views) if (v.referrer && !isOwnSource(v.referrer)) counts.set(v.referrer, (counts.get(v.referrer) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const suggestion = top && views.length >= 10 ? { source: top[0], pct: Math.round((top[1] / views.length) * 100) } : null;

  // the locked cards open the upgrade window, which pays on this screen: it needs what the pay windows need
  const billing = plansOn() && plan !== "pro" ? { ...(hasAdmin() ? await loadBilling(user.id) : { country: null, sub: null, methods: [], receipts: [] }), testMode: testPayments(), email: "" } : undefined;
  return (
    <PageEditor
      cardLocks={Object.fromEntries(Object.keys(CARD_NEEDS).flatMap((k) => { const n = cardNeeds(k, plan); return n ? [[k, n]] : []; }))}
      billing={billing}
      photoBgLocked={plansOn() && plan === "free"}
      fontCap={fontCapFor(plan, await plansEnforced())}
      barEnd={<><Suspense fallback={null}><Notifications /></Suspense><Suspense fallback={null}><MeButton /></Suspense></>}
      initialRules={page.smart_rules ?? []}
      suggestion={suggestion}
      ruleCap={PLAN_LIMITS[plan].smartRules}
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
