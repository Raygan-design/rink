/**
 * The server's own key for signing and hashing account things: backup-code hashes, the "don't ask again on this
 * device" cookie and the email-link cookie. Nothing here is ever sent to a browser.
 *
 * It is AUTH_SECRET (set by the owner in Vercel) when present. Before AUTH_SECRET existed these were keyed with
 * SUPABASE_SERVICE_ROLE_KEY, so that key is still ACCEPTED when checking (old backup codes and cookies keep
 * working), but new ones are made with AUTH_SECRET. Rotating the Supabase key then no longer kills anyone's codes.
 * Changing AUTH_SECRET later DOES make every backup code and trusted-device cookie stop working.
 * Works in the middleware too (no Node-only imports).
 */
export function authSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  // live: never quietly sign with the service-role key. Callers treat "" as "no key": they make nothing and refuse.
  if (process.env.NODE_ENV === "production") return "";
  return process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

export const AUTH_SECRET_MISSING = "AUTH_SECRET is not set. Add it in Vercel (a long random text), then try again.";

/** Like authSecret(), but throws a clear error when there is no key, for things that must never be signed with a guessable one. */
export function requireAuthSecret(): string {
  const s = authSecret();
  if (!s) throw new Error(AUTH_SECRET_MISSING);
  return s;
}

/** Every key a signature or hash may have been made with: the current one first, then the older one. */
export function authSecrets(): string[] {
  const list = [process.env.AUTH_SECRET, process.env.SUPABASE_SERVICE_ROLE_KEY].filter((s): s is string => !!s);
  return [...new Set(list)];
}
