import Link from "next/link";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/**
 * Your picture at the top right on a phone. It opens Settings, which has no
 * tab of its own in the bottom bar. Hidden from md up, where the sidebar shows it.
 */
export async function MeButton() {
  if (!hasSupabase()) return null;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: page } = await supabase.from("pages").select("display_name, username, avatar_url, theme").eq("owner", auth.user.id).maybeSingle();
  if (!page) return null;
  const name = page.display_name || page.username || "?";
  return (
    <Link href="/dashboard/settings" aria-label="Settings and your account" className="shrink-0 md:hidden">
      {page.avatar_url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={page.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
        : <span className="grid h-8 w-8 place-items-center rounded-full text-sm font-bold text-white" style={{ background: (page.theme as { accent?: string } | null)?.accent ?? "#FF5A36" }}>{name.slice(0, 1).toUpperCase()}</span>}
    </Link>
  );
}
