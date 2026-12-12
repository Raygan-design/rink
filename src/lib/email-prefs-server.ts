import { createAdmin } from "@/lib/supabase/admin";
import { emailPref, type PrefKey } from "@/lib/email-prefs";

/** The owner's choice for one email kind, read for a background job. Before migration 0054, or on any problem, the default applies. */
export async function ownerWantsEmail(ownerId: string, key: PrefKey): Promise<boolean> {
  try {
    const { data, error } = await createAdmin().from("pages").select("email_prefs").eq("owner", ownerId).maybeSingle();
    if (error) return emailPref(null, key);
    return emailPref((data as { email_prefs?: Record<string, unknown> } | null)?.email_prefs, key);
  } catch {
    return emailPref(null, key);
  }
}
