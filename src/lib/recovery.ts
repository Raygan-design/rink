import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Setting a new password WITHOUT the old one is only for someone who just came from the reset email link
 * (standard practice). The login's token lists how the person signed in; a reset link shows up as a one-time
 * email code ("otp") that is recent. Anyone else, like a person at an unlocked laptop, has to use
 * Settings, which asks for the current password.
 */
const WINDOW_SECONDS = 30 * 60;

export async function cameFromResetLink(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return false;
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { amr?: { method?: string; timestamp?: number }[] };
    const now = Math.floor(Date.now() / 1000);
    return (payload.amr ?? []).some((a) => (a.method === "otp" || a.method === "recovery") && typeof a.timestamp === "number" && now - a.timestamp <= WINDOW_SECONDS);
  } catch { return false; }
}
