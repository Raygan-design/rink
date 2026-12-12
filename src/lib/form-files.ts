import type { SupabaseClient } from "@supabase/supabase-js";
import { FILES_BUCKET } from "@/lib/forms";

/**
 * Removes every file people attached to one form. Files are stored under a folder named after the form,
 * so this lists that folder page by page (however many answers there were) and deletes what it finds.
 * Pass the admin client: the bucket is private.
 */
export async function removeFormFiles(admin: SupabaseClient, formId: string): Promise<number> {
  const bucket = admin.storage.from(FILES_BUCKET);
  let removed = 0;
  // always list from the start: what we delete drops out of the list
  for (let round = 0; round < 100_000; round++) {
    const { data, error } = await bucket.list(formId, { limit: 1000 });
    if (error || !data?.length) break;
    const paths = data.filter((f) => f.name).map((f) => `${formId}/${f.name}`);
    if (!paths.length) break;
    const { error: rmError } = await bucket.remove(paths);
    if (rmError) break;
    removed += paths.length;
    if (data.length < 1000) break;
  }
  return removed;
}
