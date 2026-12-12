/**
 * Google Safe Browsing: is this address known for scams, malware or phishing?
 * Needs SAFE_BROWSING_API_KEY (a free Google Cloud key). Without the key, or if Google is slow or down, isUnsafeByGoogle
 * says "fine" (never blocks real people because of a lookup problem); a failure is logged so it shows up in Sentry, and
 * a missing key in production logs a loud warning once per server start. googleVerdict gives the third answer,
 * "unknown", for callers that must fail closed (anonymous link creation in production).
 * Answers are remembered for 10 minutes so a busy link does not call Google on every tap.
 */
const cache = new Map<string, { at: number; bad: boolean }>();
const TTL_MS = 10 * 60_000;
const TIMEOUT_MS = 1500;

let warned = false;

/** "unknown" = no key, or Google could not answer. Callers that must not let anything through (anonymous creation) treat it as a no. */
export type GoogleVerdict = "safe" | "unsafe" | "unknown";

export async function isUnsafeByGoogle(url: string): Promise<boolean> {
  return (await googleVerdict(url)) === "unsafe";
}

export async function googleVerdict(url: string): Promise<GoogleVerdict> {
  const key = process.env.SAFE_BROWSING_API_KEY;
  if (!/^https?:\/\//i.test(url)) return "safe";
  if (!key) {
    if (!warned && process.env.NODE_ENV === "production") {
      warned = true;
      console.error("[safe browsing] WARNING: SAFE_BROWSING_API_KEY is not set in production. Links are NOT being checked against Google's list of unsafe websites.");
    }
    return "unknown";
  }
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.bad ? "unsafe" : "safe";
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
    if (!res.ok) { console.error("[safe browsing] lookup failed:", res.status); return "unknown"; }
    const json = (await res.json()) as { matches?: unknown[] };
    const bad = Array.isArray(json.matches) && json.matches.length > 0;
    if (cache.size > 2000) cache.clear();
    cache.set(url, { at: Date.now(), bad });
    return bad ? "unsafe" : "safe";
  } catch (e) {
    console.error("[safe browsing] lookup error:", e instanceof Error ? e.message : e);
    return "unknown";
  }
}
