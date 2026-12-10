import type { NextConfig } from "next";

const prod = process.env.NODE_ENV === "production";

/**
 * Security headers on every response.
 *
 * - Always: no content sniffing, a short referrer, and the browser features Rink never uses switched off.
 * - Production only: HTTPS only for a year (HSTS) and "nobody may put Rink in a frame" (stops clickjacking:
 *   a hidden Rink page under a fake button). Left off while developing so previews and tests can frame it.
 * - The Report-Only policy below is the full content policy, in "tell me, don't block" mode: it blocks nothing,
 *   it only shows a console warning when a page loads something outside the list. Once a few weeks of normal
 *   use show no warnings, it can be switched to a real Content-Security-Policy.
 *   Embeds it expects: YouTube, Spotify, SoundCloud, Apple Music, Vimeo, TikTok, Google favicons and Supabase.
 */
const POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/${prod ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://us.i.posthog.com https://eu.i.posthog.com https://us-assets.i.posthog.com https://eu-assets.i.posthog.com https://www.google.com/recaptcha/",
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com https://open.spotify.com https://w.soundcloud.com https://embed.music.apple.com https://player.vimeo.com https://www.tiktok.com https://www.google.com",
  "frame-ancestors 'none'",
].join("; ");

/**
 * Search engines must skip every copy of Rink that is not the real rinkbio.com: staging.rinkbio.com and the
 * preview address of every branch. Those send "X-Robots-Tag: noindex, nofollow" (= "don't list this page").
 * The check is Vercel's own label for the build: "preview" (staging and every branch) gets it, "production"
 * (the real site) never does. It does not look at the site address, which on the real site can be set in
 * several ways (see src/lib/brand.ts), so nothing to switch on or off by hand.
 */
const notTheRealSite = process.env.VERCEL_ENV === "preview";

const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  ...(notTheRealSite ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Content-Security-Policy-Report-Only", value: POLICY },
  ...(prod ? [
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    { key: "X-Frame-Options", value: "DENY" },
    // the part of the content policy that is safe to enforce today
    { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  ] : []),
];

const config: NextConfig = {
  // the share-picture fonts are read from disk at run time, so they must be shipped with those routes
  outputFileTracingIncludes: { "/opengraph-image": ["./src/assets/fonts/**"], "/[username]/opengraph-image": ["./src/assets/fonts/**"] },
  reactStrictMode: true,
  poweredByHeader: false,
  // photos are cropped and made smaller in the browser first; this is room to spare
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    // tapping between dashboard tabs reuses a page you opened in the last 30 seconds instead of asking the server again
    // (saving or editing anything still refreshes it straight away)
    staleTimes: { dynamic: 30, static: 180 },
  },
  images: { remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }] },
  async headers() {
    return [{ source: "/:path*", headers }];
  },
};

export default config;
