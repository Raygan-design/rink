import { cookies, headers } from "next/headers";
import { detectSource, type Visitor } from "@/lib/smart";
import { sourceFromReferrer } from "@/lib/track";

export const SEEN_COOKIE = "rink_seen";

/** Who is looking at the page right now, for Smart page rules. Reads headers and one cookie. Nothing is stored here. */
export async function currentVisitor(pageId: string, opts: { tag?: string | null; ref?: string | null }): Promise<Visitor> {
  const h = await headers();
  const jar = await cookies();
  const seen = (jar.get(SEEN_COOKIE)?.value ?? "").split(".").includes(pageId.slice(0, 8));
  return {
    source: detectSource({ ref: opts.ref, tag: opts.tag, referrer: sourceFromReferrer(h.get("referer")), ua: h.get("user-agent") }),
    country: h.get("x-vercel-ip-country"),
    returning: seen,
    device: /Mobi|iPhone|iPod|Android.+Mobile/i.test(h.get("user-agent") ?? "") ? "phone" : "computer",
    now: Date.now(),
  };
}

/**
 * Is the person looking at a public page its own owner (signed in)? The owner checking their page must not
 * count as a visit. Only looks when a sign-in cookie is present, so ordinary visitors cost nothing extra.
 */
export async function isOwnVisit(ownerId: string): Promise<boolean> {
  try {
    const jar = await cookies();
    if (!jar.getAll().some((c) => c.name.startsWith("sb-"))) return false;
    const { createClient } = await import("@/lib/supabase/server");
    const { data } = await (await createClient()).auth.getUser();
    return data.user?.id === ownerId;
  } catch {
    return false;
  }
}
