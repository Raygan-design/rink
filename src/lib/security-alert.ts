import { after } from "next/server";
import { maskEmail } from "@/lib/mask";
import { callout, emailShell, esc, para } from "@/lib/email-layout";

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

const WORDS: Record<AlertKind, { subject: string; line: (d: { newEmail?: string }) => string }> = {
  email_changed: { subject: "Your Rink email was changed", line: (d) => `The email you use to log in to Rink was changed${d.newEmail ? ` to ${maskEmail(d.newEmail)}` : ""}.` },
  email_change_started: { subject: "Someone asked to change your Rink email", line: (d) => `A change of the email on your Rink account${d.newEmail ? ` to ${maskEmail(d.newEmail)}` : ""} was just started. Nothing changes until a code sent to the new address is typed in.` },
  password_changed: { subject: "Your Rink password was changed", line: () => "The password for your Rink account was just changed." },
  two_step_on: { subject: "Two-step login is on for your Rink account", line: () => "Two-step login was turned on for your Rink account. From now on, logging in needs a code from your authenticator app." },
  two_step_off: { subject: "Two-step login was turned off on your Rink account", line: () => "Two-step login was turned off for your Rink account." },
  phone_added: { subject: "A phone number was added to your Rink account", line: () => "A phone number was added to your Rink account. It can now be used to get a code if you forget your password." },
  backup_code_used: { subject: "A backup code was used to log in to your Rink account", line: () => "Someone logged in to your Rink account with a two-step backup code instead of your authenticator app. Each backup code works once." },
  backup_codes_made: { subject: "New backup codes were made for your Rink account", line: () => "New two-step backup codes were made for your Rink account. The old ones no longer work." },
  account_deletion_scheduled: { subject: "Your Rink account will be deleted in 14 days", line: () => "Someone asked to delete your Rink account. Your page is hidden now, and everything will be removed for good in 14 days. To keep your account, log in to Rink and press Keep my account." },
  account_deleted: { subject: "Your Rink account was deleted", line: () => "Your Rink account, with its page, links and history, was deleted." },
};

/** The words and look of one alert. Also used by the email preview page. */
export function securityAlertEmail(kind: AlertKind, detail: { newEmail?: string } = {}): { subject: string; html: string; text: string } {
  const w = WORDS[kind];
  const line = w.line(detail);
  const tail = `If this was you, you don't need to do anything. If it wasn't, change your password straight away (Log in, then Forgot password) and contact us at ${SUPPORT}.`;
  const html = emailShell({
    preheader: line,
    heading: w.subject,
    body: para(esc(line), { muted: false }) + callout(`<b>Wasn't you?</b> Change your password straight away (Log in, then Forgot password) and write to us at <a href="mailto:${esc(SUPPORT)}" style="color:inherit">${esc(SUPPORT)}</a>.`, "alert") + para("If this was you, you don't need to do anything.", { small: true }),
  });
  return { subject: w.subject, html, text: `${w.subject}\n\n${line}\n\n${tail}` };
}

export function sendSecurityAlert(to: string | null | undefined, kind: AlertKind, detail: { newEmail?: string } = {}) {
  if (!to) return;
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn(`[security alert] RESEND_API_KEY is not set, so no email was sent (${kind}).`); return; }
  const mail = securityAlertEmail(kind, detail);
  after(async () => {
    try {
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
