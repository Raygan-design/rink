import { headers } from "next/headers";
import { after } from "next/server";
import { maskEmail } from "@/lib/mask";
import { BRAND } from "@/lib/brand";
import { callout, dangerButton, emailShell, esc, facts, para } from "@/lib/email-layout";
import { SUPPORT_ADDRESS, supportFromEmail, supportMailto } from "@/lib/support";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/**
 * "Was this you?" emails, for the things that could mean someone else is in an account:
 * the email or password changed, two-step login turned on or off, the account deleted.
 * They go through Resend's API, sent after the answer is already on its way, so they never slow
 * a screen down or break it. With no RESEND_API_KEY set (in Vercel) nothing is sent and the
 * screen works exactly the same. The owner adds that key; it is never kept in the code.
 */
export type AlertKind = "email_changed" | "email_change_started" | "password_changed" | "two_step_on" | "two_step_off" | "account_deleted" | "account_deletion_scheduled" | "phone_added" | "backup_code_used" | "backup_codes_made";

const SUPPORT = process.env.SUPPORT_EMAIL ?? SUPPORT_ADDRESS;
const FROM = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";

/**
 * What else goes in an alert. `to`: for an email change, which of the two addresses this copy goes to.
 * `when`, `device`, `place`: filled in from the request (time, browser and system, rough place from Vercel).
 */
export interface AlertDetail {
  newEmail?: string; to?: "old" | "new"; when?: string; device?: string; place?: string;
  /** who the alert is about; with it (and the database) the email gets the red "It wasn't me" button */
  userId?: string;
  /** the button's link, made when the email is sent (/not-me/<id>) */
  reportUrl?: string;
}

/** The subject line of an alert (the "It wasn't me" page and our team's report use it). */
export const alertSubject = (kind: AlertKind) => WORDS[kind].subject;
/** Which alerts have the red button: all but the last one (the account is already gone) and the copy sent to a NEW address. */
export const hasNotMeButton = (kind: AlertKind, detail: AlertDetail = {}) => kind !== "account_deleted" && !(kind === "email_changed" && detail.to === "new");

const WORDS: Record<AlertKind, { subject: string; line: (d: AlertDetail) => string }> = {
  email_changed: { subject: "Your Rink email was changed", line: (d) => d.to === "new"
    ? "This is now the email you use to log in to Rink."
    : `The email you use to log in to Rink was changed${d.newEmail ? ` to ${maskEmail(d.newEmail)}` : ""}. This address no longer logs in.` },
  email_change_started: { subject: "Someone is changing your Rink email", line: (d) => `Someone started changing the email on your Rink account${d.newEmail ? ` to ${maskEmail(d.newEmail)}` : ""}. Nothing changes until the code we sent to that address is entered.` },
  password_changed: { subject: "Your Rink password was changed", line: () => "The password for your Rink account was just changed." },
  two_step_on: { subject: "Two-step login is on for your Rink account", line: () => "Two-step login is now on. From now on, logging in needs a code from your authenticator app." },
  two_step_off: { subject: "Two-step login was turned off on your Rink account", line: () => "Two-step login is now off. Logging in needs only your password." },
  phone_added: { subject: "A phone number was added to your Rink account", line: () => "A phone number was added to your account. If you forget your password, we can text it a code." },
  backup_code_used: { subject: "A backup code was used to log in to Rink", line: () => "Someone logged in with one of your backup codes instead of the authenticator app. Each backup code works only once." },
  backup_codes_made: { subject: "New backup codes were made for your Rink account", line: () => "New backup codes were made for your account. The old ones no longer work." },
  account_deletion_scheduled: { subject: "Your Rink account will be deleted in 14 days", line: () => "Your account is set to be deleted in 14 days. Your page is hidden now. To keep your account, log in to Rink and press Keep my account." },
  account_deleted: { subject: "Your Rink account was deleted", line: () => "Your account is deleted, with its page, links and history." },
};

/** "Chrome on Android" from a browser's user agent; "" when it can't tell. */
export function deviceWords(ua: string | null | undefined): string {
  const u = ua ?? "";
  if (!u) return "";
  const browser = /Edg\//.test(u) ? "Edge" : /OPR\/|Opera/.test(u) ? "Opera" : /SamsungBrowser/.test(u) ? "Samsung Internet" : /Firefox\//.test(u) ? "Firefox"
    : /Chrome\/|CriOS\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "";
  const system = /Android/.test(u) ? "Android" : /iPhone|iPad|iPod/.test(u) ? "iPhone or iPad" : /Windows/.test(u) ? "Windows" : /Mac OS X|Macintosh/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "";
  return browser && system ? `${browser} on ${system}` : browser || system;
}

/** The words and look of one alert. Also used by the email preview page. */
export function securityAlertEmail(kind: AlertKind, detail: AlertDetail = {}): { subject: string; html: string; text: string } {
  const w = WORDS[kind];
  const line = w.line(detail);
  const gone = kind === "account_deleted";
  const stopping = kind === "account_deletion_scheduled";
  const forNewAddress = kind === "email_changed" && detail.to === "new";
  const oldInbox = kind === "email_changed" && detail.to !== "new";
  const button = !!detail.reportUrl && hasNotMeButton(kind, detail);
  const help = supportFromEmail(w.subject);
  const contact = `<a href="${esc(supportMailto(help.subject, help.body, SUPPORT))}" style="color:inherit;font-weight:600;text-decoration:underline">contact support</a>`;
  // [bold lead, the rest (already-safe html), plain-text rest, the small line under the button]
  let lead = "Wasn't you?", rest: string, plain: string, small: string | null;
  if (gone) {
    lead = "Didn't ask for this?";
    rest = `This cannot be undone, but we want to know how it happened. Please ${contact}.`;
    plain = `This cannot be undone, but we want to know how it happened. Please write to ${SUPPORT}.`;
    small = "If you deleted your account yourself, you don't need to do anything.";
  } else if (forNewAddress) {
    rest = `Please ${contact}.`; plain = `Please write to ${SUPPORT}.`; small = null;
  } else if (button) {
    rest = stopping ? `Press the button and we will stop the deletion and bring your page back. You can also ${contact}.` : `Press the button so we can help you secure your account. You can also ${contact}.`;
    plain = stopping ? "Open the link below and we will stop the deletion and bring your page back." : "Open the link below so we can help you secure your account.";
    small = stopping ? "If this was you, you don't need to press anything. Your account is removed after 14 days." : "If this was you, you don't need to press anything or do anything.";
  } else if (oldInbox) {
    // after an email change the OLD address can no longer get a reset link (it goes to the new one), so it is told to write to us
    rest = `Please ${contact} now and we will help you get your account back. A reset link would now go to the new address, so Forgot password won't help here.`;
    plain = `Please write to ${SUPPORT} now and we will help you get your account back. A reset link would now go to the new address, so Forgot password won't help here.`;
    small = "If this was you, you don't need to do anything.";
  } else {
    rest = `Reset your password now: on the Rink log in page press Forgot password. You can also ${contact}.`;
    plain = `Reset your password now: on the Rink log in page press Forgot password. Then write to ${SUPPORT}.`;
    small = "If this was you, you don't need to do anything.";
  }
  const rows = [
    detail.when ? { label: "When", value: detail.when } : null,
    detail.device ? { label: "Device", value: detail.device } : null,
    detail.place ? { label: "Roughly where", value: detail.place } : null,
  ].filter((r): r is { label: string; value: string } => !!r);
  const html = emailShell({
    why: "You are getting this because it is about your Rink account.",
    preheader: line,
    heading: w.subject,
    body: para(esc(line), { muted: false }) + (rows.length ? facts(rows) : "") + callout(`<b>${lead}</b> ${rest}`, "alert")
      + (button ? dangerButton("It wasn't me", detail.reportUrl as string) : "")
      + (small ? para(esc(small), { muted: false }) : ""),
  });
  const factsText = rows.map((r) => `${r.label}: ${r.value}`).join("\n");
  const text = `${w.subject}\n\n${line}${factsText ? `\n\n${factsText}` : ""}\n\n${lead} ${plain}${button ? `\n\nIt wasn't me: ${detail.reportUrl}` : ""}${small ? `\n\n${small}` : ""}`;
  return { subject: w.subject, html, text };
}

/** Time, device and rough place of the request that caused the alert (Vercel's own headers; nothing is stored). */
async function requestFacts(): Promise<Pick<AlertDetail, "when" | "device" | "place">> {
  const when = `${new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} (UTC)`;
  try {
    const h = await headers();
    const city = decodeURIComponent(h.get("x-vercel-ip-city") ?? "").slice(0, 60);
    const country = (h.get("x-vercel-ip-country") ?? "").slice(0, 2).toUpperCase();
    let countryName = country;
    try { if (country) countryName = new Intl.DisplayNames(["en"], { type: "region" }).of(country) ?? country; } catch { /* keep the code */ }
    return { when, device: deviceWords(h.get("user-agent")), place: [city, countryName].filter(Boolean).join(", ") };
  } catch {
    return { when };
  }
}

export function sendSecurityAlert(to: string | null | undefined, kind: AlertKind, detail: AlertDetail = {}) {
  if (!to) return;
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn(`[security alert] RESEND_API_KEY is not set, so no email was sent (${kind}).`); return; }
  // read while the request is still here (the email itself goes after the answer)
  const factsP = requestFacts();
  after(async () => {
    try {
      // the red button's link: one row per email, found again by its random id (see 0048)
      let reportUrl: string | undefined;
      if (detail.userId && hasNotMeButton(kind, detail) && hasAdmin()) {
        try {
          const { data } = await createAdmin().from("security_alerts").insert({ user_id: detail.userId, kind, sent_to: to, new_email: detail.newEmail ?? null }).select("id").single();
          if (data?.id) reportUrl = `${BRAND.siteUrl}/not-me/${data.id}`;
        } catch { /* no button this time: the email still says how to reach support */ }
      }
      const mail = securityAlertEmail(kind, { ...(await factsP), ...detail, reportUrl });
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from: FROM, to: [to], reply_to: [SUPPORT], subject: mail.subject, html: mail.html, text: mail.text }),
      });
      if (!res.ok) console.error(`[security alert] Resend answered ${res.status} for ${kind}`);
    } catch (e) {
      console.error("[security alert] could not send", kind, e);
    }
  });
}
