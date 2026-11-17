import { SmartEditor } from "@/components/smart/SmartEditor";
import { loadEvents } from "@/lib/queries";
import { PlanNotice } from "@/components/PlanNotice";
import { getPlan, PLAN_LIMITS, PLAN_NAME } from "@/lib/plan-limits";
import { requirePage } from "@/lib/session";
import type { BlockRow } from "@/lib/types";

export const metadata = { title: "Smart page" };

export default async function Smart() {
  const { supabase, page, user } = await requirePage();
  const plan = await getPlan(supabase, user.id);
  const cap = PLAN_LIMITS[plan].smartRules;
  const have = (page.smart_rules ?? []).length;
  const { data } = await supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position");
  const blocks = (data ?? []) as unknown as BlockRow[];

  // Where do visitors come from? Used for the "Suggested for you" card.
  const { views } = await loadEvents(supabase, 30);
  const counts = new Map<string, number>();
  for (const v of views) if (v.referrer && !/rinkbio\.com$|vercel\.app$|^localhost$/.test(v.referrer)) counts.set(v.referrer, (counts.get(v.referrer) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const suggestion = top && views.length >= 10 ? { source: top[0], pct: Math.round((top[1] / views.length) * 100) } : null;

  return (
    <>
      {cap !== null && have >= cap && (
        <PlanNotice plan={plan} className="mx-auto mb-5 max-w-6xl" title={`You have used ${have} of ${cap} Smart page ${cap === 1 ? "rule" : "rules"} on the ${PLAN_NAME[plan]} plan`}>
          Your rule keeps working. A bigger plan lets you add more.
        </PlanNotice>
      )}
      <SmartEditor
      page={{ id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] }}
      blocks={blocks}
      initialRules={page.smart_rules ?? []}
      suggestion={suggestion}
    />
    </>
  );
}
