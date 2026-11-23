import { createHmac } from "node:crypto";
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
  /** opened from a printed QR code, or from a link */
  via: "link" | "qr";
}

/**
 * Robots that open links without a person behind them: search crawlers, the previews WhatsApp, Slack, Telegram,
 * Facebook and others build when a link is pasted in a chat, uptime checkers, and scripts. They must not count
 * as visits or clicks. A request with no browser name at all is also not a person.
 */
const ROBOTS = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebot|^whatsapp|telegram|discord|slack|skype|embedly|preview|pinterest|vkshare|w3c_validator|monitor|uptime|pingdom|headless|lighthouse|gtmetrix|python-requests|python-urllib|curl\/|wget|httpclient|go-http-client|libwww|axios|node-fetch|postman|insomnia|scrapy|java\/|okhttp\/\d|apache-http/i;

export const isRobot = (ua: string | null | undefined) => !ua || ua.length < 12 || ROBOTS.test(ua);

/**
 * Should this request count as a person's visit or click? No for robots, for a browser guessing ahead
 * (prefetch: the person has not opened it yet) and for HEAD requests (only checking the link exists).
 */
export function countsAsVisit(h: { get(name: string): string | null }, method = "GET") {
  if (method === "HEAD") return false;
  if (isRobot(h.get("user-agent"))) return false;
  const purpose = `${h.get("purpose") ?? ""} ${h.get("sec-purpose") ?? ""} ${h.get("x-purpose") ?? ""} ${h.get("x-moz") ?? ""}`.toLowerCase();
  if (/prefetch|prerender|preview/.test(purpose)) return false;
  if (h.get("next-router-prefetch")) return false;
  return true;
}

/**
 * An anonymous "same person today" id. It mixes the visitor's address and browser with the day and a server
 * secret, so it cannot be turned back into an address, and it changes every day. TRACKING_SALT is optional:
 * without it the server's own secret key is used.
 */
function visitorId(ip: string, ua: string, day: string) {
  const key = process.env.TRACKING_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || "rink-dev-salt";
  return createHmac("sha256", key).update(`${ip}|${ua}|${day}`).digest("hex").slice(0, 24);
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
/**
 * The place a visit came from, handed on from the page to the taps on it (?r=Instagram). A tap's own referrer is
 * our own page, which says nothing, so without this every tap would read "direct". Only plain names are accepted.
 */
export const cleanSource = (v: string | null | undefined) => (v && /^[A-Za-z0-9][A-Za-z0-9.\- ]{0,38}$/.test(v) ? v : null);

export function requestMeta(h: { get(name: string): string | null }, bioTag?: string | null, via?: string | null, visitSource?: string | null): Meta {
  const ua = h.get("user-agent") ?? "";
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "0.0.0.0";
  const day = new Date().toISOString().slice(0, 10);
  const city = h.get("x-vercel-ip-city");
  // a strange place name must never stop a link from opening
  let cityName: string | null = null;
  try { cityName = city ? decodeURIComponent(city) : null; } catch { cityName = city; }
  return {
    country: h.get("x-vercel-ip-country"),
    city: cityName,
    ...parseUA(ua),
    referrer: sourceFromReferrer(h.get("referer")) ?? cleanSource(visitSource),
    bio_tag: bioTag && /^[a-z0-9_-]{1,20}$/.test(bioTag) ? bioTag : null,
    visitor_hash: visitorId(ip, ua, day),
    via: via === "qr" ? "qr" : "link",
  };
}

/**
 * Records a click, unless the owner has used up this month's tracked clicks on their plan.
 * The redirect always works; only the counting stops. The database ignores double taps and floods
 * (see migration 0012), so one visitor cannot pump up the numbers or use up the monthly allowance.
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
    await countClick(admin, linkId, meta);
  } catch (e) {
    console.error("logClick failed", e);
  }
}

type Admin = ReturnType<typeof createAdmin>;
const notInstalled = (e: { code?: string; message: string }) => e.code === "PGRST202" || e.code === "42883" || /could not find the function/i.test(e.message);
const args = (id: string, key: "p_link" | "p_page", m: Meta) => ({
  [key]: id, p_country: m.country, p_city: m.city, p_device: m.device, p_browser: m.browser, p_os: m.os,
  p_referrer: m.referrer, p_bio_tag: m.bio_tag, p_visitor: m.visitor_hash, p_via: m.via,
});

async function countClick(admin: Admin, linkId: string, meta: Meta) {
  const { error } = await admin.rpc("record_click", args(linkId, "p_link", meta));
  // before migration 0012 is run the old way still works, so nothing is lost. Only when the function is truly
  // not installed: any other error must not slip past the double-tap and flood checks.
  if (error && notInstalled(error)) {
    const { via: _via, ...old } = meta;
    void _via;
    await admin.from("clicks").insert({ link_id: linkId, ...old });
  } else if (error) throw error;
}

export async function logView(pageId: string, meta: Meta) {
  if (!hasAdmin()) return;
  try {
    const admin = createAdmin();
    const { error } = await admin.rpc("record_view", args(pageId, "p_page", meta));
    if (error && notInstalled(error)) {
      const { via: _via, ...old } = meta;
      void _via;
      await admin.from("page_views").insert({ page_id: pageId, ...old });
    } else if (error) throw error;
  } catch (e) {
    console.error("logView failed", e);
  }
}
