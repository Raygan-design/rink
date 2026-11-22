import { createClient } from "@supabase/supabase-js";
import { BRAND } from "@/lib/brand";

/**
 * A Supabase client just for sending account emails (confirm sign-up, reset
 * password, change email) whose links work in ANY browser or app.
 *
 * The normal client sends "same browser only" links: they carry a code that
 * can only be swapped for a login in the browser that asked for it. Opened
 * from Gmail on a phone (its own little browser) they failed, so changing an
 * email or resetting a password looked broken. Links sent from this client
 * bring the login with them instead, and /auth/done finishes the job in
 * whichever browser opens them. It keeps nothing between requests.
 */
export function linkClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Where an email link lands. It goes through /auth/callback (already on
 * Supabase's list of allowed addresses), which passes it on to /auth/done.
 */
export const linkTo = (next: string) => `${BRAND.siteUrl}/auth/callback?next=${encodeURIComponent(next)}`;
