import { after } from "next/server";

const TO = process.env.FEEDBACK_TO_EMAIL ?? "support@rinkbio.com";
const FROM = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";
const KIND: Record<string, string> = { idea: "Idea", problem: "Something's wrong", love: "Something they love", other: "Other" };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

/**
 * Sends one feedback message to the support inbox (support@rinkbio.com, or FEEDBACK_TO_EMAIL).
 * Reply goes straight to the person. Sent after the answer is already on its way, and with no
 * RESEND_API_KEY nothing is sent: the message is still saved in the `feedback` table.
 */
export function emailFeedback(a: { from: string | null | undefined; username: string | null; kind: string; message: string; screen: string | null }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[feedback] RESEND_API_KEY is not set, so the feedback email was not sent."); return; }
  const kind = KIND[a.kind] ?? "Other";
  const who = `${a.from ?? "unknown email"}${a.username ? ` (rinkbio.com/${a.username})` : ""}`;
  const subject = `Rink feedback: ${kind}`;
  const text = `${kind} from ${who}\nScreen: ${a.screen ?? "unknown"}\n\n${a.message}`;
  const html = `<div style="font-family:Inter,Helvetica,Arial,sans-serif;color:#181D27;max-width:520px"><p style="margin:0 0 4px;font-size:13px;color:#535862">${esc(kind)} from ${esc(who)}</p><p style="margin:0 0 16px;font-size:12px;color:#717680">Screen: ${esc(a.screen ?? "unknown")}</p><p style="margin:0;font-size:15px;line-height:1.55;white-space:pre-wrap">${esc(a.message)}</p></div>`;
  after(async () => {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from: FROM, to: [TO], reply_to: a.from ? [a.from] : undefined, subject, html, text }),
      });
      if (!res.ok) console.error(`[feedback] Resend answered ${res.status}`);
    } catch (e) {
      console.error("[feedback] could not send", e);
    }
  });
}
