import { notFound } from "next/navigation";
import { FormEditor } from "@/components/forms/FormEditor";
import { FormPage } from "@/components/forms/FormTabs";
import { DEMO_FORM } from "@/lib/demo-forms";
import { DEFAULT_THEME } from "@/lib/types";

/** Local only: the form builder with a sample form. Nothing saves here. */
export default async function DemoFormBuilder({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { tab } = await searchParams;
  const on = tab === "look" ? "look" : tab === "share" ? "share" : "questions";
  return (
    <FormPage demo id={DEMO_FORM.id} slug={DEMO_FORM.slug} title={DEMO_FORM.title} on={on} unread={3} wide>
      <FormEditor demo form={DEMO_FORM} tab={on} theme={DEFAULT_THEME} owner={{ name: "Zuri Bloom", username: "zuribloom", avatar: null }} siteUrl="https://rinkbio.com" />
    </FormPage>
  );
}
