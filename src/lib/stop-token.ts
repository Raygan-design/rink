import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The "Stop these reminders" link in an invoice reminder email carries a token made from the invoice's link name,
 * so only someone who received the email can use it. It is made with CRON_SECRET (never sent anywhere), so there
 * is nothing new to set up. With no secret there is no link.
 */
const make = (slug: string) => { const k = process.env.CRON_SECRET; return k ? createHmac("sha256", k).update(`stop-reminders:${slug}`).digest("hex").slice(0, 32) : null; };

export function stopLink(siteUrl: string, slug: string): string | null {
  const t = make(slug);
  return t ? `${siteUrl}/i/${slug}/stop?t=${t}` : null;
}

export function stopTokenOk(slug: string, token: string): boolean {
  const want = make(slug);
  if (!want || token.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(want));
}
