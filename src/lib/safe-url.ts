import { BRAND } from "@/lib/brand";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/** Other link shorteners. Chaining them hides where a link really goes. */
const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rebrand.ly", "cutt.ly",
  "shorturl.at", "rb.gy", "tiny.cc", "t.ly", "s.id", "lnkd.in", "rb.gy", "bl.ink", "v.gd",
]);

const hostMatches = (host: string, list: Iterable<string>) => {
  for (const d of list) if (host === d || host.endsWith(`.${d}`)) return true;
  return false;
};

/**
 * Checks that cost nothing and need no database. Returns a message, or null when the address is fine.
 * `email` also accepts mailto:you@email.com, for Email cards on a page (never the public shortener).
 */
export function checkDestination(raw: string, { email = false }: { email?: boolean } = {}): string | null {
  if (/^mailto:/i.test(raw.trim())) {
    return email && /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(raw.trim()) ? null : "That email address isn't valid.";
  }
  let u: URL;
  try { u = new URL(raw); } catch { return "That link isn't valid."; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "That link isn't valid.";
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (u.username || u.password) return "Links with a username or password inside them aren't allowed.";
  if (!host.includes(".") || host === "localhost" || /\.(local|internal|localhost|test)$/.test(host)) return "That link isn't valid.";
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) return "Use a web address with a name, not a number.";
  if (host.split(".").some((p) => p.startsWith("xn--"))) return "That address uses look-alike characters and can't be shortened.";
  if (hostMatches(host, SHORTENERS)) return "Paste the full web address, not another short link.";
  const own = BRAND.host;
  if ((host === own || host === `www.${own}`) && u.pathname.toLowerCase().startsWith("/l/")) return `A ${BRAND.displayName} short link can't point to another one.`;
  return null;
}

/** The blocked list lives in the database (add rows in Supabase to block a domain). It is small, so each server keeps a copy for a minute. */
let blocked: { at: number; domains: Set<string> } | null = null;

async function blockedDomains(): Promise<Set<string>> {
  if (blocked && Date.now() - blocked.at < 60_000) return blocked.domains;
  const { data } = await createAdmin().from("blocked_domains").select("domain").limit(5000);
  blocked = { at: Date.now(), domains: new Set((data ?? []).map((r) => String(r.domain).toLowerCase())) };
  return blocked.domains;
}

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
export async function assertDestination(raw: string, opts: { email?: boolean } = {}): Promise<string | null> {
  const msg = checkDestination(raw, opts);
  if (msg) return msg;
  if (/^mailto:/i.test(raw.trim())) return null;
  if (await isBlockedDomain(raw)) return "That website has been blocked on Rink because it was used for harm.";
  return null;
}
