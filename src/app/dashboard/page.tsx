import { HomeScreen } from "@/components/dashboard/HomeScreen";
import { pageUrl } from "@/lib/brand";
import { homeData, homeMoney } from "@/lib/home-data";
import { loadInvoicing } from "@/lib/invoice-data";
import { mainCurrency, summarize } from "@/lib/invoice-summary";
import { clicksThisMonth, getPlan, PLAN_LIMITS, PLAN_NAME } from "@/lib/plan-limits";
import { themeName } from "@/lib/presets";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import { DEFAULT_THEME, type BlockRow } from "@/lib/types";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const { supabase, page, user } = await requirePage();
  const [{ clicks: allClicks, views: allViews }, { data: blockData }, { data: bioData }, plan, used, { count: everClicked }, invoicing] = await Promise.all([
    loadEvents(supabase, 30),
    supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position"),
    supabase.from("bio_links").select("platform,label,tag").eq("page_id", page.id),
    getPlan(supabase, user.id),
    clicksThisMonth(supabase, user.id),
    supabase.from("clicks").select("id", { count: "exact", head: true }).limit(1),
    loadInvoicing(supabase),
  ]);
  const summary = invoicing.notice ? null : summarize(invoicing.invoices, mainCurrency(invoicing.invoices, page.billing));
  const m = homeMoney(summary);
  const blocks = (blockData ?? []) as unknown as BlockRow[];
  const bios = (bioData ?? []) as { platform: string; label: string; tag: string }[];
  const url = pageUrl(page.username);
  const name = page.display_name || page.username;
  const first = name.split(/\s+/)[0];
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const cap = PLAN_LIMITS[plan].clicks;

  const d = homeData({
    allViews, allClicks, blocks, bios, url, cap, used, planName: PLAN_NAME[plan],
    everClicked: (everClicked ?? 0) > 0, avatar: Boolean(page.avatar_url),
    themed: page.theme.bg !== DEFAULT_THEME.bg || page.theme.font !== DEFAULT_THEME.font,
    smartRules: (page.smart_rules ?? []).length, themeLabel: themeName(page.theme),
  });
  return (
    <HomeScreen d={{
      ...d, tiles: [...d.tiles, ...m.tiles], money: m.money, url, name, title: welcome ? `Welcome, ${first}` : `${hello}, ${first}`,
      page: { id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] },
      blocks,
    }} />
  );
}
