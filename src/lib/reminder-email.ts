import { BRAND } from "@/lib/brand";
import { button, emailShell, esc, para } from "@/lib/email-layout";
import { stopLink } from "@/lib/stop-token";
import { reminderWords, type ReminderKey } from "@/lib/reminders";

const FROM_ADDRESS = (process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>").match(/<([^>]+)>/)?.[1] ?? "dev@rinkbio.com";

/**
 * One automatic reminder, emailed to the owner's client. It names the owner, gives the amount and due date and a
 * button to the invoice (which has the ways to pay). The owner's own login email is never in it: there is no reply-to.
 * Returns true when Resend took it. Without RESEND_API_KEY nothing is sent.
 */
type Reminder = { to: string; key: ReminderKey; owner: string; clientName: string; number: string; amount: string; due: string; days: number; slug: string };

/** The words and look of one reminder. Also used by the email preview page. */
export function reminderEmail(a: Reminder): { subject: string; html: string; text: string } {
  const words = reminderWords(a.key, { who: a.owner, number: a.number, amount: a.amount, due: a.due, days: a.days });
  const link = `${BRAND.siteUrl}/i/${a.slug}`;
  const stop = stopLink(BRAND.siteUrl, a.slug);
  const hi = a.clientName ? `Hi ${a.clientName},` : "Hi,";
  const tail = `This reminder was sent for ${a.owner} through Rink. If you've already paid, thank you, and you can ignore it.`;
  const text = `${hi}\n\n${words.lead}\n\nSee the invoice and how to pay: ${link}\n\n${tail}${stop ? `\nStop reminders for this invoice: ${stop}` : ""}`;
  const html = emailShell({
    preheader: words.lead,
    body: para(esc(hi), { muted: false }) + para(esc(words.lead)) + button("See the invoice and pay", link),
    note: esc(tail),
    why: `${esc(a.owner)} asked Rink to send you this reminder about invoice ${esc(a.number)}.${stop ? ` <a href="${stop}" style="color:#717680">Stop reminders for this invoice</a>.` : ""}`,
  });
  return { subject: words.subject, html, text };
}

export async function sendReminderEmail(a: Reminder): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[invoice reminder] RESEND_API_KEY is not set, so nothing was sent."); return false; }
  const mail = reminderEmail(a);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: `${a.owner.replace(/[<>"]/g, "")} via Rink <${FROM_ADDRESS}>`, to: [a.to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!res.ok) console.error(`[invoice reminder] Resend answered ${res.status}`);
    return res.ok;
  } catch (e) {
    console.error("[invoice reminder] could not send", e);
    return false;
  }
}
