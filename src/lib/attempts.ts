import { createHash } from "node:crypto";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/** Too many wrong codes for this ACCOUNT (not just this address or server): the same for every server. */
export const LOCKED_MESSAGE = "Too many wrong codes. For your safety, please wait 15 minutes and try again. Nothing on your account has changed.";
/** Too many wrong passwords for this account or email. Resetting the password by email still works. */
export const PASSWORD_LOCKED_MESSAGE = "Too many wrong passwords. For your safety, please wait 15 minutes and try again, or use “Forgot password?”.";
const MAX_WRONG = 10;
const WINDOW_MS = 15 * 60_000;

/** A key for people we may not have an account for (a typed email): hashed, so no email is written down. */
export const attemptKey = (kind: string, who: string) => createHash("sha256").update(`${kind}|${who.trim().toLowerCase()}`).digest("hex");

/** True when the account has already had too many wrong codes of this kind lately. Before migration 0035 it says no. */
export async function wrongCodesLocked(userId: string, kind: string): Promise<boolean> {
  if (!hasAdmin()) return false;
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const { count, error } = await createAdmin().from("code_attempts").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", kind).gte("at", since);
  if (error) return false;
  return (count ?? 0) >= MAX_WRONG;
}

/** Writes down one wrong code. Never fails the request. */
export async function noteWrongCode(userId: string, kind: string): Promise<void> {
  if (!hasAdmin()) return;
  try {
    const admin = createAdmin();
    await admin.from("code_attempts").insert({ user_id: userId, kind });
    // tidy up: anything older than a day is no use
    await admin.from("code_attempts").delete().lt("at", new Date(Date.now() - 86_400_000).toISOString());
  } catch { /* a failed note must never block a sign-in */ }
}

export interface Tries {
  /** the limit is already used up: do not even check the code or password */
  locked: boolean;
  /** the code or password was right: give the try back */
  right(): Promise<void>;
  /** the code or password was wrong: make sure it counts */
  wrong(): Promise<void>;
}

/**
 * Counts a try BEFORE it is checked, in one step in the database (migration 0049), so several guesses sent at the same
 * moment cannot all slip under the limit. A right answer gives the try back; a wrong one keeps it.
 * `who` is an account id (a user) or, for people who may have no account, an email (it is hashed).
 * Without migration 0049 it falls back to "check, then write down the wrong ones" (the older, looser way).
 */
export async function takeTry(kind: string, who: { userId?: string; key?: string }, max = MAX_WRONG, windowMs = WINDOW_MS): Promise<Tries> {
  const free: Tries = { locked: false, right: async () => {}, wrong: async () => {} };
  if (!hasAdmin()) return free;
  const key = who.key ? attemptKey(kind, who.key) : null;
  try {
    const admin = createAdmin();
    const { data, error } = await admin.rpc("reserve_attempt", { p_user: who.userId ?? null, p_key: key, p_kind: kind, p_max: max, p_window_seconds: Math.round(windowMs / 1000) });
    if (!error) {
      if (data == null) return { locked: true, right: async () => {}, wrong: async () => {} };
      return {
        locked: false,
        wrong: async () => {},
        right: async () => { try { await createAdmin().from("code_attempts").delete().eq("id", data as number); } catch { /* the try just stays counted */ } },
      };
    }
  } catch { /* use the older way below */ }
  // older way (the function is not there yet)
  if (who.userId) {
    const locked = await wrongCodesLocked(who.userId, kind);
    return { locked, right: async () => {}, wrong: () => noteWrongCode(who.userId!, kind) };
  }
  return free;
}
