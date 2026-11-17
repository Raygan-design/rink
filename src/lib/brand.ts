// Working name. Change it here and in package.json when the real name is picked.
export const BRAND = {
  name: "loop",
  tagline: "A link in bio that feels like you.",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100",
};

/** Paths that can never be a username (they are real routes). */
export const RESERVED_USERNAMES = new Set([
  "dashboard", "onboarding", "login", "signup", "forgot-password", "reset-password",
  "auth", "api", "l", "link", "demo", "settings", "admin", "static", "_next",
  "help", "support", "terms", "privacy", "about", "pricing", "blog", "app",
]);

export function pageUrl(username: string, tag?: string) {
  return `${BRAND.siteUrl}/${username}${tag ? `/${tag}` : ""}`;
}
export function shortUrl(slug: string) {
  return `${BRAND.siteUrl}/l/${slug}`;
}
