import { CODE_COUNT, hashCandidates, hashCode, makeCodes } from "@/lib/backup-codes";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/** Where the backup codes live (the `backup_codes` table, server only). Every function is safe to call before migration 0027 is run: it just does nothing. */

/** Throws away this account's codes and makes ten new ones. Returns them: this is the only time they can be seen. */
export async function replaceBackupCodes(userId: string): Promise<string[] | null> {
  if (!hasAdmin()) return null;
  const admin = createAdmin();
  const codes = makeCodes(CODE_COUNT);
  // add the new codes first and only then remove the old ones, so a failed save never leaves someone with none
  const old = await admin.from("backup_codes").select("id").eq("user_id", userId);
  if (old.error) return null;
  const { error } = await admin.from("backup_codes").insert(codes.map((c) => ({ user_id: userId, code_hash: hashCode(userId, c) })));
  if (error) return null;
  const ids = (old.data ?? []).map((r) => r.id);
  if (ids.length) await admin.from("backup_codes").delete().in("id", ids);
  return codes;
}

export async function clearBackupCodes(userId: string) {
  if (!hasAdmin()) return;
  await createAdmin().from("backup_codes").delete().eq("user_id", userId);
}

/** How many unused codes this account has left (0 when it has none, or the table isn't there yet). */
export async function backupCodesLeft(userId: string): Promise<number> {
  if (!hasAdmin()) return 0;
  const { count } = await createAdmin().from("backup_codes").select("id", { count: "exact", head: true }).eq("user_id", userId).is("used_at", null);
  return count ?? 0;
}

/** Uses a code up. True only the first time, for a code that belongs to this account. */
export async function spendBackupCode(userId: string, typed: string): Promise<boolean> {
  if (!hasAdmin()) return false;
  const { data } = await createAdmin().from("backup_codes").update({ used_at: new Date().toISOString() })
    .eq("user_id", userId).in("code_hash", hashCandidates(userId, typed)).is("used_at", null).select("id");
  return (data?.length ?? 0) >= 1;
}
