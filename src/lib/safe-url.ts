import { BRAND, RESERVED_USERNAMES } from "@/lib/brand";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/** Other link shorteners. Chaining them hides where a link really goes. */
const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rebrand.ly", "cutt.ly",
  "shorturl.at", "rb.gy", "tiny.cc", "t.ly", "s.id", "lnkd.in", "rb.gy", "bl.ink", "v.gd",
]);

/** The longest destination we accept: longer ones break browsers and servers (header limits) and are never real links. */
export const MAX_DESTINATION = 2000;
export const TOO_LONG = "That link is too long. Links can be up to 2000 characters.";

/** The made-up short links in the examples (rinkbio.com/l/zuribloom-video). Only these exact endings go to the sample page. */
export const SAMPLE_LINK_SLUGS = new Set(["zuribloom-video", "zuribloom-spotify", "zuribloom-book", "zuribloom-whatsapp", "zuribloom-instagram", "zuribloom-tiktok", "zuribloom-youtube", "zuribloom-tickets", "zuribloom-merch"]);

/** Endings nobody can take: the reserved names (brand.ts), our own paths, and the sample page's endings. */
export const RESERVED_ENDINGS = new Set<string>([...RESERVED_USERNAMES, "l", "link", "api", ...SAMPLE_LINK_SLUGS]);
export const isReservedEnding = (slug: string) => { const s = slug.trim().toLowerCase(); return RESERVED_ENDINGS.has(s) || s.startsWith("zuribloom-"); };
export const RESERVED_MESSAGE = "That ending is kept for Rink. Try another.";

/** True when the address points at one of our own short links, however it is spelled (www., any subdomain, %-encoded letters, backslashes, extra slashes). */
export function pointsAtOwnShortLink(u: URL): boolean {
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  const own = BRAND.host.toLowerCase();
  if (host !== own && !host.endsWith(`.${own}`)) return false;
  let path = u.pathname;
  for (let i = 0; i < 3; i++) { try { const d = decodeURIComponent(path); if (d === path) break; path = d; } catch { break; } }
  path = path.toLowerCase().replace(/\\/g, "/").replace(/\/{2,}/g, "/");
  return path === "/l" || path.startsWith("/l/");
}

const hostMatches = (host: string, list: Iterable<string>) => {
  for (const d of list) if (host === d || host.endsWith(`.${d}`)) return true;
  return false;
};

/**
 * Checks that cost nothing and need no database. Returns a message, or null when the address is fine.
 * `email` also accepts mailto:you@email.com, for Email cards on a page (never the public shortener).
 */
export function checkDestination(raw: string, { email = false }: { email?: boolean } = {}): string | null {
  if (raw.length > MAX_DESTINATION) return TOO_LONG;
  if (/^mailto:/i.test(raw.trim())) {
    if (!email) return "Paste a web address, not an email address.";
    return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(raw.trim()) ? null : "That email address isn't valid.";
  }
  let u: URL;
  try { u = new URL(raw); } catch { return "That link isn't valid."; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "That link isn't valid.";
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (u.username || u.password) return "Links with a username or password inside them aren't allowed.";
  if (!host.includes(".") || host === "localhost" || /\.(local|internal|localhost|test)$/.test(host)) return "That link isn't valid.";
  // 127.0.0.1, short forms like 127.1, and anything ending in a number (no real web address does)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /\.\d+$/.test(host) || host.startsWith("[")) return "Use a web address with a name, not a number.";
  if (host.split(".").some((p) => p.startsWith("xn--"))) return "That address uses look-alike characters and can't be shortened.";
  if (hostMatches(host, SHORTENERS)) return "Paste the full web address, not another short link.";
  if (pointsAtOwnShortLink(u)) return `A ${BRAND.displayName} short link can't point to another one.`;
  return null;
}

/** The blocked list lives in the database (add rows in Supabase to block a domain). It is small, so each server keeps a copy for a minute. */
let blocked: { at: number; domains: Set<string> } | null = null;

async function blockedDomains(): Promise<Set<string>> {
  if (blocked && Date.now() - blocked.at < 60_000) return blocked.domains;
  const { data, error } = await createAdmin().from("blocked_domains").select("domain").limit(5000);
  // the database could not answer: keep the last good list (and try again at once) instead of caching an empty one
  if (error) { console.error("[blocked domains] could not read the list:", error.message); return blocked?.domains ?? new Set(); }
  blocked = { at: Date.now(), domains: new Set((data ?? []).map((r) => String(r.domain).toLowerCase())) };
  return blocked.domains;
}

import { googleVerdict } from "@/lib/safe-browsing";

export async function isBlockedDomain(raw: string): Promise<boolean> {
  if (!hasAdmin()) return false;
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/\.$/, "");
    const list = await blockedDomains();
    if (!list.size) return false;
    // every parent domain: a.b.example.com → a.b.example.com, b.example.com, example.com
    const parts = host.split(".");
    return parts.some((_, i) => list.has(parts.slice(i).join(".")));
  } catch {
    return false;
  }
}

/** Both checks together, for anything that saves a destination. */
export async function assertDestination(raw: string, opts: { email?: boolean; strict?: boolean } = {}): Promise<string | null> {
  const msg = checkDestination(raw, opts);
  if (msg) return msg;
  if (/^mailto:/i.test(raw.trim())) return null;
  if (await isBlockedDomain(raw)) return "That website has been blocked on Rink because it was used for harm.";
  const verdict = await googleVerdict(raw.trim());
  if (verdict === "unsafe") return "Google lists that website as unsafe (scams or harmful software), so Rink cannot shorten it.";
  // `strict` (free links with no account): if the check could not run in production, say try again instead of letting it through
  if (verdict === "unknown" && opts.strict && process.env.NODE_ENV === "production" && process.env.SAFE_BROWSING_API_KEY) return "We couldn't check that link right now. Please try again in a minute.";
  return null;
}
