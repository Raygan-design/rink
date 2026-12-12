"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { KIND_LABEL, kindFrom, REPORT_REASONS, targetFrom, type ReportKind } from "./reasons";

export interface ReportState { ok?: boolean; error?: string }

/** Different people who must report a link before it is paused on its own. */
const PAUSE_AT = 3;
const PER_PERSON_PER_DAY = 5;
const NEW_ACCOUNT_DAYS = 7;

/** IPv6 addresses: one home or phone gets a whole /64, so count that block as one person. */
function networkOf(ip: string) {
  if (!ip.includes(":")) return ip;
  return ip.split(":").slice(0, 4).join(":");
}

/** Tell the support inbox about a report. Nothing is sent when the email key or address is missing. */
async function tellSupport(kind: ReportKind, target: string, reason: string, details: string, status: "paused" | "review" | "reported") {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.SUPPORT_EMAIL;
  if (!key || !to) return;
  const from = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";
  const path = kind === "link" ? `rinkbio.com/l/${target}` : kind === "page" ? `rinkbio.com/${target}` : kind === "form" ? `rinkbio.com/f/${target}` : `rinkbio.com/i/${target}`;
  const note = status === "paused" ? "\nIt now has enough reports (or is a very new or anonymous link) and has been paused."
    : status === "review" ? "\nIt has enough reports to need a look. It was NOT paused automatically (the owner has an established account): please review it." : "";
  const text = `A ${KIND_LABEL[kind].noun} was reported.\n\nWhere: ${path}\nReason: ${reason}\n${details ? `Details: ${details.slice(0, 300)}\n` : ""}${note}`;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json", "User-Agent": "rink-reports/1.0" },
      body: JSON.stringify({ from, to: [to], subject: `${status === "paused" ? "Paused: " : status === "review" ? "Review: " : "Reported: "}${path}`, text }),
    });
  } catch { /* a failed alert must never fail the report */ }
}

/** A brand new account: made in the last week. Its links can be paused by reports; older accounts get a person's review. */
async function isNewAccount(admin: ReturnType<typeof createAdmin>, owner: string | null): Promise<boolean> {
  if (!owner) return true; // made on the free shortener: nobody to answer for it
  try {
    const { data } = await admin.auth.admin.getUserById(owner);
    const made = data.user?.created_at ? new Date(data.user.created_at).getTime() : 0;
    return !!made && Date.now() - made < NEW_ACCOUNT_DAYS * 86_400_000;
  } catch { return false; }
}

export async function reportLink(_: ReportState, formData: FormData): Promise<ReportState> {
  if (String(formData.get("contact_pref") ?? "")) return { ok: true }; // hidden field only bots fill in
  if (!hasAdmin()) return { error: "Reports aren't switched on yet. Please email support instead." };

  const kind = kindFrom(formData.get("kind"));
  const target = targetFrom(kind, String(formData.get("link") ?? "").slice(0, 200));
  if (!target) return { error: `Paste the ${KIND_LABEL[kind].noun} address, like ${KIND_LABEL[kind].placeholder}.` };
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

  const { data: link } = kind === "link" ? await admin.from("links").select("id,active,owner").eq("slug", target).maybeSingle() : { data: null };
  const row: Record<string, unknown> = { link_id: link?.id ?? null, slug: target, reason, details, contact, reporter_hash: reporter, kind, target };
  let { error } = await admin.from("reports").insert(row);
  // migration 0050 not run yet: links still save the old way; other kinds need the new columns
  if (error && /kind|target|column/i.test(error.message)) {
    if (kind !== "link") return { error: "Reports about pages, forms and invoices aren't switched on yet. Please email support instead." };
    ({ error } = await admin.from("reports").insert({ link_id: link?.id ?? null, slug: target, reason, details, contact, reporter_hash: reporter }));
  }
  if (error) return { error: "Couldn't send that. Please try again." };

  let status: "paused" | "review" | "reported" = "reported";
  // Several different people reporting the same short link. A strong signal, but also an easy way to take down
  // someone else's link, so it only pauses on its own for links nobody answers for (no account) or accounts under a week
  // old. For everyone else the reports are kept and the support inbox is told, so a person decides.
  if (link?.id) {
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data: rows } = await admin.from("reports").select("reporter_hash").eq("link_id", link.id).gte("created_at", weekAgo);
    const people = new Set((rows ?? []).map((r) => r.reporter_hash as string)).size;
    if (people >= PAUSE_AT && link.active) {
      if (await isNewAccount(admin, (link.owner as string | null) ?? null)) {
        // locked + reason "reported": the link shows "paused after reports", and the owner (if any) sees the note on their Links screen
        await admin.from("links").update({ active: false, locked: true, disabled_reason: "reported" }).eq("id", link.id);
        status = "paused";
      } else {
        status = "review";
      }
    }
  }
  await tellSupport(kind, target, reason, details, status);
  return { ok: true };
}
