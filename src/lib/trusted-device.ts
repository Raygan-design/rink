/**
 * "Don't ask again on this device" for two-step login.
 *
 * After the right code is typed, this browser gets a signed cookie for 30 days, so the next login
 * from it goes straight in. The cookie is tied to this one account and this one authenticator, so:
 * it is useless on another account, it stops working the moment two-step login is turned off and on
 * again, and logging out removes it. Signed with a key only the server has (never sent anywhere),
 * so it can't be made up. Works in the middleware too (Web Crypto only).
 */
export const TRUST_COOKIE = "rink_2fa";
export const TRUST_DAYS = 30;

const enc = new TextEncoder();
const secret = () => process.env.SUPABASE_SERVICE_ROLE_KEY || "";

async function sign(text: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode("rink-trusted-device:" + secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The cookie value for this account and authenticator. Empty when the server has no key to sign with. */
export async function makeTrust(userId: string, factorId: string, days = TRUST_DAYS): Promise<string> {
  if (!secret()) return "";
  const until = Date.now() + days * 86400_000;
  const body = `${userId}.${factorId}.${until}`;
  return `${body}.${await sign(body)}`;
}

/** True only for an unexpired cookie, signed by us, for this very account and authenticator. */
export async function isTrusted(value: string | undefined, userId: string, factorIds: string[]): Promise<boolean> {
  if (!value || !secret()) return false;
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  const [uid, fid, until, mac] = parts;
  if (uid !== userId || !factorIds.includes(fid) || !(Number(until) > Date.now())) return false;
  const good = await sign(`${uid}.${fid}.${until}`);
  if (good.length !== mac.length) return false;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ mac.charCodeAt(i);
  return diff === 0;
}
