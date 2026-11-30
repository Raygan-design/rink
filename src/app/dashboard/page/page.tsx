import { DashPage } from "@/components/dashboard/DashPage";
import { PageLanding } from "@/components/dashboard/PageLanding";
import { pageUrl } from "@/lib/brand";
import { homeData } from "@/lib/home-data";
import { getPlan, PLAN_LIMITS, PLAN_NAME } from "@/lib/plan-limits";
import { themeName } from "@/lib/presets";
import { loadEvents } from "@/lib/queries";
import { withForms } from "@/lib/form-data";
import { requirePage } from "@/lib/session";
import type { BlockRow } from "@/lib/types";

export const metadata = { title: "Page" };

/** The Page tab on a phone: your page, the main buttons and this week's numbers. Computers go to the editor. */
export default async function PageLandingRoute() {
  const { supabase, page, user } = await requirePage();
  const [{ clicks: allClicks, views: allViews }, { data: blockData }, plan] = await Promise.all([
    loadEvents(supabase, 30),
    supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position"),
    getPlan(supabase, user.id),
  ]);
  const blocks = await withForms(supabase, (blockData ?? []) as unknown as BlockRow[]);
  const url = pageUrl(page.username);
  const d = homeData({
    allViews, allClicks, blocks, bios: [], url, cap: PLAN_LIMITS[plan].clicks, used: 0, planName: PLAN_NAME[plan],
    everClicked: false, avatar: Boolean(page.avatar_url), themed: false, smartRules: 0, themeLabel: themeName(page.theme),
  });
  return (
    <DashPage title="Page" max="max-w-[480px]">
      <PageLanding
        page={{ id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] }}
        blocks={blocks} url={url} name={page.display_name || page.username}
        tiles={d.tiles} topCard={d.topCard}
      />
    </DashPage>
  );
}
