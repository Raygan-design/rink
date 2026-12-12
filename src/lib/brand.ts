/** The address used in links, QR codes and emails. Production always uses the real domain. */
function siteUrl() {
  const set = process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.NODE_ENV === "production") return !set || set.includes("vercel.app") ? "https://rinkbio.com" : set;
  return set ?? "http://localhost:3100";
}

// Product name. Domain: rinkbio.com (shown in addresses; real links use NEXT_PUBLIC_SITE_URL).
export const BRAND = {
  /** the lowercase wordmark */
  name: "rink",
  /** the name inside sentences */
  displayName: "Rink",
  host: "rinkbio.com",
  tagline: "One link for everything you do",
  siteUrl: siteUrl(),
};

/** Paths that can never be a username (they are real routes). */
export const RESERVED_USERNAMES = new Set([
  "dashboard", "onboarding", "login", "signup", "forgot-password", "reset-password",
  "auth", "api", "l", "link", "i", "f", "form", "forms", "invoice", "invoices", "demo", "settings", "admin", "static", "_next",
  "help", "support", "terms", "privacy", "about", "pricing", "blog", "app",
  "report", "shorten", "welcome", "rink", "rinkbio", "www", "robots.txt", "sitemap.xml", "favicon.ico", "sitemap", "robots", "favicon", "icon", "opengraph-image", "manifest", "manifest.webmanifest",
  // the made-up person in every example on the site (src/app/zuribloom)
  "zuribloom",
  // looks official, or could be used to impersonate Rink
  "administrator", "official", "staff", "team", "moderator", "mod", "root", "system", "owner", "abuse", "safety", "trust", "verified", "hello", "info", "press", "legal", "payments", "noreply", "no-reply", "postmaster", "webmaster", "mail", "email", "jobs", "careers", "docs", "developers", "feedback", "explore", "discover", "search", "trending", "public", "assets", "cdn", "images", "media", "upload", "uploads", "download", "downloads", "staging", "rinkapp", "rinkhq", "rinkteam", "rinkofficial", "rinksupport", "rinkadmin", "rink-team", "rink-support", "rink-official", "linkinbio",
  // real routes and common words
  "not-me", "check-email", "illustrations", "email-logo", "icon-192", "icon-512", "icon.svg", "global-error", "not-found", "apple-icon", "logout", "signout", "verify", "account", "billing", "contact", "status", "security", "home", "index", "null", "undefined", "pages", "page", "p", "u", "me",
]);

export function pageUrl(username: string, tag?: string) {
  return `${BRAND.siteUrl}/${username}${tag ? `/${tag}` : ""}`;
}
export function shortUrl(slug: string) {
  return `${BRAND.siteUrl}/l/${slug}`;
}
