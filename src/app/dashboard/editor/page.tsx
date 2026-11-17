import { PageEditor } from "@/components/editor/PageEditor";
import { requirePage } from "@/lib/session";
import type { BlockRow } from "@/lib/types";

export const metadata = { title: "Page" };

export default async function PageEditorRoute({ searchParams }: { searchParams: Promise<{ welcome?: string; mode?: string }> }) {
  const { welcome, mode } = await searchParams;
  const { supabase, page } = await requirePage();
  const { data } = await supabase
    .from("blocks")
    .select("*, link:links(slug,destination,title,clicks(count))")
    .eq("page_id", page.id)
    .order("position");

  const blocks = ((data ?? []) as unknown as (BlockRow & { link: { slug: string; destination: string; title: string; clicks?: { count: number }[] } | null })[]).map((b) => ({
    ...b,
    link: b.link ? { slug: b.link.slug, destination: b.link.destination, title: b.link.title } : null,
    clicks: b.link?.clicks?.[0]?.count ?? 0,
  })) as BlockRow[];

  return (
    <PageEditor
      welcome={Boolean(welcome)}
      initialMode={mode === "design" ? "design" : "content"}
      initialBlocks={blocks}
      initialPage={{
        username: page.username, display_name: page.display_name, bio: page.bio,
        avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [],
      }}
    />
  );
}
