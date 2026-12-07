import { createHmac, randomInt } from "node:crypto";

/**
 * Backup codes for two-step login. Ten codes like "K7QX2-M9HPD", each good once. Letters and numbers that
 * can't be mistaken for each other (no 0/O, 1/I/L). Only a keyed hash is stored, so a copy of the table is
 * no use to anyone; the keyed part is the server's secret key. Server only.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_COUNT = 10;

/** One new code, "XXXXX-XXXXX". */
export function makeCode(): string {
  const pick = () => Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${pick()}-${pick()}`;
}

export function makeCodes(n = CODE_COUNT): string[] {
  const set = new Set<string>();
  while (set.size < n) set.add(makeCode());
  return [...set];
}

/** What someone typed → the letters and numbers only, upper case. "k7qx2 m9hpd" → "K7QX2M9HPD". */
export const normalizeCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** True when what was typed could be a backup code (10 letters or numbers once spaces and dashes are gone). */
export const looksLikeBackupCode = (text: string) => normalizeCode(text).length === 10;

export function hashCode(userId: string, text: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || (process.env.NODE_ENV === "production" ? "" : "dev-only");
  // no secret in production: refuse rather than hash with a known word
  if (!secret) throw new Error("backup codes need SUPABASE_SERVICE_ROLE_KEY");
  return createHmac("sha256", `rink-backup-codes:${secret}`).update(`${userId}:${normalizeCode(text)}`).digest("hex");
}
