import "server-only";
import { removeFormFiles } from "@/lib/form-files";
import type { createAdmin } from "@/lib/supabase/admin";

/** Removes an account for good: attached form files and pictures first (the database rows go with the account, files do not), then the account. */
export async function purgeAccount(admin: ReturnType<typeof createAdmin>, userId: string): Promise<boolean> {
  try {
    const { data: forms } = await admin.from("forms").select("id").eq("owner", userId);
    for (const f of forms ?? []) await removeFormFiles(admin, f.id as string);
    const mine = await admin.storage.from("avatars").list(userId, { limit: 1000 });
    if (mine.data?.length) await admin.storage.from("avatars").remove(mine.data.map((x) => `${userId}/${x.name}`));
    const shots = await admin.storage.from("feedback").list(userId, { limit: 1000 });
    if (shots.data?.length) await admin.storage.from("feedback").remove(shots.data.map((x) => `${userId}/${x.name}`));
  } catch { return false; }
  const { error } = await admin.auth.admin.deleteUser(userId);
  return !error;
}
