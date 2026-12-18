import { FormEditor } from "@/components/forms/FormEditor";
import { FormPage } from "@/components/forms/FormTabs";
import { UsageBanner } from "@/components/plan/UsageBanner";
import { demoGate } from "@/lib/demo-gate";
import { DEMO_FORM, DEMO_THEME, demoResponses } from "@/lib/demo-forms";

/**
 * Local only: the form builder with a sample form. Nothing saves here.
 * ?answers=12 pretends the form has 12 answers (the "make a copy instead?" window); ?draft=1&full=1 shows a draft with every slot of the cycle used.
 */
export default async function DemoFormBuilder({ searchParams }: { searchParams: Promise<{ tab?: string; plan?: string; answers?: string; full?: string; draft?: string }> }) {
  const { tab, plan, answers, full, draft } = await searchParams;
  const on = tab === "look" ? "look" : tab === "share" ? "share" : "questions";
  const form = draft === "1" ? { ...DEMO_FORM, status: "draft" as const } : DEMO_FORM;
  return (
    <FormPage demo form={form} on={on} unread={demoResponses().filter((r) => !r.read_at).length}>
      {draft === "1" && full === "1" && <div className="px-4 pt-4 md:px-5"><UsageBanner gate={demoGate("forms", "starter", true)!} /></div>}
      <FormEditor demoAnswers={answers ? Number(answers) : undefined} tab={on} theme={DEMO_THEME} owner={{ name: "Zuri Bloom", username: "zuribloom", avatar: null }} siteUrl="https://rinkbio.com" canQr={plan !== "free"} />
    </FormPage>
  );
}
