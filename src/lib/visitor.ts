import { cookies, headers } from "next/headers";
import { detectSource, type Visitor } from "@/lib/smart";
import { sourceFromReferrer } from "@/lib/track";

export const SEEN_COOKIE = "loop_seen";

/** Who is looking at the page right now, for Smart page rules. Reads headers and one cookie. Nothing is stored here. */
export async function currentVisitor(pageId: string, opts: { tag?: string | null; ref?: string | null }): Promise<Visitor> {
  const h = await headers();
  const jar = await cookies();
  const seen = (jar.get(SEEN_COOKIE)?.value ?? "").split(".").includes(pageId.slice(0, 8));
  return {
    source: detectSource({ ref: opts.ref, tag: opts.tag, referrer: sourceFromReferrer(h.get("referer")), ua: h.get("user-agent") }),
    country: h.get("x-vercel-ip-country"),
    returning: seen,
    now: Date.now(),
  };
}
