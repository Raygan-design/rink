import { BioLinksScreen } from "@/components/links/BioLinksScreen";
import { pageUrl } from "@/lib/brand";
import { lastWeek } from "@/lib/link-items";
import { getPlan, NEXT_PLAN, PLAN_LIMITS, PLAN_NAME } from "@/lib/plan-limits";
import { PLATFORMS } from "@/lib/presets";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Link tracking" };

interface Bio { id: string; platform: string; label: string; tag: string }

export default async function BioLinks({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, page, user } = await requirePage();
  const [plan, { data }, { clicks, views }] = await Promise.all([
    getPlan(supabase, user.id),
    supabase.from("bio_links").select("*").eq("page_id", page.id).order("created_at"),
    loadEvents(supabase, 7),
  ]);
  const bios = (data ?? []) as Bio[];
  const cap = PLAN_LIMITS[plan].bioLinks;
  const next = NEXT_PLAN[plan];
  const nextCap = next ? PLAN_LIMITS[next].bioLinks : null;
  const limit = cap !== null && bios.length >= cap
    ? `${bios.length} of ${cap} places used on ${PLAN_NAME[plan]}.${next ? ` ${PLAN_NAME[next]} gives you ${nextCap === null ? "as many as you like" : nextCap}.` : ""}`
    : null;

  const places = bios.map((b) => {
    const p = PLATFORMS.find((x) => x.key === b.platform) ?? PLATFORMS[PLATFORMS.length - 1];
    const mine = views.filter((r) => r.bio_tag === b.tag);
    return {
      id: b.id, key: p.key, label: b.label, abbr: p.abbr, color: p.color, url: pageUrl(page.username, b.tag),
      visits: mine.length, taps: clicks.filter((r) => r.bio_tag === b.tag).length, spark: lastWeek(mine.map((r) => r.ts)),
    };
  });

  return <BioLinksScreen pageHost={pageUrl(page.username).replace(/^https?:\/\//, "")} places={places} limit={limit} insight={placeTip(places)} error={error} platforms={PLATFORMS} />;
}

/** One plain sentence comparing the places, as in Figma D3's dark bar. */
function placeTip(places: { label: string; visits: number; taps: number }[]) {
  const rated = places.filter((p) => p.visits >= 5).sort((a, b) => b.visits - a.visits);
  if (rated.length >= 2) {
    const most = rated[0];
    const best = rated.reduce((a, b) => (b.taps / b.visits > a.taps / a.visits ? b : a));
    const name = (s: string) => s.replace(/ (bio|description|status|signature)$/i, "");
    if (best !== most) {
      const more = Math.round(((best.taps / best.visits) / Math.max(0.0001, most.taps / most.visits) - 1) * 100);
      return `${name(best.label)} brings fewer visits than ${name(most.label)}, but ${name(best.label)} visitors tap ${more}% more. Try pinning your newest card for them.`;
    }
    return `${name(most.label)} brings the most visits and the most taps. Greet those visitors with something just for them.`;
  }
  if (rated.length === 1) return `${rated[0].label} is bringing people in. Add another place to see which one works best.`;
  return "Share your tagged links for a few days and we will tell you which place works best.";
}
