"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { verifyPassword } from "@/lib/password";
import { logClick, requestMeta } from "@/lib/track";
import type { LinkRow } from "@/lib/types";

export async function unlockLink(formData: FormData) {
  const slug = String(formData.get("slug") ?? "").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const tag = String(formData.get("tag") ?? "") || null;
  if (!hasAdmin() || !slug) redirect("/link/not-found");

  const { data } = await createAdmin().from("links").select("*").eq("slug", slug).maybeSingle();
  const link = data as LinkRow | null;
  if (!link) redirect("/link/not-found");
  if (!link.password_hash || !verifyPassword(password, link.password_hash)) {
    redirect(`/link/locked/${slug}?error=1${tag ? `&t=${tag}` : ""}`);
  }
  await logClick(link.id, requestMeta(await headers(), tag));
  redirect(link.destination);
}
