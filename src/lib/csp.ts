/**
 * Content-Security-Policy ("which addresses a page may load things from"), in one place. Used by next.config.ts.
 *
 * WHAT IS ENFORCED (production, blocks things):
 *   frame-ancestors 'none'  nobody may put Rink in a frame (stops clickjacking)
 *   base-uri 'self'         nobody can change where relative links point
 *   object-src 'none'       no plug-ins (Flash, Java applets and the like)
 *
 * WHAT IS ONLY REPORTED (Content-Security-Policy-Report-Only, blocks nothing, shows a console warning and sends a
 *   short note to /api/csp-report, which writes one line to the Vercel logs: search them for "[csp]"):
 *   the strict policy below: scripts only from Rink, reCAPTCHA and PostHog, NO inline scripts, plus form-action.
 *   Rink still has a few inline scripts (the touch-start line in app/layout.tsx, the JSON-LD blocks, Next.js's own
 *   start-up code), so the strict policy shows warnings for them. That is expected: it is the to-do list for the
 *   day scripts are switched to a per-request nonce (a nonce makes every page render on the server on each visit,
 *   which would slow the static landing pages, so it is a deliberate later step, not done blind).
 *   form-action is not enforced yet because a sign-in or payment form that redirects to Google or Paystack would be
 *   blocked by some browsers if the list were incomplete.
 *
 * Third-party origins in use (checked against the repo): Google reCAPTCHA (google.com, gstatic.com), PostHog (us/eu),
 * Supabase (https + wss), Sentry (its DSN host is added to connect-src only when SENTRY_DSN is a normal https address), YouTube, Spotify, SoundCloud, Apple Music, Vimeo, TikTok embeds.
 */
const prod = process.env.NODE_ENV === "production";

const POSTHOG = "https://us.i.posthog.com https://eu.i.posthog.com https://us-assets.i.posthog.com https://eu-assets.i.posthog.com";
const RECAPTCHA_SCRIPT = "https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/";

function sentryHost(): string {
  try {
    const dsn = process.env.SENTRY_DSN;
    return dsn ? new URL(dsn).origin : "";
  } catch { return ""; }
}

function build(script: string): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    `script-src ${script}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' https:",
    "font-src 'self' data:",
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co ${POSTHOG} https://www.google.com/recaptcha/ ${sentryHost()}`.trim(),
    "frame-src https://www.youtube-nocookie.com https://www.youtube.com https://open.spotify.com https://w.soundcloud.com https://embed.music.apple.com https://player.vimeo.com https://www.tiktok.com https://www.google.com",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** The strict policy: no inline scripts. Report-Only. */
export const STRICT_POLICY = `${build(`'self' ${RECAPTCHA_SCRIPT} ${POSTHOG}${prod ? "" : " 'unsafe-eval'"}`)}; report-uri /api/csp-report`;

/** The parts that are safe to enforce today. */
export const ENFORCED_POLICY = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

/** For the day a nonce is switched on: the same strict policy, with scripts allowed by nonce. */
export function noncePolicy(nonce: string): string {
  return build(`'self' 'nonce-${nonce}' 'strict-dynamic' ${prod ? "" : "'unsafe-eval'"}`.trim());
}
