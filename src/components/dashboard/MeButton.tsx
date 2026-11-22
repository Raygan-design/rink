import { hasSupabase } from "@/lib/supabase/server";
import { requirePage } from "@/lib/session";
import { BRAND } from "@/lib/brand";
import { MeMenu } from "@/components/dashboard/MeMenu";

/**
 * Your picture at the top right on a phone. It opens the account menu (Settings,
 * Notifications, Help and feedback, Log out). Hidden from md up, where the sidebar shows it.
 */
export async function MeButton() {
  if (!hasSupabase()) return null;
  // the same check the screen already did on this request, not a new trip
  const { page } = await requirePage();
  const name = page.display_name || page.username || "?";
  return (
    <MeMenu name={name} address={`${BRAND.host}/${page.username}`} avatar={page.avatar_url ?? null}
      accent={(page.theme as { accent?: string } | null)?.accent ?? "#FF5A36"} support={process.env.SUPPORT_EMAIL || null} />
  );
}
