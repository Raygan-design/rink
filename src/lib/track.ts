import { createHash } from "node:crypto";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { isPlan, PLAN_LIMITS } from "@/lib/plan-limits";

export interface Meta {
  country: string | null;
  city: string | null;
  device: string;
  browser: string;
  os: string;
  referrer: string | null;
  bio_tag: string | null;
  visitor_hash: string;
}

export function parseUA(ua: string) {
  const u = ua.toLowerCase();
  const device = /ipad|tablet/.test(u) ? "tablet" : /mobi|iphone|android/.test(u) ? "mobile" : "desktop";
  const os = /iphone|ipad|ios/.test(u) ? "iOS" : /android/.test(u) ? "Android"
    : /windows/.test(u) ? "Windows" : /mac os|macintosh/.test(u) ? "macOS" : /linux/.test(u) ? "Linux" : "Other";
  const browser = /edg\//.test(u) ? "Edge" : /opr\/|opera/.test(u) ? "Opera"
    : /chrome|crios/.test(u) ? "Chrome" : /firefox|fxios/.test(u) ? "Firefox"
    : /safari/.test(u) ? "Safari" : "Other";
  return { device, os, browser };
}

const SOURCES: [RegExp, string][] = [
  [/instagram/, "Instagram"], [/tiktok/, "TikTok"], [/youtube|youtu\.be/, "YouTube"],
  [/(^|\.)t\.co$|twitter|(^|\.)x\.com$/, "X"], [/facebook|fb\.com|messenger/, "Facebook"],
  [/whatsapp|wa\.me/, "WhatsApp"], [/linkedin|lnkd/, "LinkedIn"], [/google\./, "Google"],
];

/** Our own addresses are not a "source": moving between pages here says nothing about where people came from. */
const OWN_HOSTS = /(^|\.)rinkbio\.com$|\.vercel\.app$|^localhost$/;

/** True for a stored source that is really one of our own addresses (older visits recorded these). */
export const isOwnSource = (src: string | null | undefined) => !!src && OWN_HOSTS.test(src.toLowerCase());

export function sourceFromReferrer(ref: string | null): string | null {
  if (!ref) return null;
  try {
    const host = new URL(ref).hostname.toLowerCase();
    if (OWN_HOSTS.test(host)) return null;
    for (const [re, name] of SOURCES) if (re.test(host)) return name;
    return host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** Everything we keep about a visit. We never store the IP address itself. */
export function requestMeta(h: { get(name: string): string | null }, bioTag?: string | null): Meta {
  const ua = h.get("user-agent") ?? "";
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "0.0.0.0";
  const day = new Date().toISOString().slice(0, 10);
  const city = h.get("x-vercel-ip-city");
  return {
    country: h.get("x-vercel-ip-country"),
    city: city ? decodeURIComponent(city) : null,
    ...parseUA(ua),
    referrer: sourceFromReferrer(h.get("referer")),
    bio_tag: bioTag && /^[a-z0-9_-]{1,20}$/.test(bioTag) ? bioTag : null,
    visitor_hash: createHash("sha256").update(`${ip}|${ua}|${day}`).digest("hex").slice(0, 24),
  };
}

/**
 * Records a click, unless the owner has used up this month's tracked clicks on their plan.
 * The redirect always works; only the counting stops.
 */
export async function logClick(linkId: string, meta: Meta, owner?: string) {
  if (!hasAdmin()) return;
  try {
    const admin = createAdmin();
    if (owner) {
      const { data: acc } = await admin.from("accounts").select("plan").eq("user_id", owner).maybeSingle();
      const cap = PLAN_LIMITS[isPlan(acc?.plan) ? acc.plan : "free"].clicks;
      if (cap !== null) {
        const { data: used } = await admin.rpc("clicks_this_month", { uid: owner });
        if (Number(used ?? 0) >= cap) return;
      }
    }
    await admin.from("clicks").insert({ link_id: linkId, ...meta });
  } catch (e) {
    console.error("logClick failed", e);
  }
}

export async function logView(pageId: string, meta: Meta) {
  if (!hasAdmin()) return;
  try {
    await createAdmin().from("page_views").insert({ page_id: pageId, ...meta });
  } catch (e) {
    console.error("logView failed", e);
  }
}
