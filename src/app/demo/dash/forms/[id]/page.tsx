import { notFound } from "next/navigation";
import { FormEditor } from "@/components/forms/FormEditor";
import { FormPage } from "@/components/forms/FormTabs";
import { DEMO_FORM, DEMO_THEME, demoResponses } from "@/lib/demo-forms";

/** Local only: the form builder with a sample form. Nothing saves here. */
export default async function DemoFormBuilder({ searchParams }: { searchParams: Promise<{ tab?: string; free?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { tab, free } = await searchParams;
  const on = tab === "look" ? "look" : tab === "share" ? "share" : "questions";
  return (
    <FormPage demo form={DEMO_FORM} on={on} unread={demoResponses().filter((r) => !r.read_at).length}>
      <FormEditor tab={on} theme={DEMO_THEME} owner={{ name: "Zuri Bloom", username: "zuribloom", avatar: null }} siteUrl="https://rinkbio.com" canQr={free !== "1"} />
    </FormPage>
  );
}
