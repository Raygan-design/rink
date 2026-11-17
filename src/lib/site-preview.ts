import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { checkDestination } from "@/lib/safe-url";

/**
 * Finds the picture a website offers for sharing (its og:image), so a link card can show it.
 * This fetches an address someone typed in, so it is strict: public web addresses only,
 * every redirect is checked again, a short time limit, and a small download limit.
 */

const MAX_HTML = 400_000;
const TIMEOUT_MS = 4000;
const MAX_HOPS = 3;

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fe80") || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("::ffff:");
}

/** True when the address is a normal public web page we are willing to fetch. */
async function allowed(url: URL): Promise<boolean> {
  if (checkDestination(url.href)) return false;
  if (url.port && url.port !== "80" && url.port !== "443") return false;
  try {
    // a name that doesn't resolve can hang for a long time, so give the lookup its own short limit
    const addrs = await Promise.race([
      lookup(url.hostname, { all: true }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("dns timeout")), 2000)),
    ]);
    return addrs.length > 0 && addrs.every((a) => !privateIp(a.address));
  } catch {
    return false;
  }
}

async function fetchHtml(start: string): Promise<{ html: string; url: URL } | null> {
  let url: URL;
  try { url = new URL(start); } catch { return null; }
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (!(await allowed(url))) return null;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        redirect: "manual", signal: ctl.signal,
        headers: { "user-agent": "Mozilla/5.0 (compatible; RinkPreviewBot/1.0; +https://rinkbio.com)", accept: "text/html,application/xhtml+xml" },
      });
      if (res.status >= 300 && res.status < 400) {
        const next = res.headers.get("location");
        if (!next) return null;
        url = new URL(next, url);
        continue;
      }
      if (!res.ok || !/text\/html|application\/xhtml/i.test(res.headers.get("content-type") ?? "") || !res.body) return null;
      // read only the start of the page: the tags we want live in <head>
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (size < MAX_HTML) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        chunks.push(value); size += value.length;
      }
      reader.cancel().catch(() => {});
      return { html: Buffer.concat(chunks).toString("utf8"), url };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

function metaContent(html: string, keys: string[]): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const key of keys) {
    for (const tag of tags) {
      const name = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
      if (name !== key) continue;
      const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1];
      if (content?.trim()) return decode(content.trim());
    }
  }
  return null;
}

/** The website's share picture as a full https address, or null when it has none. */
export async function findSitePreview(address: string): Promise<string | null> {
  const page = await fetchHtml(address);
  if (!page) return null;
  const head = page.html.slice(0, MAX_HTML);
  let found = metaContent(head, ["og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"]);
  if (!found) found = head.match(/<link\b[^>]*rel\s*=\s*["']image_src["'][^>]*href\s*=\s*["']([^"']+)["']/i)?.[1] ?? null;
  if (!found) return null;
  try {
    const abs = new URL(decode(found), page.url);
    if (abs.protocol !== "https:" || abs.href.length > 600 || abs.username || abs.password) return null;
    return abs.href;
  } catch {
    return null;
  }
}
