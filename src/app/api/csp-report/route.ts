/**
 * Where browsers send a note when the strict content policy (Report-Only) WOULD have blocked something.
 * Nothing is blocked and nothing is stored: each report becomes one short line in the Vercel logs
 * ("[csp] script-src-elem inline https://rinkbio.com/…") so we can read the list before enforcing the policy.
 * No secrets, no account, no personal data: the page address has its query string cut off first.
 * Size and count are capped so nobody can fill the logs.
 */
export const dynamic = "force-dynamic";

const MAX_BYTES = 8_000;
let seen = 0;
let windowStart = 0;

function clean(v: unknown): string {
  return typeof v === "string" ? v.split("?")[0].split("#")[0].slice(0, 160) : "";
}

export async function POST(req: Request) {
  const now = Date.now();
  if (now - windowStart > 60_000) { windowStart = now; seen = 0; }
  if (++seen > 30) return new Response(null, { status: 204 }); // at most 30 lines a minute per server

  const text = await req.text().catch(() => "");
  if (!text || text.length > MAX_BYTES) return new Response(null, { status: 204 });
  try {
    const body = JSON.parse(text);
    // older browsers send { "csp-report": {...} }; newer ones send a list of { body: {...} }
    const items: Record<string, unknown>[] = Array.isArray(body) ? body.map((r) => r?.body ?? {}) : [body?.["csp-report"] ?? {}];
    for (const r of items.slice(0, 5)) {
      const what = clean(r["effective-directive"] ?? r.effectiveDirective ?? r["violated-directive"]);
      const blocked = clean(r["blocked-uri"] ?? r.blockedURL) || "inline";
      const page = clean(r["document-uri"] ?? r.documentURL);
      console.warn(`[csp] ${what} ${blocked} on ${page}`);
    }
  } catch { /* not a report: ignore */ }
  return new Response(null, { status: 204 });
}
