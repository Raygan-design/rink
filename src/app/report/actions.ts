"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { REPORT_REASONS } from "./reasons";

export interface ReportState { ok?: boolean; error?: string }

/** Different people who must report a link before it is paused on its own. */
const PAUSE_AT = 3;
const PER_PERSON_PER_DAY = 5;

/** IPv6 addresses: one home or phone gets a whole /64, so count that block as one person. */
function networkOf(ip: string) {
  if (!ip.includes(":")) return ip;
  return ip.split(":").slice(0, 4).join(":");
}

/** Tell the support inbox about a report. Nothing is sent when the email key or address is missing. */
async function tellSupport(slug: string, reason: string, details: string, paused: boolean) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.SUPPORT_EMAIL;
  if (!key || !to) return;
  const from = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";
  const text = `A short link was reported.\n\nLink: rinkbio.com/l/${slug}\nReason: ${reason}\n${details ? `Details: ${details.slice(0, 300)}\n` : ""}${paused ? "\nIt now has enough reports and has been paused." : ""}`;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json", "User-Agent": "rink-reports/1.0" },
      body: JSON.stringify({ from, to: [to], subject: `${paused ? "Paused: " : "Reported: "}rinkbio.com/l/${slug}`, text }),
    });
  } catch { /* a failed alert must never fail the report */ }
}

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
  // one person = one network address. The browser name is NOT part of it: anyone can change that on every request.
  const reporter = createHash("sha256").update(`report|${networkOf(ip)}`).digest("hex").slice(0, 24);

  const admin = createAdmin();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const { count: mine } = await admin.from("reports").select("id", { count: "exact", head: true }).eq("reporter_hash", reporter).gte("created_at", dayAgo);
  if ((mine ?? 0) >= PER_PERSON_PER_DAY) return { error: "You've sent a lot of reports today. Please try again tomorrow." };

  const { data: link } = await admin.from("links").select("id,active").eq("slug", slug).maybeSingle();
  const { error } = await admin.from("reports").insert({ link_id: link?.id ?? null, slug, reason, details, contact, reporter_hash: reporter });
  if (error) return { error: "Couldn't send that. Please try again." };

  let paused = false;
  // several different people reporting the same link: pause it until someone looks
  if (link?.id) {
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data: rows } = await admin.from("reports").select("reporter_hash").eq("link_id", link.id).gte("created_at", weekAgo);
    const people = new Set((rows ?? []).map((r) => r.reporter_hash as string)).size;
    if (people >= PAUSE_AT && link.active) {
      await admin.from("links").update({ active: false, locked: true, disabled_reason: "reported" }).eq("id", link.id);
      paused = true;
    }
  }
  await tellSupport(slug, reason, details, paused);
  return { ok: true };
}
