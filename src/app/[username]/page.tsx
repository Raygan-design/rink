import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { JsonLd } from "@/components/JsonLd";
import { PublicPage } from "@/components/public/PublicPage";
import { loadPublicPage } from "@/lib/public";
import { creatorJsonLd, creatorMetadata, hiddenMetadata, isIndexable } from "@/lib/seo";
import { applyRules } from "@/lib/smart";
import { campaignFrom, countsAsVisit, logView, requestMeta } from "@/lib/track";
import { isOwnVisit } from "@/lib/visitor";
import { currentVisitor } from "@/lib/visitor";

type Params = Promise<{ username: string }>;
type Search = Promise<{ ref?: string | string[]; utm_source?: string | string[]; s?: string | string[] }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username } = await params;
  const data = await loadPublicPage(username);
  if (!data) return { title: "Page not found", ...hiddenMetadata };
  return creatorMetadata(data.page);
}

export default async function Public({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { username } = await params;
  const q = await searchParams;
  // /Zuribloom and /zuribloom are the same page: send capitals to the lowercase address (308)
  if (username !== username.toLowerCase()) {
    const rest = new URLSearchParams();
    for (const [k, v] of Object.entries(q)) for (const x of Array.isArray(v) ? v : v === undefined ? [] : [v]) rest.append(k, x);
    permanentRedirect(`/${encodeURIComponent(username.toLowerCase())}${rest.toString() ? `?${rest}` : ""}`);
  }
  const data = await loadPublicPage(username);
  if (!data) notFound();
  const h = await headers();
  // a campaign name on the address (?ref=ig, ?utm_source=newsletter): only a short plain name, known apps by their name
  const campaign = campaignFrom(q);
  // who is looking, and which Smart rule (if any) they are shown, before counting: the count remembers the rule
  const visitor = await currentVisitor(data.page.id, { ref: campaign });
  const smart = applyRules(data.page.smart_rules, visitor, data.blocks);
  const meta = requestMeta(h, null, typeof q.s === "string" ? q.s : null, null, smart.matchedIds[0] ?? null, campaign);
  // robots, link previews, prefetches and the owner looking at their own page are not visits
  if (countsAsVisit(h) && !(await isOwnVisit(data.page.owner))) after(() => logView(data.page.id, meta));
  return <>{isIndexable(data.page) && <JsonLd data={creatorJsonLd(data.page)} />}<PublicPage visit={{ source: meta.referrer, via: meta.via, smart: meta.smart }} page={data.page} blocks={smart.blocks} greeting={smart.greeting} greetingStyle={smart.greetingStyle} /></>;
}
