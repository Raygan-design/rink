/**
 * Google Safe Browsing: is this address known for scams, malware or phishing?
 * Needs SAFE_BROWSING_API_KEY (a free Google Cloud key). Without the key, or if Google is slow or down, it says
 * "fine" (never blocks real people because of a lookup problem); a failure is logged so it shows up in Sentry.
 * Answers are remembered for 10 minutes so a busy link does not call Google on every tap.
 */
const cache = new Map<string, { at: number; bad: boolean }>();
const TTL_MS = 10 * 60_000;
const TIMEOUT_MS = 1500;

export async function isUnsafeByGoogle(url: string): Promise<boolean> {
  const key = process.env.SAFE_BROWSING_API_KEY;
  if (!key || !/^https?:\/\//i.test(url)) return false;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.bad;
  try {
    const res = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        client: { clientId: "rinkbio", clientVersion: "1.0" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: [{ url }],
        },
      }),
    });
    if (!res.ok) { console.error("[safe browsing] lookup failed:", res.status); return false; }
    const json = (await res.json()) as { matches?: unknown[] };
    const bad = Array.isArray(json.matches) && json.matches.length > 0;
    if (cache.size > 2000) cache.clear();
    cache.set(url, { at: Date.now(), bad });
    return bad;
  } catch (e) {
    console.error("[safe browsing] lookup error:", e instanceof Error ? e.message : e);
    return false;
  }
}
