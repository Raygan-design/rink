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

/** Checks that cost nothing and need no database. Returns a message, or null when the address is fine. */
export function checkDestination(raw: string): string | null {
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

/** The blocked list kept in the database (add rows in Supabase to block a domain). */
export async function isBlockedDomain(raw: string): Promise<boolean> {
  if (!hasAdmin()) return false;
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/\.$/, "");
    // every parent domain: a.b.example.com → a.b.example.com, b.example.com, example.com
    const parts = host.split(".");
    const candidates = parts.map((_, i) => parts.slice(i).join(".")).filter((d) => d.includes("."));
    const { data } = await createAdmin().from("blocked_domains").select("domain").in("domain", candidates).limit(1);
    return !!data?.length;
  } catch {
    return false;
  }
}

/** Both checks together, for anything that saves a destination. */
export async function assertDestination(raw: string): Promise<string | null> {
  const msg = checkDestination(raw);
  if (msg) return msg;
  if (await isBlockedDomain(raw)) return "That website has been blocked on Rink because it was used for harm.";
  return null;
}
