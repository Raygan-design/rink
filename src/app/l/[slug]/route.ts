import { after, NextResponse, type NextRequest } from "next/server";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { SAMPLE_LINK_SLUGS } from "@/lib/safe-url";
import { leavingPage, linkBlockedState } from "@/lib/link-open";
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
  if (SAMPLE_LINK_SLUGS.has(slug.toLowerCase())) return NextResponse.redirect(new URL("/zuribloom", req.url));
  // a link that cannot open shows its explanation at the SAME address with a real status (404 / 410 / 403),
  // not a redirect to a page that says 200: search engines and link checkers then know it is gone
  const STATUS: Record<string, number> = { "not-found": 404, paused: 404, expired: 410, reported: 403, blocked: 403 };
  const go = async (state: string) => {
    // the ending goes along so "Report it" on the page can fill it in
    const q = `?s=${encodeURIComponent(slug.slice(0, 40).toLowerCase())}`;
    try {
      const page = await fetch(new URL(`/link/${state}${q}`, req.url), { cache: "no-store" });
      if (page.ok) return new NextResponse(await page.text(), { status: STATUS[state] ?? 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
    } catch { /* fall back to the old way below */ }
    return NextResponse.redirect(new URL(`/link/${state}${q}`, req.url));
  };
  if (!hasAdmin()) return await go("not-found");

  const { data, error: readError } = await createAdmin().from("links").select("*").eq("slug", slug.toLowerCase()).maybeSingle();
  // the database could not answer: say so (503, try again) instead of telling people a good link does not exist
  if (readError) {
    console.error("[l] link lookup failed:", readError.message);
    return new NextResponse("This link can't open right now. Please try again in a minute.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "30", "cache-control": "no-store" } });
  }
  const link = data as LinkRow | null;
  if (!link) return await go("not-found");
  const blockedState = await linkBlockedState(createAdmin(), link);
  if (blockedState) return await go(blockedState);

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
    after(() => logClick(link.id, meta));
  }
  // a destination too long or odd for a redirect header must never turn into a 500
  try {
    if (link.destination.length > 8000) return await go("not-found");
    // made on the landing page with no account: say where it goes first (links made by account owners redirect at once)
    if (!link.owner) {
      const html = leavingPage(link.destination, link.slug);
      if (html) return new NextResponse(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer" } });
    }
    return NextResponse.redirect(link.destination, { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch {
    return await go("not-found");
  }
}
