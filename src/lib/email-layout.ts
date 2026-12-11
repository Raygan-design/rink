/**
 * One look for every email Rink sends (security alerts, new answers, invoice reminders, feedback replies).
 * Plain tables and inline styles, so it reads the same in Gmail, Outlook, Apple Mail and on a phone.
 * The three account emails Supabase sends (supabase/email-templates/*.html) copy this look by hand,
 * because they are pasted into the Supabase dashboard and cannot import this file.
 */
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

const INK = "#14130F", MUTED = "#535862", FAINT = "#717680", LINE = "#E9EAEB", APP = "#F5F5F5", ACCENT = "#FF5A36";
const FONT = "Inter,Helvetica,Arial,sans-serif";

/** A paragraph. `html` must already be safe (escape any visitor or user text with esc()). */
export const para = (html: string, o: { muted?: boolean; small?: boolean } = {}) =>
  `<p style="margin:0 0 16px;font-size:${o.small ? 13 : 15}px;line-height:1.6;color:${o.small ? FAINT : o.muted === false ? INK : MUTED}">${html}</p>`;

/** The big six-digit code box. */
export const codeBox = (code: string) =>
  `<p style="margin:0 0 20px;text-align:center;font-size:36px;font-weight:700;letter-spacing:8px;color:${INK};background:${APP};border-radius:12px;padding:20px 0;font-family:ui-monospace,Menlo,Consolas,monospace;-webkit-user-select:all;user-select:all">${esc(code)}</p>`;

/** A highlighted note. "alert" for "if this wasn't you", "info" for gentle context. */
export const callout = (html: string, tone: "alert" | "info" = "info") => {
  const c = tone === "alert" ? { bg: "#FEF3F2", fg: "#912018" } : { bg: APP, fg: INK };
  return `<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:${c.fg};background:${c.bg};border-radius:10px;padding:14px 16px">${html}</p>`;
};

/** Small labelled lines (a form answer, an invoice). */
export const facts = (rows: { label: string; value: string }[]) =>
  `<table role="presentation" width="100%" style="margin:0 0 20px;border-collapse:collapse">${rows.map((r) => `<tr><td style="padding:10px 0;border-top:1px solid ${LINE}"><span style="display:block;font-size:12px;color:${FAINT}">${esc(r.label)}</span><span style="display:block;margin-top:2px;font-size:15px;line-height:1.5;color:${INK}">${esc(r.value)}</span></td></tr>`).join("")}</table>`;

export const button = (label: string, href: string) =>
  `<p style="margin:4px 0 20px"><a href="${esc(href)}" style="display:inline-block;background:${ACCENT};color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:13px 22px;border-radius:10px">${esc(label)}</a></p>`;

/** The red button for "It wasn't me": the one action in a security email that should stand out. */
export const dangerButton = (label: string, href: string) =>
  `<p style="margin:4px 0 20px"><a href="${esc(href)}" style="display:inline-block;background:#C9261A;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:13px 22px;border-radius:10px">${esc(label)}</a></p>`;

/** The Rink tile as a picture (src/app/email-logo.png/route.tsx). Mail apps can't show an SVG, so it is a PNG. */
export const LOGO_URL = "https://rinkbio.com/email-logo.png";

/**
 * The whole email. `preheader` is the grey preview line shown beside the subject in an inbox.
 * `note` is the small print under the content (already-safe html).
 * Plain white page, the logo top left, one hairline above a quiet footer: no card, no coloured bar.
 */
export function emailShell(o: { preheader?: string; heading?: string; body: string; note?: string; /** why this person got it and how to stop it (already-safe html) */ why?: string }): string {
  const pre = o.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#FFFFFF">${esc(o.preheader)}</div>` : "";
  const h = o.heading ? `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.4px;color:${INK}">${esc(o.heading)}</h1>` : "";
  const note = o.note ? `<p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:${FAINT}">${o.note}</p>` : "";
  return `<div style="background:#FFFFFF;margin:0;padding:0;font-family:${FONT};color:${INK}">${pre}<table role="presentation" width="100%" style="border-collapse:collapse"><tr><td align="center" style="padding:36px 20px 40px">`
    + `<table role="presentation" width="100%" style="max-width:520px;border-collapse:collapse">`
    + `<tr><td style="padding:0 0 32px"><a href="https://rinkbio.com" style="text-decoration:none"><table role="presentation" style="border-collapse:collapse"><tr><td style="padding:0 10px 0 0;vertical-align:middle"><img src="${LOGO_URL}" width="36" height="36" alt="Rink" style="display:block;border:0;border-radius:9px"></td><td style="vertical-align:middle;font-size:22px;font-weight:700;letter-spacing:-0.5px;color:${INK}">Rink</td></tr></table></a></td></tr>`
    + `<tr><td>${h}${o.body}${note}</td></tr>`
    + `<tr><td style="padding:28px 0 0"><div style="border-top:1px solid ${LINE};padding-top:16px;font-size:12px;line-height:1.6;color:${FAINT}">${o.why ? `${o.why}<br><br>` : ""}<a href="https://rinkbio.com" style="color:${FAINT}">rinkbio.com</a> · <a href="https://rinkbio.com/privacy" style="color:${FAINT}">Privacy</a> · <a href="https://rinkbio.com/terms" style="color:${FAINT}">Terms</a></div></td></tr>`
    + `</table></td></tr></table></div>`;
}
