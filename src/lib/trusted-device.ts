import { authSecret, authSecrets } from "@/lib/auth-secret";

/**
 * "Don't ask again on this device" for two-step login.
 *
 * After the right code is typed, this browser gets a signed cookie for 30 days, so the next login
 * from it goes straight in. The cookie is tied to this one account and this one authenticator, so:
 * it is useless on another account, it stops working the moment two-step login is turned off and on
 * again. Logging out keeps it (it is the device that is trusted, not the login). Signed with a key only the server has (never sent anywhere),
 * so it can't be made up. Works in the middleware too (Web Crypto only).
 *
 * Each cookie also carries when it was made. The account keeps a "trust epoch" (app_metadata.trust_epoch,
 * which only the server can write): a password change or reset, or "Forget trusted devices" in Settings,
 * moves it to now, and every cookie made before that stops working.
 * Value: `userId.factorId.until_issued.mac` (older cookies have no `_issued` and count as made at 0).
 */
export const TRUST_COOKIE = "rink_2fa";
export const TRUST_DAYS = 30;

const enc = new TextEncoder();

async function sign(text: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode("rink-trusted-device:" + secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

/** The account's trust epoch (ms), 0 when it has never been reset. */
export function trustEpochOf(user: { app_metadata?: Record<string, unknown> | null } | null | undefined): number {
  const v = Number(user?.app_metadata?.trust_epoch ?? 0);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** The cookie value for this account and authenticator. Empty when the server has no key to sign with. */
export async function makeTrust(userId: string, factorId: string, days = TRUST_DAYS, now = Date.now()): Promise<string> {
  const secret = authSecret();
  if (!secret) return "";
  const until = now + days * 86400_000;
  const body = `${userId}.${factorId}.${until}_${now}`;
  return `${body}.${await sign(body, secret)}`;
}

/** True only for an unexpired cookie, signed by us, for this very account and authenticator, made after the account's trust epoch. */
export async function isTrusted(value: string | undefined, userId: string, factorIds: string[], epoch = 0): Promise<boolean> {
  const secrets = authSecrets();
  if (!value || !secrets.length) return false;
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  const [uid, fid, stamp, mac] = parts;
  const [untilText, issuedText = "0"] = stamp.split("_");
  if (uid !== userId || !factorIds.includes(fid) || !(Number(untilText) > Date.now())) return false;
  if (epoch > 0 && !(Number(issuedText) >= epoch)) return false;
  for (const s of secrets) if (same(await sign(`${uid}.${fid}.${stamp}`, s), mac)) return true;
  return false;
}
