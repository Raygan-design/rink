import { HomeScreen } from "@/components/dashboard/HomeScreen";
import { WelcomeModal, type WelcomeStep } from "@/components/onboarding/WelcomeSteps";
import { pageUrl } from "@/lib/brand";
import { homeData, homeMoney } from "@/lib/home-data";
import { loadHomeInvoicing } from "@/lib/invoice-data";
import { mainCurrency, summarize } from "@/lib/invoice-summary";
import { planNow } from "@/lib/plan-switch-server";
import { pausedCount } from "@/lib/smart";
import { themeName } from "@/lib/presets";
import { loadEvents, loadLatestClicks } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import { hostOf } from "@/lib/utils";
import { loadPageStatsFor, viewerTimeZone } from "@/lib/stats-load";
import { withDefaultPlaces } from "@/lib/stats";
import { resolve, todayIn } from "@/lib/range";
import { DEFAULT_THEME, type BlockRow } from "@/lib/types";
import { unreadAnswers, withForms } from "@/lib/form-data";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string; skipped?: string }> }) {
  const { welcome, skipped } = await searchParams;
  const { supabase, page, user } = await requirePage();
  const tz = await viewerTimeZone();
  const weekSel = resolve("7", todayIn(tz))!;
  const [{ data: blockData }, { data: bioData, error: bioError }, { limits }, life, linkCount, formCount, invoicing, unreadForms, week, latest] = await Promise.all([
    supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position"),
    supabase.from("bio_links").select("platform,label,tag").eq("page_id", page.id),
    planNow(supabase, user.id),
    // all-time totals from the running counters (migration 0063): the click rows only go back as far as the plan's history
    supabase.rpc("my_lifetime_totals"),
    supabase.from("links").select("id", { count: "exact", head: true }).limit(1),
    supabase.from("forms").select("id", { count: "exact", head: true }).limit(1),
    loadHomeInvoicing(supabase),
    unreadAnswers(supabase),
    // the week and the latest taps do not depend on the plan, so they start with everything else
    loadPageStatsFor(supabase, page.id, weekSel, {}, tz),
    loadLatestClicks(supabase, 5, 7),
  ]);
  // until migration 0063 is run, count the rows the old way
  const lifetime = life.error || !life.data ? null : (life.data as { clicks?: number | string; views?: number | string });
  const [ever, viewsEver] = lifetime
    ? [{ count: Number(lifetime.clicks ?? 0), error: null }, { count: Number(lifetime.views ?? 0), error: null }]
    : await Promise.all([
      supabase.from("clicks").select("id", { count: "exact", head: true }).limit(1),
      supabase.from("page_views").select("id", { count: "exact", head: true }).limit(1),
    ]);
  const everClicked = ever.count;
  // the chart shows 7 days, or 30 if the plan keeps that much history (the 14 and 30 day tabs are locked otherwise)
  const today = todayIn(tz);
  const chartSel = resolve(limits.historyDays >= 30 ? "30" : "7", today)!;
  const bios = (bioData ?? []) as { platform: string; label: string; tag: string }[];
  // on the Free plan the week and the chart are the same period: ask the database once
  const monthRaw = chartSel.key === weekSel.key ? null : await loadPageStatsFor(supabase, page.id, chartSel, {}, tz);
  const month = chartSel.key === weekSel.key ? week : monthRaw;
  const places = withDefaultPlaces(new Map(bios.map((b) => [b.tag, { label: b.label, platform: b.platform }])));
  // only when the database totals are missing does Home count from the recent rows (the old way)
  const haveStats = Boolean(week && month);
  const fallback = haveStats ? null : await loadEvents(supabase, 30);
  const allClicks = fallback ? fallback.clicks : latest.clicks;
  const allViews = fallback ? fallback.views : [];
  const eventsFailed = fallback ? fallback.failed : latest.failed;
  const summary = invoicing.notice || invoicing.failed ? null : summarize(invoicing.invoices, mainCurrency(invoicing.thin, page.billing), today);
  const m = homeMoney(summary, { failed: invoicing.failed, any: invoicing.paidEver });
  const blocks = await withForms(supabase, (blockData ?? []) as unknown as BlockRow[]);
  const url = pageUrl(page.username);
  const name = page.display_name || page.username;
  const first = name.split(/\s+/)[0];
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date()));
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  // a brand-new account: no cards, short links, forms, invoices or views, ever. Home shows the first-time version (Figma D1 · Home · First time).
  // If any of those could not be checked, it is not treated as new (a failed load must never look like a new account).
  // A missing Forms table (migration not run yet) just means no forms.
  const unknown = Boolean(ever.error || viewsEver.error || linkCount.error || invoicing.failed || eventsFailed || bioError);
  const noActivity = !unknown && blocks.length === 0 && (linkCount.count ?? 0) === 0 && (formCount.count ?? 0) === 0 && !invoicing.any
    && (viewsEver.count ?? 0) === 0 && !((everClicked ?? 0) > 0);
  const d = homeData({
    allViews, allClicks, blocks, bios, url,
    everClicked: (everClicked ?? 0) > 0, avatar: Boolean(page.avatar_url),
    themed: page.theme.bg !== DEFAULT_THEME.bg || page.theme.font !== DEFAULT_THEME.font,
    smartRules: (page.smart_rules ?? []).length, themeLabel: themeName(page.theme),
    historyDays: limits.historyDays,
    eventsFailed,
    stats: week && month ? { week, month, places, cards: new Map((blockData ?? []).filter((b) => b.link_id).map((b) => [b.link_id as string, { title: ((b.link as { title?: string; destination?: string } | null)?.title) || hostOf(((b.link as { destination?: string } | null)?.destination) ?? "") || "A card" }])) } : undefined,
  });
  // right after sign-up: "You are live" opens over Home (Figma E4), every step optional
  const steps: WelcomeStep[] = [
    { k: "instagram", title: "Add it to your Instagram bio", body: "Copies your Instagram link", copy: pageUrl(page.username, "ig"), where: "In Instagram: Edit profile → Links." },
    { k: "tiktok", title: "Add it to your TikTok bio", body: "Copies your TikTok link", copy: pageUrl(page.username, "tt"), where: "In TikTok: Edit profile → Website." },
    { k: "whatsapp", title: "Post it on your WhatsApp status", body: "Opens WhatsApp with a message", href: `https://wa.me/?text=${encodeURIComponent(`Find everything I do here: ${url}`)}` },
  ];
  const firstTime = noActivity ? {
    igUrl: pageUrl(page.username, "ig"),
    steps: [
      { key: "live", done: true, title: "Your page is live", body: url.replace(/^https?:\/\//, ""), action: { kind: "copy" as const, label: "Copy my link", text: url } },
      { key: "share", done: bios.some((b) => b.platform === "instagram"), title: "Share your link", body: "Paste it in your Instagram bio.", action: { kind: "copy" as const, label: "Copy my link", text: url } },
      { key: "invoice", done: false, title: "Make your first invoice", body: "Send it on WhatsApp in a minute.", action: { kind: "link" as const, label: "Make an invoice", href: "/dashboard/invoices" } },
      { key: "card", done: blocks.length > 0, title: "Add your first card", body: "A video, song or WhatsApp chat.", action: { kind: "link" as const, label: "Add a card", href: "/dashboard/editor" } },
    ],
  } : undefined;
  return (
    <>
    {welcome && <WelcomeModal url={url} steps={steps} skipped={Math.min(20, Number(skipped) || 0)} savedPlan={typeof (user.user_metadata as { plan_interest?: unknown })?.plan_interest === "string" ? ((user.user_metadata as { plan_interest: string }).plan_interest) : undefined} />}
    <HomeScreen d={{
      ...d, pausedRules: pausedCount(page.smart_rules), tiles: [...d.tiles, ...m.tiles], money: m.money, forms: unreadForms > 0 ? { unread: unreadForms } : undefined, url, name, first: firstTime, title: welcome ? `Welcome, ${first}` : noActivity ? `Welcome to Rink, ${first}` : `${hello}, ${first}`,
      page: { id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] },
      blocks,
    }} />
    </>
  );
}
