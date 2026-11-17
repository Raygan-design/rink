import { notFound } from "next/navigation";
import { PageEditor } from "@/components/editor/PageEditor";
import { demoBlocks, demoPage } from "@/lib/demo";

/** Local only: the editor with sample cards, for checking layouts without signing in. Saving does nothing here. */
export default function DemoEditor() {
  if (process.env.NODE_ENV === "production") notFound();
  const p = demoPage("bento");
  return (
    <div className="min-h-dvh px-5 pb-28 pt-8 md:px-10 md:pb-12 md:pt-11">
      <PageEditor
        initialBlocks={demoBlocks()}
        initialPage={{ username: p.username, display_name: p.display_name, bio: p.bio, avatar_url: p.avatar_url, layout: p.layout, theme: p.theme, socials: p.socials ?? [] }}
      />
    </div>
  );
}
