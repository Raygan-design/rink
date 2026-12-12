import "server-only";
import { removeFormFiles } from "@/lib/form-files";
import type { createAdmin } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdmin>;

/**
 * Deletes every file in one folder of a storage bucket. The list answers at most 1,000 names at a time, so this lists
 * again and again from the start (what was deleted drops out) until the folder is empty or the time is up.
 * Returns true when the folder is empty, false when it ran out of time or a delete was refused (the account then stays
 * for tomorrow's run instead of leaving files behind).
 */
export async function emptyFolder(admin: Admin, bucket: string, folder: string, deadline: number): Promise<boolean> {
  const store = admin.storage.from(bucket);
  for (;;) {
    if (Date.now() > deadline) return false;
    const { data, error } = await store.list(folder, { limit: 1000 });
    if (error) return false;
    const names = (data ?? []).filter((x) => x.name && x.id).map((x) => `${folder}/${x.name}`);
    if (!names.length) return true;
    const { error: rmError } = await store.remove(names);
    if (rmError) return false;
  }
}

/**
 * Removes an account for good: attached form files and pictures first (the database rows go with the account, files do not), then the account.
 * Stops without deleting the account when the time (`deadline`, a clock time in ms) runs out, so a huge account is finished by the next daily run.
 */
export async function purgeAccount(admin: Admin, userId: string, deadline = Date.now() + 45_000): Promise<boolean> {
  try {
    const { data: forms } = await admin.from("forms").select("id").eq("owner", userId).limit(10_000);
    for (const f of forms ?? []) {
      if (Date.now() > deadline) return false;
      await removeFormFiles(admin, f.id as string);
    }
    if (!(await emptyFolder(admin, "avatars", userId, deadline))) return false;
    if (!(await emptyFolder(admin, "feedback", userId, deadline))) return false;
  } catch { return false; }
  const { error } = await admin.auth.admin.deleteUser(userId);
  return !error;
}
