import { headers } from "next/headers";
import { after } from "next/server";
import { maskEmail } from "@/lib/mask";
import { callout, emailShell, esc, facts, para } from "@/lib/email-layout";

/**
 * "Was this you?" emails, for the things that could mean someone else is in an account:
 * the email or password changed, two-step login turned on or off, the account deleted.
 * They go through Resend's API, sent after the answer is already on its way, so they never slow
 * a screen down or break it. With no RESEND_API_KEY set (in Vercel) nothing is sent and the
 * screen works exactly the same. The owner adds that key; it is never kept in the code.
 */
export type AlertKind = "email_changed" | "email_change_started" | "password_changed" | "two_step_on" | "two_step_off" | "account_deleted" | "account_deletion_scheduled" | "phone_added" | "backup_code_used" | "backup_codes_made";

const SUPPORT = process.env.SUPPORT_EMAIL ?? "dev@rinkbio.com";
const FROM = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";

/**
 * What else goes in an alert. `to`: for an email change, which of the two addresses this copy goes to.
 * `when`, `device`, `place`: filled in from the request (time, browser and system, rough place from Vercel).
 */
export interface AlertDetail { newEmail?: string; to?: "old" | "new"; when?: string; device?: string; place?: string }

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
  // after an email change the OLD address can no longer get a reset link (it goes to the new one), so it is told to write to us
  const oldInbox = kind === "email_changed" && detail.to !== "new";
  const wasnt = gone
    ? `If you didn't ask for this, write to us at ${SUPPORT}.`
    : oldInbox
      ? `If this wasn't you, write to us at ${SUPPORT} now and we will help you get your account back. A reset link would now go to the new address, so Forgot password won't help here.`
      : `If this wasn't you, reset your password now: on the Rink log in page press Forgot password. Then write to us at ${SUPPORT}.`;
  const tail = gone ? wasnt : `If this was you, you don't need to do anything. ${wasnt}`;
  const rows = [
    detail.when ? { label: "When", value: detail.when } : null,
    detail.device ? { label: "Device", value: detail.device } : null,
    detail.place ? { label: "Roughly where", value: detail.place } : null,
  ].filter((r): r is { label: string; value: string } => !!r);
  const html = emailShell({
    why: "You are getting this because it is about your Rink account.",
    preheader: line,
    heading: w.subject,
    body: para(esc(line), { muted: false }) + (rows.length ? facts(rows) : "") + callout(`<b>${gone ? "Didn't ask for this?" : "Wasn't you?"}</b> ${esc(wasnt).replace(esc(SUPPORT), `<a href="mailto:${esc(SUPPORT)}" style="color:inherit">${esc(SUPPORT)}</a>`)}`, "alert")
      + (gone ? "" : para("If this was you, you don't need to do anything.", { small: true })),
  });
  const factsText = rows.map((r) => `${r.label}: ${r.value}`).join("\n");
  return { subject: w.subject, html, text: `${w.subject}\n\n${line}${factsText ? `\n\n${factsText}` : ""}\n\n${tail}` };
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
      const mail = securityAlertEmail(kind, { ...(await factsP), ...detail });
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from: FROM, to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
      });
      if (!res.ok) console.error(`[security alert] Resend answered ${res.status} for ${kind}`);
    } catch (e) {
      console.error("[security alert] could not send", kind, e);
    }
  });
}
