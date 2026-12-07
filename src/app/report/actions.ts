"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { REPORT_REASONS } from "./reasons";

export interface ReportState { ok?: boolean; error?: string }

/** Different people who must report a link before it is paused on its own. */
const PAUSE_AT = 3;
const PER_PERSON_PER_DAY = 5;

/** "rinkbio.com/l/abc", "https://rinkbio.com/l/abc?t=ig" or just "abc" → "abc" */
function slugFrom(input: string) {
  const v = input.trim().toLowerCase();
  const m = v.match(/\/l\/([a-z0-9_-]{1,40})/);
  if (m) return m[1];
  return /^[a-z0-9_-]{1,40}$/.test(v) ? v : null;
}

export async function reportLink(_: ReportState, formData: FormData): Promise<ReportState> {
  if (String(formData.get("contact_pref") ?? "")) return { ok: true }; // hidden field only bots fill in
  if (!hasAdmin()) return { error: "Reports aren't switched on yet. Please email support instead." };

  const slug = slugFrom(String(formData.get("link") ?? "").slice(0, 200));
  if (!slug) return { error: "Paste the short link, like rinkbio.com/l/abc123." };
  const reason = String(formData.get("reason") ?? "");
  if (!(REPORT_REASONS as readonly string[]).includes(reason)) return { error: "Choose what is wrong with it." };
  const details = String(formData.get("details") ?? "").trim().slice(0, 1000);
  const contact = String(formData.get("contact") ?? "").trim().slice(0, 120) || null;

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "0.0.0.0";
  const reporter = createHash("sha256").update(`report|${ip}|${h.get("user-agent") ?? ""}`).digest("hex").slice(0, 24);

  const admin = createAdmin();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const { count: mine } = await admin.from("reports").select("id", { count: "exact", head: true }).eq("reporter_hash", reporter).gte("created_at", dayAgo);
  if ((mine ?? 0) >= PER_PERSON_PER_DAY) return { error: "You've sent a lot of reports today. Please try again tomorrow." };

  const { data: link } = await admin.from("links").select("id,active").eq("slug", slug).maybeSingle();
  const { error } = await admin.from("reports").insert({ link_id: link?.id ?? null, slug, reason, details, contact, reporter_hash: reporter });
  if (error) return { error: "Couldn't send that. Please try again." };

  // several different people reporting the same link: pause it until someone looks
  if (link?.id) {
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data: rows } = await admin.from("reports").select("reporter_hash").eq("link_id", link.id).gte("created_at", weekAgo);
    const people = new Set((rows ?? []).map((r) => r.reporter_hash as string)).size;
    if (people >= PAUSE_AT && link.active) {
      await admin.from("links").update({ active: false, locked: true, disabled_reason: "reported" }).eq("id", link.id);
    }
  }
  return { ok: true };
}
