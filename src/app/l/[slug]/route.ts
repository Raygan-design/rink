import { after, NextResponse, type NextRequest } from "next/server";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { isBlockedDomain } from "@/lib/safe-url";
import { campaignFrom, countsAsVisit, logClick, requestMeta } from "@/lib/track";
import { isOwnVisit } from "@/lib/visitor";
import type { LinkRow } from "@/lib/types";

/**
 * Short link redirect: rinkbio.com/l/pod → destination.
 * The click is logged after the redirect is sent, so it adds no delay.
 * A 302 (not 301) keeps browsers from caching it, so every click reaches us.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // the made-up short links in the examples (rinkbio.com/l/zuribloom-video)
  if (slug.toLowerCase().startsWith("zuribloom-")) return NextResponse.redirect(new URL("/zuribloom", req.url));
  const go = (state: string) => NextResponse.redirect(new URL(`/link/${state}`, req.url));
  if (!hasAdmin()) return go("not-found");

  const { data } = await createAdmin().from("links").select("*").eq("slug", slug.toLowerCase()).maybeSingle();
  const link = data as LinkRow | null;
  if (!link) return go("not-found");
  if (link.locked) return go(link.disabled_reason === "reported" ? "reported" : "paused");
  if (!link.active) return go("paused");
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) return go("expired");

  if (await isBlockedDomain(link.destination)) return go("blocked");

  const tag = req.nextUrl.searchParams.get("t");
  const via = req.nextUrl.searchParams.get("s");
  const sp = req.nextUrl.searchParams;
  // where the visit that led to this tap came from (the page hands it on as ?r=)
  const handedOn = sp.get("r");
  // a campaign name on the link itself (?ref=newsletter, ?utm_source=ig): beats the referrer
  const campaign = campaignFrom({ ref: sp.get("ref"), utm_source: sp.get("utm_source") });
  const src = campaign ?? handedOn;
  const smart = sp.get("g");
  if (link.password_hash) {
    const url = new URL(`/link/locked/${link.slug}`, req.url);
    if (tag) url.searchParams.set("t", tag);
    if (via) url.searchParams.set("s", via);
    if (src) url.searchParams.set("r", src);
    if (smart) url.searchParams.set("g", smart);
    return NextResponse.redirect(url);
  }

  // robots, link previews and browsers guessing ahead are sent on but not counted
  // (and the owner testing their own link is not a click either)
  if (countsAsVisit(req.headers, req.method) && !(await isOwnVisit(link.owner))) {
    const meta = requestMeta(req.headers, tag, via, handedOn, smart, campaign);
    after(() => logClick(link.id, meta, link.owner));
  }
  return NextResponse.redirect(link.destination, { status: 302, headers: { "Cache-Control": "no-store" } });
}
