import { cache } from "react";
import { withForms } from "@/lib/form-data";
import { isBlockedDomain } from "@/lib/safe-url";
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
  const all = await withForms(admin, (blocks ?? []) as unknown as BlockRow[]);
  // Cards and icons that point straight at a website (no short link in between) skip the redirect's checks, so the
  // blocked-websites list is applied here. It is one small list kept in memory for a minute, so this adds almost nothing.
  const kept: BlockRow[] = [];
  for (const b of all) {
    const to = b.link?.destination ?? b.data?.url;
    if (to && /^https?:\/\//i.test(to.trim()) && (await isBlockedDomain(to.trim()))) continue;
    kept.push(b);
  }
  const socials = [];
  for (const x of (page as PageRow).socials ?? []) {
    if (/^https?:\/\//i.test(x.url ?? "") && (await isBlockedDomain(x.url))) continue;
    socials.push(x);
  }
  return { page: { ...(page as PageRow), socials } as PageRow, blocks: kept };
});
