import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * True when this account has asked to be deleted and is in its 14-day wait. During the wait nothing of theirs
 * should work for the public: not the page, short links, forms, invoice links, or reminder emails to their clients.
 * A failed lookup counts as "no", so a database hiccup never takes a good link down.
 */
export async function isPendingDeletion(admin: SupabaseClient, owner: string | null | undefined): Promise<boolean> {
  if (!owner) return false;
  const { data } = await admin.from("pages").select("delete_requested_at").eq("owner", owner).maybeSingle();
  return !!data?.delete_requested_at;
}
