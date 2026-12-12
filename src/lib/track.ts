import { inAppSource } from "@/lib/smart";
import { createHmac } from "node:crypto";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

export interface Meta {
  country: string | null;
  city: string | null;
  device: string;
  browser: string;
  os: string;
  referrer: string | null;
  bio_tag: string | null;
  /** null when no secret is set in production: the click is counted, with no unique id */
  visitor_hash: string | null;
  /** opened from a printed QR code, or from a link */
  via: "link" | "qr";
  /** the address alone, scrambled and changing daily: stops a changed browser name getting past the per-network limits */
  net: string | null;
  /** which Smart rule was shown to this visitor (null: none) */
  smart: string | null;
}

/**
 * Robots that open links without a person behind them: search crawlers, the previews WhatsApp, Slack, Telegram,
 * Facebook and others build when a link is pasted in a chat, uptime checkers, and scripts. They must not count
 * as visits or clicks. A request with no browser name at all is also not a person.
 */
const BOT_NAMES = [
  "googlebot", "adsbot", "mediapartners", "bingbot", "bingpreview", "msnbot", "baiduspider", "yandex(?:bot|images)?", "duckduckbot", "applebot", "petalbot",
  "twitterbot", "linkedinbot", "slackbot", "slack-imgproxy", "discordbot", "telegrambot", "facebot", "facebookexternalhit", "skypeuripreview",
  "semrushbot", "ahrefsbot", "mj12bot", "dotbot", "amazonbot", "gptbot", "claudebot", "ccbot", "bytespider", "ia_archiver", "uptimerobot",
  "pinterestbot", "embedly", "iframely", "vkshare", "w3c_validator", "slurp", "lighthouse", "gtmetrix", "pingdom", "uptime", "statuscake",
  "headlesschrome", "headless", "python-requests", "python-urllib", "python-httpx", "aiohttp", "curl", "wget", "httpclient", "go-http-client",
  "libwww-perl", "libwww", "axios", "node-fetch", "undici", "postman", "insomnia", "scrapy", "okhttp", "apache-http", "crawler", "crawl", "spider",
];
// Whole tokens only: a phone called "CUBOT", or the Slack / Discord in-app browsers (a real person), must not match.
// "WhatsApp/2.x" at the very start is the preview WhatsApp fetches when a link is pasted into a chat (the in-app browser
// has a normal browser name instead). A name ending in "Bot/1.0" (with a version) is a robot; "CUBOT_X" is not.
const ROBOTS = new RegExp(`(?:^|[^a-z0-9])(?:${BOT_NAMES.join("|")})(?:[^a-z0-9]|$)|^whatsapp|[a-z]bot/\\d|(?:^|[\\s;(])bot(?:[\\s;)/]|$)|preview(?:er)?(?:[\\s;/)]|$)`, "i");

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
 * The secret the anonymous ids are mixed with. TRACKING_SALT is optional: without it the server's own secret key is
 * used. There is NO fixed fallback: a known salt would let anyone check whether a given address visited. In production
 * with no secret at all this returns null, and the click is counted without any visitor id (see requestMeta).
 */
function secret(): string | null {
  const key = process.env.TRACKING_SALT || process.env.AUTH_SECRET || (process.env.NODE_ENV === "production" ? "" : process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (key) return key;
  return process.env.NODE_ENV === "production" ? null : "rink-local-dev-only";
}

/**
 * An anonymous "same person today" id. It mixes the visitor's address, browser name and browser language with the
 * day and a server secret, so it cannot be turned back into any of them, and it changes every day. The language is
 * there because on shared mobile networks many people share one address (and often one phone model): the extra signal
 * keeps them from being counted as one person. See supabase/migrations/0030_clicks_visitors.sql for the tradeoff.
 */
function visitorId(ip: string, ua: string, lang: string, day: string) {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key).update(`${ip}|${ua}|${lang}|${day}`).digest("hex").slice(0, 24);
}
/** The same for the address alone (no browser name), the separate guard against one address flooding a link. */
function networkId(ip: string, day: string) {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key).update(`net|${ip}|${day}`).digest("hex").slice(0, 16);
}

/** A Smart rule id handed on from the page (?g=): plain letters and digits only. */
export const cleanSmart = (v: string | null | undefined) => (v && /^[a-z0-9]{1,16}$/i.test(v) ? v : null);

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

/**
 * Campaign names typed into an address (?ref=ig, ?utm_source=instagram) that mean an app we already know, so they
 * land in the same source as a visit referred by that app. Any other plain name is its own source ("newsletter").
 */
const CAMPAIGN_NAMES: Record<string, string> = {
  ig: "Instagram", insta: "Instagram", instagram: "Instagram",
  tt: "TikTok", tiktok: "TikTok",
  yt: "YouTube", youtube: "YouTube",
  x: "X", tw: "X", twitter: "X",
  fb: "Facebook", facebook: "Facebook", messenger: "Facebook",
  wa: "WhatsApp", whatsapp: "WhatsApp",
  li: "LinkedIn", linkedin: "LinkedIn",
  google: "Google",
  sc: "Snapchat", snap: "Snapchat", snapchat: "Snapchat",
  tg: "Telegram", telegram: "Telegram",
  threads: "Threads", pinterest: "Pinterest",
};

/**
 * A campaign name from the address (?ref= or ?utm_source=), as a source: known app names become that app
 * ("ig" → "Instagram"), other names are kept in small letters so "Newsletter" and "newsletter" count together.
 * Only a short plain name is trusted: letters, numbers, dashes (and underscores, common in utm tags), at most 30.
 * Anything else (spaces, dots, addresses, scripts, a name given twice) is ignored.
 */
export function campaignSource(v: string | string[] | null | undefined): string | null {
  const s = typeof v === "string" ? v.trim() : null;
  if (!s || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,29}$/.test(s)) return null;
  const k = s.toLowerCase();
  return CAMPAIGN_NAMES[k] ?? k;
}

/** The campaign name on an address: ?ref= first, then ?utm_source=. */
export const campaignFrom = (q: { ref?: string | string[] | null; utm_source?: string | string[] | null }) =>
  campaignSource(q.ref) ?? campaignSource(q.utm_source);

/**
 * The place a visit came from, handed on from the page to the taps on it (?r=Instagram). A tap's own referrer is
 * our own page, which says nothing, so without this every tap would read "direct". Only plain names are accepted.
 */
export const cleanSource = (v: string | null | undefined) => (v && /^[A-Za-z0-9][A-Za-z0-9.\- ]{0,38}$/.test(v) ? v : null);

/**
 * Everything we keep about a visit. We never store the IP address itself.
 * Where it came from, first match wins: a campaign name on the address (the owner tagged it on purpose), then the
 * referrer, then the source handed on from the page (?r=). A QR scan (via "qr") is shown as "QR code" whatever this says.
 */
export function requestMeta(h: { get(name: string): string | null }, bioTag?: string | null, via?: string | null, visitSource?: string | null, smart?: string | null, campaign?: string | null): Meta {
  const ua = h.get("user-agent") ?? "";
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "0.0.0.0";
  const lang = (h.get("accept-language") ?? "").slice(0, 80).toLowerCase();
  const day = new Date().toISOString().slice(0, 10);
  const city = h.get("x-vercel-ip-city");
  // a strange place name must never stop a link from opening
  let cityName: string | null = null;
  try { cityName = city ? decodeURIComponent(city) : null; } catch { cityName = city; }
  return {
    country: h.get("x-vercel-ip-country"),
    city: cityName,
    ...parseUA(ua),
    referrer: campaignSource(campaign) ?? sourceFromReferrer(h.get("referer")) ?? cleanSource(visitSource) ?? inAppSource(ua),
    bio_tag: bioTag && /^[a-z0-9_-]{1,20}$/.test(bioTag) ? bioTag : null,
    visitor_hash: visitorId(ip, ua, lang, day),
    via: via === "qr" ? "qr" : "link",
    net: networkId(ip, day),
    smart: cleanSmart(smart),
  };
}

type Admin = ReturnType<typeof createAdmin>;
const notInstalled = (e: { code?: string; message: string }) => e.code === "PGRST202" || e.code === "42883" || /could not find the function/i.test(e.message);
const args = (id: string, key: "p_link" | "p_page", m: Meta, full = true) => ({
  [key]: id, p_country: m.country, p_city: m.city, p_device: m.device, p_browser: m.browser, p_os: m.os,
  p_referrer: m.referrer, p_bio_tag: m.bio_tag, p_visitor: m.visitor_hash, p_via: m.via,
  ...(full ? { p_net: m.net, p_smart: m.smart } : {}),
});

/**
 * Counts through the database's counting function. Newest version first (migration 0015), then the one before it
 * (0012/0013), and only if none is installed the plain insert. Any other error is an error, never a way around the checks.
 */
async function count(admin: Admin, fn: "record_click" | "record_view", id: string, meta: Meta, table: "clicks" | "page_views") {
  const key = fn === "record_click" ? "p_link" : "p_page";
  let { error } = await admin.rpc(fn, args(id, key, meta, true));
  if (error && notInstalled(error)) ({ error } = await admin.rpc(fn, args(id, key, meta, false)));
  if (error && notInstalled(error)) {
    const { via: _via, net: _net, smart: _smart, ...old } = meta;
    void _via; void _net; void _smart;
    await admin.from(table).insert({ [fn === "record_click" ? "link_id" : "page_id"]: id, ...old });
  } else if (error) throw error;
}

/** Writes down that counting failed, so the owner can be told some visits may be missing. Best effort: it must never break anything. */
async function noteFailure(admin: Admin | null, kind: "click" | "view", id: string, e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
  console.error(`[tracking-failure] ${kind} ${id}: ${message}`);
  try {
    await admin?.rpc("log_tracking_failure", { p_kind: kind, p_link: kind === "click" ? id : null, p_page: kind === "view" ? id : null, p_message: message });
  } catch { /* the log is down too: the console line above is all there is */ }
}

/**
 * Records a click. Clicks are never capped by plan: every click counts, on every plan.
 * The database ignores double taps and floods (see migrations 0012 to 0015), so one visitor cannot pump up the numbers.
 */
export async function logClick(linkId: string, meta: Meta) {
  if (!hasAdmin()) return;
  let admin: Admin | null = null;
  try {
    admin = createAdmin();
    await count(admin, "record_click", linkId, meta, "clicks");
  } catch (e) {
    await noteFailure(admin, "click", linkId, e);
  }
}

export async function logView(pageId: string, meta: Meta) {
  if (!hasAdmin()) return;
  let admin: Admin | null = null;
  try {
    admin = createAdmin();
    await count(admin, "record_view", pageId, meta, "page_views");
  } catch (e) {
    await noteFailure(admin, "view", pageId, e);
  }
}

/**
 * A scrambled id for the visitor's NETWORK, for the per-hour caps on public forms: the first three parts of an IPv4
 * address (the /24) or the first half of an IPv6 one (the /64). Unlike the visitor id it ignores the browser name and
 * language, so changing those does not get around a limit, and unlike networkId it covers the whole block, not one
 * address. It never stores the address itself. null when there is no server secret.
 */
export function networkBlockId(h: { get(name: string): string | null }): string | null {
  const key = secret();
  if (!key) return null;
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "0.0.0.0";
  const block = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip.split(".").slice(0, 3).join(".");
  return createHmac("sha256", key).update(`block|${block}`).digest("hex").slice(0, 24);
}
