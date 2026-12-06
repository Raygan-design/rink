import { BRAND } from "@/lib/brand";
import { reminderWords, type ReminderKey } from "@/lib/reminders";

const FROM_ADDRESS = (process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>").match(/<([^>]+)>/)?.[1] ?? "dev@rinkbio.com";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

/**
 * One automatic reminder, emailed to the owner's client. It names the owner, gives the amount and due date and a
 * button to the invoice (which has the ways to pay). The owner's own login email is never in it: there is no reply-to.
 * Returns true when Resend took it. Without RESEND_API_KEY nothing is sent.
 */
export async function sendReminderEmail(a: { to: string; key: ReminderKey; owner: string; clientName: string; number: string; amount: string; due: string; days: number; slug: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[invoice reminder] RESEND_API_KEY is not set, so nothing was sent."); return false; }
  const words = reminderWords(a.key, { who: a.owner, number: a.number, amount: a.amount, due: a.due, days: a.days });
  const link = `${BRAND.siteUrl}/i/${a.slug}`;
  const hi = a.clientName ? `Hi ${a.clientName},` : "Hi,";
  const tail = `This reminder was sent for ${a.owner} through Rink. If you've already paid, thank you, and you can ignore it.`;
  const text = `${hi}\n\n${words.lead}\n\nSee the invoice and how to pay: ${link}\n\n${tail}`;
  const html = `<div style="background:#F9FAFB;padding:32px 16px;font-family:Inter,Helvetica,Arial,sans-serif;color:#181D27"><div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E9EAEB;border-radius:20px;padding:32px 28px"><p style="margin:0 0 24px;font-size:22px;font-weight:800;letter-spacing:-0.5px;color:#FF5A36">rink</p><p style="margin:0 0 12px;font-size:15px;line-height:1.55">${esc(hi)}</p><p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#535862">${esc(words.lead)}</p><a href="${link}" style="display:inline-block;background:#181D27;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:12px">See the invoice and pay</a><p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#717680">${esc(tail)}</p></div></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: `${a.owner.replace(/[<>"]/g, "")} via Rink <${FROM_ADDRESS}>`, to: [a.to], subject: words.subject, html, text }),
    });
    if (!res.ok) console.error(`[invoice reminder] Resend answered ${res.status}`);
    return res.ok;
  } catch (e) {
    console.error("[invoice reminder] could not send", e);
    return false;
  }
}
