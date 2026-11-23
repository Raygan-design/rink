"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { verifyPassword } from "@/lib/password";
import { isBlockedDomain } from "@/lib/safe-url";
import { countsAsVisit, logClick, requestMeta } from "@/lib/track";
import { isOwnVisit } from "@/lib/visitor";
import type { LinkRow } from "@/lib/types";

export async function unlockLink(formData: FormData) {
  const slug = String(formData.get("slug") ?? "").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const tag = String(formData.get("tag") ?? "") || null;
  const via = String(formData.get("via") ?? "") || null;
  const src = String(formData.get("src") ?? "") || null;
  if (!hasAdmin() || !slug) redirect("/link/not-found");

  const { data } = await createAdmin().from("links").select("*").eq("slug", slug).maybeSingle();
  const link = data as LinkRow | null;
  if (!link) redirect("/link/not-found");
  // the same checks as the plain redirect, so a password can't open a paused, expired or blocked link
  if (link.locked) redirect(`/link/${link.disabled_reason === "reported" ? "reported" : "paused"}`);
  if (!link.active) redirect("/link/paused");
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) redirect("/link/expired");
  if (await isBlockedDomain(link.destination)) redirect("/link/blocked");
  if (!link.password_hash || !verifyPassword(password, link.password_hash)) {
    redirect(`/link/locked/${slug}?error=1${tag ? `&t=${encodeURIComponent(tag)}` : ""}${via ? `&s=${encodeURIComponent(via)}` : ""}${src ? `&r=${encodeURIComponent(src)}` : ""}`);
  }
  const h = await headers();
  if (countsAsVisit(h, "POST") && !(await isOwnVisit(link.owner))) await logClick(link.id, requestMeta(h, tag, via, src), link.owner);
  redirect(link.destination);
}
