import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/** Too many wrong codes for this ACCOUNT (not just this address or server): the same for every server. */
export const LOCKED_MESSAGE = "Too many wrong codes. For your safety, please wait 15 minutes and try again.";
const MAX_WRONG = 10;
const WINDOW_MS = 15 * 60_000;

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
