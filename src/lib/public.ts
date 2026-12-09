import { cache } from "react";
import { withForms } from "@/lib/form-data";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import type { BlockRow, PageRow } from "@/lib/types";

/** Wrapped in cache(): the title and the page both ask for it on one visit, and now it is only fetched once. */
export const loadPublicPage = cache(async (username: string) => {
  if (!hasAdmin()) return null;
  const admin = createAdmin();
  const { data: page } = await admin
    .from("pages").select("*").eq("username", username.toLowerCase()).eq("published", true).maybeSingle();
  if (!page || page.delete_requested_at) return null; // an account waiting to be deleted shows nothing
  const { data: blocks } = await admin
    .from("blocks").select("*, link:links(slug,destination,title)")
    .eq("page_id", page.id).eq("visible", true).order("position");
  return { page: page as PageRow, blocks: await withForms(admin, (blocks ?? []) as unknown as BlockRow[]) };
});
