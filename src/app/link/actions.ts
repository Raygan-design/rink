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
  const smart = String(formData.get("smart") ?? "") || null;
  if (!hasAdmin() || !slug) redirect("/link/not-found");

  const { data } = await createAdmin().from("links").select("*").eq("slug", slug).maybeSingle();
  const link = data as LinkRow | null;
  if (!link) redirect("/link/not-found");
  // the same checks as the plain redirect, so a password can't open a paused, expired or blocked link
  if (link.locked) redirect(`/link/${link.disabled_reason === "reported" ? "reported" : "paused"}`);
  if (!link.active) redirect("/link/paused");
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) redirect("/link/expired");
  if (await isBlockedDomain(link.destination)) redirect("/link/blocked");
  const h = await headers();
  const meta = requestMeta(h, tag, via, src, smart);
  const back = (code: number) => `/link/locked/${slug}?error=${code}${tag ? `&t=${encodeURIComponent(tag)}` : ""}${via ? `&s=${encodeURIComponent(via)}` : ""}${src ? `&r=${encodeURIComponent(src)}` : ""}${smart ? `&g=${encodeURIComponent(smart)}` : ""}`;
  // too many wrong guesses from this visitor or network lately: no more tries for a while, even a right one
  const admin = createAdmin();
  const { data: blocked } = await admin.rpc("unlock_blocked", { p_link: link.id, p_visitor: meta.visitor_hash, p_net: meta.net });
  if (blocked === true) redirect(back(2));
  if (!link.password_hash || !verifyPassword(password, link.password_hash)) {
    await admin.rpc("unlock_failed", { p_link: link.id, p_visitor: meta.visitor_hash, p_net: meta.net });
    redirect(back(1));
  }
  if (countsAsVisit(h, "POST") && !(await isOwnVisit(link.owner))) await logClick(link.id, meta, link.owner);
  redirect(link.destination);
}
