import Link from "next/link";
import { hasSupabase } from "@/lib/supabase/server";
import { requirePage } from "@/lib/session";

/**
 * Your picture at the top right on a phone. It opens Settings, which has no
 * tab of its own in the bottom bar. Hidden from md up, where the sidebar shows it.
 */
export async function MeButton() {
  if (!hasSupabase()) return null;
  // the same check the screen already did on this request, not a new trip
  const { page } = await requirePage();
  const name = page.display_name || page.username || "?";
  return (
    <Link href="/dashboard/settings" aria-label="Settings and your account" className="-m-1.5 shrink-0 p-1.5 md:hidden">
      {page.avatar_url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={page.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
        : <span className="grid h-8 w-8 place-items-center rounded-full text-sm font-bold text-white" style={{ background: (page.theme as { accent?: string } | null)?.accent ?? "#FF5A36" }}>{name.slice(0, 1).toUpperCase()}</span>}
    </Link>
  );
}
