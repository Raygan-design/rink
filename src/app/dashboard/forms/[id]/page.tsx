import { notFound } from "next/navigation";
import { FormEditor } from "@/components/forms/FormEditor";
import { FormPage } from "@/components/forms/FormTabs";
import { BRAND } from "@/lib/brand";
import { loadForm, unreadAnswers } from "@/lib/form-data";
import { requirePage } from "@/lib/session";
import type { Theme } from "@/lib/types";

export const metadata = { title: "Form" };

export default async function FormBuilder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const { supabase, page } = await requirePage();
  const form = await loadForm(supabase, id);
  if (!form) notFound();
  const on = tab === "look" ? "look" : tab === "share" ? "share" : "questions";
  const unread = await unreadAnswers(supabase, form.id);
  return (
    <FormPage id={form.id} slug={form.slug} title={form.title} on={on} unread={unread} wide>
      <FormEditor
        key={form.id}
        form={form}
        tab={on}
        theme={page.theme as Theme}
        owner={{ name: page.display_name || page.username, username: page.username, avatar: page.avatar_url }}
        siteUrl={BRAND.siteUrl}
      />
    </FormPage>
  );
}
