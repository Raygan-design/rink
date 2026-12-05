/** The visitor's cookie choice, kept in one small cookie for 12 months. Browser-side only. */
export const CONSENT_COOKIE = "rink_consent";
export const CONSENT_EVENT = "rink-cookie-choice";
export type Consent = "all" | "essential";

export function parseConsent(cookie: string): Consent | null {
  const v = cookie.match(/(?:^|; )rink_consent=([^;]*)/)?.[1];
  return v === "all" || v === "essential" ? v : null;
}

/** Pages where nobody is a visitor (signed-in tools), so the notice stays out of the way. */
export function hidesNotice(path: string): boolean {
  return path === "/dashboard" || path.startsWith("/dashboard/") || path.startsWith("/onboarding") || path.startsWith("/demo");
}
