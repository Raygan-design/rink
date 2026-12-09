/**
 * One look for every email Rink sends (security alerts, new answers, invoice reminders, feedback replies).
 * Plain tables and inline styles, so it reads the same in Gmail, Outlook, Apple Mail and on a phone.
 * The three account emails Supabase sends (supabase/email-templates/*.html) copy this look by hand,
 * because they are pasted into the Supabase dashboard and cannot import this file.
 */
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

const INK = "#181D27", MUTED = "#535862", FAINT = "#717680", LINE = "#E9EAEB", APP = "#F9FAFB", ACCENT = "#FF5A36", SOFT = "#FFF1EC";
const FONT = "Inter,Helvetica,Arial,sans-serif";

/** A paragraph. `html` must already be safe (escape any visitor or user text with esc()). */
export const para = (html: string, o: { muted?: boolean; small?: boolean } = {}) =>
  `<p style="margin:0 0 16px;font-size:${o.small ? 13 : 15}px;line-height:1.6;color:${o.small ? FAINT : o.muted === false ? INK : MUTED}">${html}</p>`;

/** The big six-digit code box. */
export const codeBox = (code: string) =>
  `<p style="margin:0 0 20px;text-align:center;font-size:34px;font-weight:800;letter-spacing:10px;color:${INK};background:${APP};border:1px solid ${LINE};border-radius:14px;padding:18px 0">${esc(code)}</p>`;

/** A highlighted note. "alert" for "if this wasn't you", "info" for gentle context. */
export const callout = (html: string, tone: "alert" | "info" = "info") => {
  const c = tone === "alert" ? { bg: "#FFFAEB", bd: "#FEDF89", fg: "#93370D" } : { bg: SOFT, bd: "#FFD9CC", fg: "#7A2E1A" };
  return `<p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:${c.fg};background:${c.bg};border:1px solid ${c.bd};border-radius:12px;padding:12px 14px">${html}</p>`;
};

/** Small labelled lines (a form answer, an invoice). */
export const facts = (rows: { label: string; value: string }[]) =>
  `<table role="presentation" width="100%" style="margin:0 0 18px;border-collapse:collapse">${rows.map((r) => `<tr><td style="padding:10px 0;border-top:1px solid ${LINE}"><span style="display:block;font-size:12px;color:${FAINT}">${esc(r.label)}</span><span style="display:block;margin-top:2px;font-size:15px;line-height:1.5;color:${INK}">${esc(r.value)}</span></td></tr>`).join("")}</table>`;

export const button = (label: string, href: string) =>
  `<p style="margin:4px 0 20px"><a href="${esc(href)}" style="display:inline-block;background:${ACCENT};color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:13px 22px;border-radius:12px">${esc(label)}</a></p>`;

/**
 * The whole email. `preheader` is the grey preview line shown beside the subject in an inbox.
 * `note` is the small print under the card's content (already-safe html).
 */
export function emailShell(o: { preheader?: string; heading?: string; body: string; note?: string }): string {
  const pre = o.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${APP}">${esc(o.preheader)}</div>` : "";
  const h = o.heading ? `<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;letter-spacing:-0.3px;color:${INK}">${esc(o.heading)}</h1>` : "";
  const note = o.note ? `<p style="margin:8px 0 0;font-size:12px;line-height:1.55;color:${FAINT}">${o.note}</p>` : "";
  return `<div style="background:${APP};margin:0;padding:0;font-family:${FONT};color:${INK}">${pre}<table role="presentation" width="100%" style="background:${APP};border-collapse:collapse"><tr><td align="center" style="padding:32px 16px">`
    + `<table role="presentation" width="100%" style="max-width:520px;border-collapse:collapse">`
    + `<tr><td style="padding:0 6px 14px"><span style="font-size:26px;font-weight:800;letter-spacing:-0.8px;color:${ACCENT}">rink</span></td></tr>`
    + `<tr><td style="background:#FFFFFF;border:1px solid ${LINE};border-top:4px solid ${ACCENT};border-radius:20px;padding:30px 28px">${h}${o.body}${note}</td></tr>`
    + `<tr><td align="center" style="padding:18px 8px 0;font-size:12px;line-height:1.6;color:${FAINT}">Rink · <a href="https://rinkbio.com" style="color:${FAINT}">rinkbio.com</a><br>Link in bio, forms and invoices for creators in Africa</td></tr>`
    + `</table></td></tr></table></div>`;
}
