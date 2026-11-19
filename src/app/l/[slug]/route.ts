import { after, NextResponse, type NextRequest } from "next/server";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { isBlockedDomain } from "@/lib/safe-url";
import { logClick, requestMeta } from "@/lib/track";
import type { LinkRow } from "@/lib/types";

/**
 * Short link redirect: rinkbio.com/l/pod → destination.
 * The click is logged after the redirect is sent, so it adds no delay.
 * A 302 (not 301) keeps browsers from caching it, so every click reaches us.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // the made-up short links in the examples (rinkbio.com/l/reagansbabe-video)
  if (slug.toLowerCase().startsWith("reagansbabe-")) return NextResponse.redirect(new URL("/reagansbabe", req.url));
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
  if (link.password_hash) {
    const url = new URL(`/link/locked/${link.slug}`, req.url);
    if (tag) url.searchParams.set("t", tag);
    return NextResponse.redirect(url);
  }

  const meta = requestMeta(req.headers, tag);
  after(() => logClick(link.id, meta, link.owner));
  return NextResponse.redirect(link.destination, { status: 302, headers: { "Cache-Control": "no-store" } });
}
