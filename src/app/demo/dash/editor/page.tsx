import { notFound } from "next/navigation";
import { PageEditor } from "@/components/editor/PageEditor";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { demoBlocks, demoPage } from "@/lib/demo";
import { demoNotes } from "@/lib/demo-dash";

/** Local only: the editor with sample cards, for checking the editor without signing in. Saving does nothing here. */
export default async function DemoEditor({ searchParams }: { searchParams: Promise<{ mode?: string; add?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { mode, add } = await searchParams;
  const p = demoPage("list");
  const blocks = demoBlocks();
  return (
    <>
      <PageEditor
        backHref="/demo/dash/page"
        initialAdd={add && add.length < 2000 ? add : undefined}
        initialBlocks={blocks}
        initialMode={mode === "smart" || mode === "design" ? mode : "content"}
        ruleCap={1}
        barEnd={<NotificationBell notes={demoNotes()} newCount={3} />}
        suggestion={{ source: "TikTok", pct: 62 }}
        initialRules={[{ id: "demo1", enabled: true, when: [{ t: "source", v: "Instagram" }], then: [{ t: "greeting", v: "Hey Instagram fam 👋" }, { t: "pin", v: blocks[blocks.length - 1].id }] }]}
        initialPage={{ username: p.username, display_name: p.display_name, bio: p.bio, avatar_url: p.avatar_url, layout: p.layout, theme: p.theme, socials: p.socials ?? [] }}
      />
    </>
  );
}
