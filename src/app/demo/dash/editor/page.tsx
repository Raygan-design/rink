import { PageEditor } from "@/components/editor/PageEditor";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { demoBlocks, demoPage } from "@/lib/demo";
import { demoNotes } from "@/lib/demo-dash";
import { demoForms } from "@/lib/demo-forms";
import { demoPlan } from "@/lib/demo-gate";
import { accessFor } from "@/lib/font-access";
import type { BlockRow } from "@/lib/types";

/** Local only: the editor with sample cards, for checking the editor without signing in. Saving does nothing here. */
export default async function DemoEditor({ searchParams }: { searchParams: Promise<{ mode?: string; add?: string; form?: string; plan?: string }> }) {
  const { mode, add, form, plan: planParam } = await searchParams;
  const plan = demoPlan(planParam);
  // ?plan=free|starter shows the locked cards, the locked photo background and the locked Smart rules
  const cardLocks = plan === "free" ? { countdown: "starter", form: "pro" } as const : plan === "starter" ? { form: "pro" } as const : undefined;
  const p = demoPage("list");
  const forms = demoForms().map((f) => ({ id: f.id, title: f.title, slug: f.slug, status: f.status, answers: f.answers, unread: f.unread }));
  // ?form=1: a form card on top, as in Figma G10b ("Contact me")
  const formCard: BlockRow = { id: "demo-form", page_id: "demo", kind: "form", size: "w", position: 0, data: { form_id: forms[0]?.id ?? "", title: "Contact me", subtitle: "Tell me what you need", button: "Send me a message" }, link_id: null, visible: true, starts_at: null, ends_at: null, link: null, form: forms[0] ? { id: forms[0].id, title: forms[0].title, slug: forms[0].slug, status: forms[0].status } as BlockRow["form"] : null };
  const blocks = form ? [formCard, ...demoBlocks()] : demoBlocks();
  return (
    <>
      <PageEditor
        backHref="/demo/dash/page"
        initialAdd={add && add.length < 2000 ? add : undefined}
        initialBlocks={blocks}
        forms={forms}
        initialMode={mode === "smart" || mode === "design" ? mode : "content"}
        ruleCap={plan === "free" || plan === "starter" ? 0 : 1}
        cardLocks={cardLocks}
        photoBgLocked={plan === "free"}
        fontAccess={plan ? accessFor(plan, true) : null}
        billing={plan ? { country: null, sub: null, methods: [], receipts: [], testMode: false, email: "" } : undefined}
        barEnd={<NotificationBell notes={demoNotes()} newCount={3} />}
        suggestion={{ source: "TikTok", pct: 62 }}
        initialRules={[{ id: "demo1", enabled: true, when: [{ t: "source", v: "Instagram" }], then: [{ t: "greeting", v: "Hey Instagram fam 👋" }, { t: "pin", v: blocks[blocks.length - 1].id }], ...(plan === "free" || plan === "starter" ? { paused_by_plan: true } : {}) }]}
        initialPage={{ username: p.username, display_name: p.display_name, bio: p.bio, avatar_url: p.avatar_url, layout: p.layout, theme: p.theme, socials: p.socials ?? [] }}
      />
    </>
  );
}
