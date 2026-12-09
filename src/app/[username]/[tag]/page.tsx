import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { PublicPage } from "@/components/public/PublicPage";
import { loadPublicPage } from "@/lib/public";
import { creatorMetadata, hiddenMetadata } from "@/lib/seo";
import { applyRules } from "@/lib/smart";
import { campaignFrom, countsAsVisit, logView, requestMeta } from "@/lib/track";
import { isOwnVisit } from "@/lib/visitor";
import { currentVisitor } from "@/lib/visitor";

type Params = Promise<{ username: string; tag: string }>;
type Search = Promise<{ ref?: string | string[]; utm_source?: string | string[]; s?: string | string[] }>;

/** The same rule tags are saved under (see requestMeta in track.ts): anything else is not a bio link. */
const validTag = (t: string) => /^[a-z0-9_-]{1,20}$/.test(t.toLowerCase());

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username, tag } = await params;
  if (!validTag(tag)) return { title: "Page not found", ...hiddenMetadata };
  const data = await loadPublicPage(username);
  if (!data) return { title: "Page not found", ...hiddenMetadata };
  // /name/ig is the same page as /name: search engines are pointed at the plain address
  return creatorMetadata(data.page);
}

/**
 * /ayorivers/ig is the same page as /ayorivers, but the visit (and every link
 * clicked from it) is tagged "ig" so the owner can see which bio link works.
 */
export default async function PublicTagged({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { username, tag } = await params;
  if (!validTag(tag)) notFound();
  const q = await searchParams;
  const data = await loadPublicPage(username);
  if (!data) notFound();
  const h = await headers();
  // a campaign name on the address (?ref=ig, ?utm_source=newsletter): only a short plain name, known apps by their name
  const campaign = campaignFrom(q);
  // who is looking, and which Smart rule (if any) they are shown, before counting: the count remembers the rule
  const visitor = await currentVisitor(data.page.id, { tag: tag.toLowerCase(), ref: campaign });
  const smart = applyRules(data.page.smart_rules, visitor, data.blocks);
  const meta = requestMeta(h, tag.toLowerCase(), typeof q.s === "string" ? q.s : null, null, smart.matchedIds[0] ?? null, campaign);
  // robots, link previews, prefetches and the owner looking at their own page are not visits
  if (countsAsVisit(h) && !(await isOwnVisit(data.page.owner))) after(() => logView(data.page.id, meta));
  return <PublicPage visit={{ source: meta.referrer, via: meta.via, smart: meta.smart }} page={data.page} blocks={smart.blocks} tag={meta.bio_tag ?? undefined} greeting={smart.greeting} greetingStyle={smart.greetingStyle} />;
}
