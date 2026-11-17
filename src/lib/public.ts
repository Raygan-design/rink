import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import type { BlockRow, PageRow } from "@/lib/types";

export async function loadPublicPage(username: string) {
  if (!hasAdmin()) return null;
  const admin = createAdmin();
  const { data: page } = await admin
    .from("pages").select("*").eq("username", username.toLowerCase()).eq("published", true).maybeSingle();
  if (!page) return null;
  const { data: blocks } = await admin
    .from("blocks").select("*, link:links(slug,destination,title)")
    .eq("page_id", page.id).eq("visible", true).order("position");
  return { page: page as PageRow, blocks: (blocks ?? []) as unknown as BlockRow[] };
}
