"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { verifyPassword } from "@/lib/password";
import { linkBlockedState } from "@/lib/link-open";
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
  // the same checks as the plain redirect (one shared helper): paused, reported, expired, blocked, unsafe, account being deleted
  const state = await linkBlockedState(createAdmin(), link);
  if (state) redirect(`/link/${state}`);
  const h = await headers();
  const meta = requestMeta(h, tag, via, src, smart);
  const back = (code: number) => `/link/locked/${slug}?error=${code}${tag ? `&t=${encodeURIComponent(tag)}` : ""}${via ? `&s=${encodeURIComponent(via)}` : ""}${src ? `&r=${encodeURIComponent(src)}` : ""}${smart ? `&g=${encodeURIComponent(smart)}` : ""}`;
  // too many wrong guesses from this visitor or network lately: no more tries for a while, even a right one
  const admin = createAdmin();
  const { data: blocked } = await admin.rpc("unlock_blocked", { p_link: link.id, p_visitor: meta.visitor_hash, p_net: meta.net });
  if (blocked === true) redirect(back(2));
  // a very busy hour of wrong guesses only makes the per-visitor limits stricter (migration 0050); say so in the logs
  const { data: pressure } = await admin.rpc("unlock_pressure", { p_link: link.id });
  if (pressure === true) console.error(`[unlock] link ${link.id} is getting a lot of wrong password guesses`);
  if (!link.password_hash || !verifyPassword(password, link.password_hash)) {
    await admin.rpc("unlock_failed", { p_link: link.id, p_visitor: meta.visitor_hash, p_net: meta.net });
    redirect(back(1));
  }
  if (countsAsVisit(h, "POST") && !(await isOwnVisit(link.owner))) await logClick(link.id, meta);
  redirect(link.destination);
}
