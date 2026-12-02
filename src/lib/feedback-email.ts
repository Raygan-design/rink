import { after } from "next/server";

const TO = process.env.FEEDBACK_TO_EMAIL ?? "support@rinkbio.com";
const FROM = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";
/** Who the automatic "we got it" reply comes from (the domain is already set up in Resend). */
const SUPPORT_FROM = process.env.SUPPORT_FROM_EMAIL ?? "Rink Support <support@rinkbio.com>";
const KIND: Record<string, string> = { idea: "Idea", problem: "Something's wrong", love: "Something they love", other: "Other" };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

/**
 * Sends one feedback message to the support inbox (support@rinkbio.com, or FEEDBACK_TO_EMAIL).
 * Reply goes straight to the person. Sent after the answer is already on its way, and with no
 * RESEND_API_KEY nothing is sent: the message is still saved in the `feedback` table.
 */
export function emailFeedback(a: { from: string | null | undefined; username: string | null; kind: string; message: string; screen: string | null; /** screenshots, attached to the support copy (base64) */ shots?: { filename: string; content: string }[] }) {
  copyToDashForms(a);
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[feedback] RESEND_API_KEY is not set, so the feedback email was not sent."); return; }
  const kind = KIND[a.kind] ?? "Other";
  const who = `${a.from ?? "unknown email"}${a.username ? ` (rinkbio.com/${a.username})` : ""}`;
  const subject = `Rink feedback: ${kind}`;
  const n = a.shots?.length ?? 0;
  const pics = n ? `${n} screenshot${n === 1 ? "" : "s"} attached` : "";
  const text = `${kind} from ${who}\nScreen: ${a.screen ?? "unknown"}${pics ? `\n${pics}` : ""}\n\n${a.message}`;
  const html = `<div style="font-family:Inter,Helvetica,Arial,sans-serif;color:#181D27;max-width:520px"><p style="margin:0 0 4px;font-size:13px;color:#535862">${esc(kind)} from ${esc(who)}</p><p style="margin:0 0 16px;font-size:12px;color:#717680">Screen: ${esc(a.screen ?? "unknown")}${pics ? ` · ${pics}` : ""}</p><p style="margin:0;font-size:15px;line-height:1.55;white-space:pre-wrap">${esc(a.message)}</p></div>`;
  const send = async (body: object, what: string) => {
    try {
      const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) console.error(`[feedback] Resend answered ${res.status} for ${what}`);
    } catch (e) {
      console.error(`[feedback] could not send ${what}`, e);
    }
  };
  // the automatic reply: only ever to the address on the logged-in account, so it can't be pointed at anyone else
  const replyText = `Hi,\n\nThanks for writing to Rink. We got your message and we are looking at it. We will get back to you as soon as we can.\n\nYou can reply to this email if you want to add anything.\n\nThe Rink team`;
  const replyHtml = `<div style="background:#F9FAFB;padding:32px 16px;font-family:Inter,Helvetica,Arial,sans-serif;color:#181D27"><div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E9EAEB;border-radius:20px;padding:32px 28px"><p style="margin:0 0 24px;font-size:22px;font-weight:800;letter-spacing:-0.5px;color:#FF5A36">rink</p><h1 style="margin:0 0 10px;font-size:22px;line-height:1.25">We got your message</h1><p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#535862">Thanks for writing to Rink. We are looking at it and will get back to you as soon as we can.</p><p style="margin:0;font-size:15px;line-height:1.55;color:#535862">You can reply to this email if you want to add anything.</p></div></div>`;
  after(async () => {
    await send({ from: FROM, to: [TO], reply_to: a.from ? [a.from] : undefined, subject, html, text, ...(n ? { attachments: a.shots } : {}) }, "support copy");
    if (a.from) await send({ from: SUPPORT_FROM, to: [a.from], reply_to: [TO], subject: "We got your message", html: replyHtml, text: replyText }, "automatic reply");
  });
}

/**
 * A copy of every message goes to DashForms (https://dashforms.dev), so it also sits in the support
 * project there. The form needs no key: its address is api.dashforms.dev/projects/<id>, and the id is
 * DASHFORMS_PROJECT_ID (set in Vercel). Without it nothing is sent, and the message is still saved
 * in Supabase and emailed.
 */
function copyToDashForms(a: { from: string | null | undefined; username: string | null; kind: string; message: string; screen: string | null; shots?: unknown[] }) {
  const id = process.env.DASHFORMS_PROJECT_ID;
  if (!id || !/^[A-Za-z0-9_-]{6,64}$/.test(id)) return;
  after(async () => {
    try {
      const res = await fetch(`https://api.dashforms.dev/projects/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: a.from ?? "", page: a.username ? `rinkbio.com/${a.username}` : "", kind: KIND[a.kind] ?? "Other", message: a.message, screen: a.screen ?? "", screenshots: a.shots?.length ? `${a.shots.length} (in the email and in Supabase)` : "" }),
      });
      if (!res.ok) console.error(`[feedback] DashForms answered ${res.status}`);
    } catch (e) {
      console.error("[feedback] could not reach DashForms", e);
    }
  });
}
