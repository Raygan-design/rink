import { BRAND } from "@/lib/brand";
import { button, emailShell, esc, para } from "@/lib/email-layout";

const FROM_ADDRESS = (process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>").match(/<([^>]+)>/)?.[1] ?? "dev@rinkbio.com";

/**
 * Emails about the owner's own Rink plan (never to their clients):
 *  - ends_soon: mobile money plan, 3 days before the end ("Your Pro plan ends on 12 Dec 2026. Renew in Rink.")
 *  - ended:     mobile money plan on the day it ran out (kept for the grace days)
 *  - failed:    a card payment did not go through (we try again on day 1, 3 and 6)
 *  - dropped:   the plan is over and the page is on Free (sent once, when it happens; nothing was deleted)
 * Returns true when Resend took it. Without RESEND_API_KEY nothing is sent (logged once).
 */
export type BillingEmailKind = "ends_soon" | "ended" | "failed" | "dropped";
export interface BillingEmailArgs { kind: BillingEmailKind; plan: string; date: string; keepUntil?: string; amount?: string }

export function billingEmailWords(a: BillingEmailArgs): { subject: string; lead: string } {
  if (a.kind === "ends_soon") return { subject: `Your ${a.plan} plan ends on ${a.date}`, lead: `Your ${a.plan} plan ends on ${a.date}. Renew in Rink.` };
  if (a.kind === "ended") return { subject: `Your ${a.plan} plan ended on ${a.date}`, lead: `Your ${a.plan} plan ended on ${a.date}. Renew in Rink${a.keepUntil ? ` by ${a.keepUntil}` : ""} to keep it.` };
  if (a.kind === "dropped") return { subject: `Your ${a.plan} plan has ended`, lead: `Your ${a.plan} plan has ended. Your page is on Free now. Nothing was deleted: everything you made is still here, and you can renew ${a.plan} any time.` };
  return {
    subject: `Your payment for ${a.plan} didn't go through`,
    lead: `Your payment${a.amount ? ` of ${a.amount}` : ""} for ${a.plan} didn't go through. We'll try again over the next few days.${a.keepUntil ? ` You keep ${a.plan} until ${a.keepUntil}.` : ""} You can also pay another way in Rink.`,
  };
}

export function billingEmail(a: BillingEmailArgs): { subject: string; html: string; text: string } {
  const w = billingEmailWords(a);
  const link = `${BRAND.siteUrl}/dashboard/settings?tab=billing`;
  const text = `${w.lead}\n\nOpen Plan and billing: ${link}`;
  const html = emailShell({
    preheader: w.lead,
    body: para(esc(w.lead), { muted: false }) + button("Open Plan and billing", link),
    why: "You got this because you have a paid Rink plan. It is about your own account.",
  });
  return { subject: w.subject, html, text };
}

export async function sendBillingEmail(to: string, a: BillingEmailArgs): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[billing email] RESEND_API_KEY is not set, so nothing was sent."); return false; }
  const mail = billingEmail(a);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: `Rink <${FROM_ADDRESS}>`, to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!res.ok) console.error(`[billing email] Resend answered ${res.status}`);
    return res.ok;
  } catch (e) {
    console.error("[billing email] could not send", e);
    return false;
  }
}
