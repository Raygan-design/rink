import type { MetadataRoute } from "next";
import { BRAND, RESERVED_USERNAMES } from "@/lib/brand";
import { SITEMAP_PATHS } from "@/lib/seo";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

// rebuilt at most once an hour, so the database is not asked on every crawler visit
export const revalidate = 3600;

const PAGE = 1000;
const MAX = 45_000; // one sitemap file holds at most 50,000 addresses

type Row = { username: string; created_at: string | null };

/** Published pages whose owner has not turned off "Show my page in Google". Before migration 0022 the column does not exist: then every published page counts. */
async function creators(): Promise<Row[]> {
  if (!hasAdmin()) return [];
  const admin = createAdmin();
  const rows: Row[] = [];
  for (let from = 0; from < MAX; from += PAGE) {
    const base = admin.from("pages").select("username,created_at").eq("published", true).is("delete_requested_at", null).order("created_at", { ascending: true }).range(from, from + PAGE - 1);
    let { data, error } = await base.neq("searchable", false);
    if (error) ({ data, error } = await admin.from("pages").select("username,created_at").eq("published", true).order("created_at", { ascending: true }).range(from, from + PAGE - 1));
    if (error || !data) break;
    rows.push(...(data as Row[]));
    if (data.length < PAGE) break;
  }
  return rows.filter((r) => r.username && !RESERVED_USERNAMES.has(r.username));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // staging and previews are not for search engines
  if (process.env.VERCEL_ENV === "preview") return [];
  const site = BRAND.siteUrl;
  const fixed = SITEMAP_PATHS.map((p) => ({ url: p === "/" ? site : `${site}${p}`, changeFrequency: p === "/" ? ("weekly" as const) : ("monthly" as const), priority: p === "/" ? 1 : p === "/shorten" ? 0.8 : 0.3 }));
  const pages = (await creators()).map((r) => ({ url: `${site}/${r.username}`, lastModified: r.created_at ? new Date(r.created_at) : undefined, changeFrequency: "weekly" as const, priority: 0.6 }));
  return [...fixed, ...pages];
}
