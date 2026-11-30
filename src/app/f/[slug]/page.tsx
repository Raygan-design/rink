import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FormFill } from "@/components/forms/FormFill";
import { BRAND } from "@/lib/brand";
import { FORM_SELECT, shapeForm, SLUG_OK } from "@/lib/forms";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import type { Theme } from "@/lib/types";

export const dynamic = "force-dynamic";

/** The form and its owner's page look, read on the server (visitors have no account). */
const load = cache(async (slug: string) => {
  if (!hasAdmin() || !SLUG_OK.test(slug)) return null;
  const admin = createAdmin();
  const { data } = await admin.from("forms").select(FORM_SELECT).eq("slug", slug).maybeSingle();
  if (!data) return null;
  const form = shapeForm(data as Record<string, unknown>);
  const { data: page } = await admin.from("pages").select("username,display_name,avatar_url,theme").eq("owner", form.owner).maybeSingle();
  if (!page) return null;
  return { form, page };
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

/** The link someone opens to fill in a form. No account needed. */
export default async function PublicForm({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await load(slug);
  if (!found) notFound();
  const { form, page } = found;
  return (
    <FormFill
      slug={form.slug}
      theme={page.theme as Theme}
      owner={{ name: page.display_name || page.username, username: page.username, avatar: page.avatar_url }}
      form={{ title: form.title, description: form.description, questions: form.questions, status: form.status, look: form.look, button_label: form.button_label, thank_you: form.thank_you, closed_message: form.closed_message }}
    />
  );
}
