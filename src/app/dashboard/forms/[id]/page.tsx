import { notFound } from "next/navigation";
import { FormEditor } from "@/components/forms/FormEditor";
import { FormPage } from "@/components/forms/FormTabs";
import { BRAND } from "@/lib/brand";
import { loadForm, unreadAnswers } from "@/lib/form-data";
import { planNow } from "@/lib/plan-switch-server";
import { requirePage } from "@/lib/session";
import type { Theme } from "@/lib/types";

export const metadata = { title: "Form" };

export default async function FormBuilder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const { supabase, page, user } = await requirePage();
  const form = await loadForm(supabase, id);
  if (!form) notFound();
  const on = tab === "look" ? "look" : tab === "share" ? "share" : "questions";
  const [{ plan, on: enforced }, unread, onPage] = await Promise.all([
    planNow(supabase, user.id),
    unreadAnswers(supabase, form.id),
    supabase.from("blocks").select("id").eq("kind", "form").eq("data->>form_id", form.id).limit(1),
  ]);
  return (
    <FormPage form={form} on={on} unread={unread}>
      <FormEditor
        key={form.id}
        tab={on}
        theme={page.theme as Theme}
        owner={{ name: page.display_name || page.username, username: page.username, avatar: page.avatar_url }}
        siteUrl={BRAND.siteUrl}
        onPage={(onPage.data ?? []).length > 0}
        // the credit and the QR code are only locked once paid plans are on; while they are off everyone keeps them
        canHideCredit={!enforced || plan !== "free"}
        canQr={!enforced || plan !== "free"}
      />
    </FormPage>
  );
}
