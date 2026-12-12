/**
 * Google reCAPTCHA v3 for the free link shortener on the landing page (no account, so nobody to hold to account).
 * It is invisible: the page asks Google for a token when someone presses Shorten, and the server asks Google
 * how human the visit looked (0 to 1).
 *
 * Needs two keys from google.com/recaptcha/admin (type "reCAPTCHA v3", domain rinkbio.com):
 *   NEXT_PUBLIC_RECAPTCHA_SITE_KEY  (public, goes to the page)
 *   RECAPTCHA_SECRET_KEY            (secret, server only)
 * Without the secret key nothing is checked, so the shortener keeps working exactly as before.
 * If Google itself is slow or down, people are let through (the 10-a-day limit and the blocked-address
 * checks still apply), except for anonymous creation in production (`strict`), which is refused until Google answers.
 * A missing secret key in production logs a loud warning once per server start.
 */
const TIMEOUT_MS = 2500;
/** Below this score the visit looks like a script. Google suggests 0.5; 0.3 keeps slow phones and VPN users out of trouble. */
export const MIN_SCORE = 0.3;

export type CaptchaResult = { ok: true; skipped?: boolean } | { ok: false; reason: "missing" | "failed" | "low" | "unavailable" };

let warned = false;
/** One loud line per server start in production, so a missing key shows up in the logs (and Sentry) instead of passing silently. */
function warnNoKey() {
  if (warned || process.env.NODE_ENV !== "production") return;
  warned = true;
  console.error("[recaptcha] WARNING: RECAPTCHA_SECRET_KEY is not set in production. Bots are NOT being checked on the free shortener and public forms.");
}

/**
 * `strict` is for places with no account to hold to account (the free shortener): in production, if Google cannot be
 * reached or answers with an error, the request is refused ("unavailable") instead of let through. Elsewhere, and
 * in development, a Google problem never blocks a real person.
 */
export async function verifyCaptcha(token: string | undefined | null, action: string, ip?: string, opts: { strict?: boolean } = {}): Promise<CaptchaResult> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) { warnNoKey(); return { ok: true, skipped: true }; }
  const closed = !!opts.strict && process.env.NODE_ENV === "production";
  const unavailable: CaptchaResult = closed ? { ok: false, reason: "unavailable" } : { ok: true, skipped: true };
  const t = String(token ?? "");
  if (!t || t.length > 4000) return { ok: false, reason: "missing" };
  try {
    const body = new URLSearchParams({ secret, response: t });
    if (ip && ip !== "0.0.0.0") body.set("remoteip", ip);
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) { console.error("[recaptcha] lookup failed:", res.status); return unavailable; }
    const j = (await res.json()) as { success?: boolean; score?: number; action?: string; "error-codes"?: string[] };
    if (!j.success) {
      // a key that Google refuses (wrong secret, wrong domain) is our mistake, not the visitor's: let them through and log it
      const codes = j["error-codes"] ?? [];
      if (codes.some((c) => c === "invalid-input-secret" || c === "missing-input-secret" || c === "bad-request")) {
        console.error("[recaptcha] keys problem:", codes.join(","));
        return unavailable;
      }
      return { ok: false, reason: "failed" };
    }
    if (j.action && j.action !== action) return { ok: false, reason: "failed" };
    if (typeof j.score === "number" && j.score < MIN_SCORE) return { ok: false, reason: "low" };
    return { ok: true };
  } catch (e) {
    console.error("[recaptcha] lookup error:", e instanceof Error ? e.message : e);
    return unavailable;
  }
}
