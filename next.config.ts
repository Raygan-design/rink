import type { NextConfig } from "next";
import { ENFORCED_POLICY, STRICT_POLICY } from "./src/lib/csp";

const prod = process.env.NODE_ENV === "production";

/**
 * Security headers on every response (the pattern "/:path*" below covers pages, /api routes and static files).
 *
 * - Always: no content sniffing, a short referrer, and the browser features Rink never uses switched off.
 * - Production only: HTTPS only for two years incl. subdomains (HSTS), "nobody may put Rink in a frame" (clickjacking),
 *   and the enforced part of the content policy. What is enforced and what is only reported is explained in
 *   src/lib/csp.ts.
 * - Cross-Origin-Opener-Policy same-origin-allow-popups: other sites cannot get a handle on a Rink window. Google
 *   sign-in is a full-page redirect (not a popup), so it is not affected; popups that Rink opens itself still work.
 * - HSTS "preload" is NOT added: submitting rinkbio.com to the browsers' preload list is hard to undo and covers every
 *   subdomain, so that is the owner's decision (hstspreload.org). The header already meets its requirements except the flag.
 */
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
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), serial=(), magnetometer=(), gyroscope=(), accelerometer=(), interest-cohort=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Content-Security-Policy-Report-Only", value: STRICT_POLICY },
  ...(prod ? [
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Frame-Options", value: "DENY" },
    // the part of the content policy that is safe to enforce today (see src/lib/csp.ts)
    { key: "Content-Security-Policy", value: ENFORCED_POLICY },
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
