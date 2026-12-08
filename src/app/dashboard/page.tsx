import { HomeScreen } from "@/components/dashboard/HomeScreen";
import { WelcomeModal, type WelcomeStep } from "@/components/onboarding/WelcomeSteps";
import { pageUrl } from "@/lib/brand";
import { homeData, homeMoney } from "@/lib/home-data";
import { loadInvoicing } from "@/lib/invoice-data";
import { mainCurrency, summarize } from "@/lib/invoice-summary";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { themeName } from "@/lib/presets";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import { hostOf } from "@/lib/utils";
import { loadPageStatsFor, loadPlaces, viewerTimeZone } from "@/lib/stats-load";
import { resolve, todayIn } from "@/lib/range";
import { DEFAULT_THEME, type BlockRow } from "@/lib/types";
import { withForms } from "@/lib/form-data";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string; skipped?: string }> }) {
  const { welcome, skipped } = await searchParams;
  const { supabase, page, user } = await requirePage();
  const [{ clicks: allClicks, views: allViews }, { data: blockData }, { data: bioData }, plan, { count: everClicked }, invoicing] = await Promise.all([
    loadEvents(supabase, 30),
    supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position"),
    supabase.from("bio_links").select("platform,label,tag").eq("page_id", page.id),
    getPlan(supabase, user.id),
    supabase.from("clicks").select("id", { count: "exact", head: true }).limit(1),
    loadInvoicing(supabase),
  ]);
  // exact totals from the database (null until migration 0012 is run: Home then counts from the recent rows)
  const tz = await viewerTimeZone();
  // the chart shows 7 days, or 30 if the plan keeps that much history (the 14 and 30 day tabs are locked otherwise)
  const today = todayIn(tz);
  const chartSel = resolve(PLAN_LIMITS[plan].historyDays >= 30 ? "30" : "7", today)!;
  const [week, month, places] = await Promise.all([
    loadPageStatsFor(supabase, page.id, resolve("7", today)!, {}, tz),
    loadPageStatsFor(supabase, page.id, chartSel, {}, tz),
    loadPlaces(supabase, page.id),
  ]);
  const summary = invoicing.notice ? null : summarize(invoicing.invoices, mainCurrency(invoicing.invoices, page.billing), today);
  const m = homeMoney(summary);
  const blocks = await withForms(supabase, (blockData ?? []) as unknown as BlockRow[]);
  const bios = (bioData ?? []) as { platform: string; label: string; tag: string }[];
  const url = pageUrl(page.username);
  const name = page.display_name || page.username;
  const first = name.split(/\s+/)[0];
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  // a brand-new account: nothing viewed, tapped or invoiced yet. Home shows the first-time version (Figma D1 · Home · First time)
  const noActivity = allViews.length === 0 && allClicks.length === 0 && !((everClicked ?? 0) > 0) && !m.money.any;
  const d = homeData({
    allViews, allClicks, blocks, bios, url,
    everClicked: (everClicked ?? 0) > 0, avatar: Boolean(page.avatar_url),
    themed: page.theme.bg !== DEFAULT_THEME.bg || page.theme.font !== DEFAULT_THEME.font,
    smartRules: (page.smart_rules ?? []).length, themeLabel: themeName(page.theme),
    historyDays: PLAN_LIMITS[plan].historyDays,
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
      { key: "share", done: false, title: "Share your link", body: "Paste it in your Instagram bio.", action: { kind: "copy" as const, label: "Copy my link", text: url } },
      { key: "invoice", done: false, title: "Make your first invoice", body: "Send it on WhatsApp in a minute.", action: { kind: "link" as const, label: "Make an invoice", href: "/dashboard/invoices" } },
      { key: "card", done: blocks.length > 0, title: "Add your first card", body: "A video, song or WhatsApp chat.", action: { kind: "link" as const, label: "Add a card", href: "/dashboard/editor" } },
    ],
  } : undefined;
  return (
    <>
    {welcome && <WelcomeModal url={url} steps={steps} skipped={Math.min(20, Number(skipped) || 0)} savedPlan={typeof (user.user_metadata as { plan_interest?: unknown })?.plan_interest === "string" ? ((user.user_metadata as { plan_interest: string }).plan_interest) : undefined} />}
    <HomeScreen d={{
      ...d, tiles: [...d.tiles, ...m.tiles], money: m.money, url, name, first: firstTime, title: welcome ? `Welcome, ${first}` : noActivity ? `Welcome to Rink, ${first}` : `${hello}, ${first}`,
      page: { id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] },
      blocks,
    }} />
    </>
  );
}
