import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FormFill } from "@/components/forms/FormFill";
import { BRAND } from "@/lib/brand";
import { FORM_SELECT, pastCloseDay, shapeForm, SLUG_OK } from "@/lib/forms";
import { getPlan } from "@/lib/plan-limits";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient, hasSupabase } from "@/lib/supabase/server";
import type { Theme } from "@/lib/types";

export const dynamic = "force-dynamic";

/** The form and its owner's page look, read on the server (visitors have no account). */
const load = cache(async (slug: string) => {
  if (!hasAdmin() || !SLUG_OK.test(slug)) return null;
  const admin = createAdmin();
  const { data } = await admin.from("forms").select(FORM_SELECT).eq("slug", slug).maybeSingle();
  if (!data) return null;
  const form = shapeForm(data as Record<string, unknown>);
  const { data: page } = await admin.from("pages").select("username,display_name,avatar_url,theme,delete_requested_at").eq("owner", form.owner).maybeSingle();
  if (!page || page.delete_requested_at) return null; // an account waiting to be deleted shows nothing
  const { count } = form.max_answers ? await admin.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", form.id) : { count: 0 };
  const plan = await getPlan(admin, form.owner);
  return { form, page, answers: count ?? 0, plan };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const found = await load(slug);
  if (!found) return { title: "Form not found", robots: { index: false } };
  const { form, page } = found;
  const who = page.display_name || page.username;
  const description = form.description || `A form from ${who}.`;
  return {
    title: form.title,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: "website", title: form.title, description, siteName: BRAND.displayName, url: `${BRAND.siteUrl}/f/${form.slug}` },
    twitter: { card: "summary", title: form.title, description },
  };
}

/** The link someone opens to fill in a form. No account needed. ?preview=1 lets its owner see it as if it were open. */
export default async function PublicForm({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> }) {
  const [{ slug }, { preview }] = await Promise.all([params, searchParams]);
  const found = await load(slug);
  if (!found) notFound();
  const { form, page, answers, plan } = found;
  let owner = false;
  if (preview === "1" && hasSupabase()) {
    const { data } = await (await createClient()).auth.getUser();
    owner = data.user?.id === form.owner;
  }
  const taking = form.status === "open" && !pastCloseDay(form.close_on) && !(form.max_answers && answers >= form.max_answers);
  // one answer for each person: this browser already sent it, so show the thank-you again instead of an empty form
  const alreadySent = form.one_per_person && !owner && Boolean((await cookies()).get(`rink_sent_${String(form.id).slice(0, 8)}`));
  return (
    <FormFill
      slug={form.slug}
      forceState={alreadySent ? "done" : undefined}
      preview={owner}
      theme={page.theme as Theme}
      owner={{ name: page.display_name || page.username, username: page.username, avatar: page.avatar_url }}
      form={{ title: form.title, description: form.description, questions: form.questions, status: taking || owner ? "open" : "closed", look: plan === "free" ? { ...form.look, credit: true } : form.look, button_label: form.button_label, thank_you: form.thank_you, closed_message: form.closed_message, one_per_person: form.one_per_person }}
    />
  );
}
