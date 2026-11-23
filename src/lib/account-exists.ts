import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/**
 * Does an account use this email? true / false, or null when we can't tell (then callers say nothing special).
 * Fast path: the email_has_account() database function (migration 0011). Until that is run, it looks through the
 * account list directly, which is fine while there are under a few thousand accounts.
 */
export async function accountExists(email: string): Promise<boolean | null> {
  if (!hasAdmin()) return null;
  const admin = createAdmin();
  const asked = await admin.rpc("email_has_account", { p_email: email });
  if (!asked.error && typeof asked.data === "boolean") return asked.data;
  const want = email.trim().toLowerCase();
  for (let page = 1; page <= 5; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return null;
    if (data.users.some((u) => (u.email ?? "").toLowerCase() === want)) return true;
    if (data.users.length < 1000) return false;
  }
  return null; // too many accounts to scan: run migration 0011
}
