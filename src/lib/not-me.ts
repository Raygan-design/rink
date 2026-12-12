import "server-only";
import { alertSubject, type AlertKind } from "@/lib/security-alert";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { SUPPORT_ADDRESS } from "@/lib/support";

/** How long the red button's link works. */
export const NOT_ME_DAYS = 7;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface NotMeAlert {
  id: string; userId: string; kind: AlertKind; sentTo: string; newEmail: string | null; createdAt: string; reportedAt: string | null;
}
export type NotMeLookup = { state: "none" } | { state: "expired" } | { state: "ok"; alert: NotMeAlert };

/** Finds the email the red button came from. "none" for anything that is not a real id; "expired" after 7 days. */
export async function findAlert(id: string): Promise<NotMeLookup> {
  if (!UUID.test(id) || !hasAdmin()) return { state: "none" };
  const { data } = await createAdmin().from("security_alerts").select("id,user_id,kind,sent_to,new_email,created_at,reported_at").eq("id", id).maybeSingle();
  if (!data) return { state: "none" };
  if (Date.now() - new Date(data.created_at as string).getTime() > NOT_ME_DAYS * 864e5) return { state: "expired" };
  return { state: "ok", alert: { id: data.id as string, userId: data.user_id as string, kind: data.kind as AlertKind, sentTo: data.sent_to as string, newEmail: (data.new_email as string | null) ?? null, createdAt: data.created_at as string, reportedAt: (data.reported_at as string | null) ?? null } };
}

/**
 * The person confirmed "It wasn't me". Only the FIRST confirmation does anything (the row is marked in one step,
 * so pressing twice, or two tabs, cannot send two reports). It then:
 *  - stops a scheduled account deletion and brings the page back (only for the "will be deleted in 14 days" email), and
 *  - sends our team one email with what happened.
 * Returns false when it was already reported or is not valid.
 */
export async function confirmNotMe(id: string): Promise<boolean> {
  const found = await findAlert(id);
  if (found.state !== "ok") return false;
  const a = found.alert;
  const admin = createAdmin();
  const { data: first } = await admin.from("security_alerts").update({ reported_at: new Date().toISOString() }).eq("id", id).is("reported_at", null).select("id");
  if (!first?.length) return false;
  let stopped = false;
  if (a.kind === "account_deletion_scheduled") {
    // only the request this email was about (made at or before the email): a newer request, made after it, is left alone
    const { data } = await admin.from("pages").update({ delete_requested_at: null }).eq("owner", a.userId).not("delete_requested_at", "is", null).lte("delete_requested_at", a.createdAt).select("owner");
    stopped = !!data?.length;
  }
  const newer = a.kind === "account_deletion_scheduled" && !stopped && (await deletionStillWaiting(a.userId));
  await tellSupport(a, stopped, newer);
  return true;
}

/** True when this account still has a deletion waiting (after "It wasn't me", that can only be a NEWER request than the email). */
export async function deletionStillWaiting(userId: string): Promise<boolean> {
  if (!hasAdmin()) return false;
  const { data } = await createAdmin().from("pages").select("delete_requested_at").eq("owner", userId).not("delete_requested_at", "is", null).limit(1);
  return !!data?.length;
}

async function tellSupport(a: NotMeAlert, stopped: boolean, newer = false) {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[not me] RESEND_API_KEY is not set, so our team was not emailed. The report is saved in security_alerts."); return; }
  let current = "";
  try { current = (await createAdmin().auth.admin.getUserById(a.userId)).data.user?.email ?? ""; } catch { /* leave it blank */ }
  const subject = alertSubject(a.kind);
  const lines = [
    `Someone pressed "It wasn't me" in a security email.`,
    "",
    `Email: ${subject}`,
    `Sent to: ${a.sentTo}`,
    a.newEmail ? `New email in that change: ${a.newEmail}` : null,
    `Account email now: ${current || "(not found)"}`,
    `Account id: ${a.userId}`,
    `Email sent: ${new Date(a.createdAt).toUTCString()}`,
    `Pressed: ${new Date().toUTCString()}`,
    stopped ? "The scheduled deletion was stopped and the page is back." : null,
    newer ? "A NEWER deletion request (made after that email) is still waiting, so it was left in place. Please check this account." : null,
    "",
    "They were not logged in when they pressed it.",
  ].filter((x): x is string => x !== null);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>", to: [process.env.SUPPORT_EMAIL ?? SUPPORT_ADDRESS], subject: `Not me: ${subject}`, text: lines.join("\n") }),
    });
    if (!res.ok) console.error(`[not me] Resend answered ${res.status}`);
  } catch (e) { console.error("[not me] could not email our team", e); }
}
