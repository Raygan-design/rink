import { after } from "next/server";
import { emailShell, esc as escHtml, para } from "@/lib/email-layout";

const TO = process.env.FEEDBACK_TO_EMAIL ?? "support@rinkbio.com";
const FROM = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";
/** Who the automatic "we got it" reply comes from (the domain is already set up in Resend). */
const SUPPORT_FROM = process.env.SUPPORT_FROM_EMAIL ?? "Rink Support <support@rinkbio.com>";
const KIND: Record<string, string> = { idea: "Idea", problem: "Something's wrong", love: "Something they love", other: "Other" };
const esc = escHtml;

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
  const html = emailShell({
    preheader: a.message.slice(0, 90),
    heading: `${kind} from ${who}`,
    body: para(`Screen: ${esc(a.screen ?? "unknown")}${pics ? ` \u00b7 ${pics}` : ""}`, { small: true }) + `<p style="margin:0;font-size:15px;line-height:1.6;color:#14130F;white-space:pre-wrap">${esc(a.message)}</p>`,
  });
  const send = async (body: object, what: string) => {
    try {
      const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) console.error(`[feedback] Resend answered ${res.status} for ${what}`);
    } catch (e) {
      console.error(`[feedback] could not send ${what}`, e);
    }
  };
  // the automatic reply: only ever to the address on the logged-in account, so it can't be pointed at anyone else
  const replyText = `Hi,\n\nThanks for writing. A person on the Rink team will read it. If it needs an answer, we will reply to this email address.\n\nTo add something, just reply to this email.\n\nThe Rink team`;
  const replyHtml = emailShell({
    preheader: "A person on the Rink team will read it.",
    heading: "We got your message",
    body: para("Thanks for writing. A person on the Rink team will read it. If it needs an answer, we will reply to this email address.") + para("To add something, just reply to this email."),
    note: "The Rink team",
    why: "You are getting this because you sent a message from Rink.",
  });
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
function copyToDashForms(a: { from: string | null | undefined; username: string | null; kind: string; message: string; screen: string | null; shots?: { filename: string; content: string }[] }) {
  // a pasted id often carries a space or a line break at the end: trim it, so one stray character can't switch this off
  const id = process.env.DASHFORMS_PROJECT_ID?.trim();
  if (!id) { console.warn("[feedback] DASHFORMS_PROJECT_ID is not set, so the DashForms copy was not sent."); return; }
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) { console.error("[feedback] DASHFORMS_PROJECT_ID does not look like a project id (letters, numbers, - and _ only), so the DashForms copy was not sent."); return; }
  after(async () => {
    try {
      // sent as a form with files (not JSON) so DashForms keeps the real pictures, not just a count
      const form = new FormData();
      form.append("email", a.from ?? "");
      form.append("page", a.username ? `rinkbio.com/${a.username}` : "");
      form.append("kind", KIND[a.kind] ?? "Other");
      form.append("message", a.message);
      form.append("screen", a.screen ?? "");
      for (const s of a.shots ?? []) {
        const ext = s.filename.split(".").pop()?.toLowerCase();
        const type = ext === "jpg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
        form.append("screenshots", new Blob([Buffer.from(s.content, "base64")], { type }), s.filename);
      }
      const res = await fetch(`https://api.dashforms.dev/projects/${id}`, { method: "POST", body: form });
      if (!res.ok) console.error(`[feedback] DashForms answered ${res.status}`);
    } catch (e) {
      console.error("[feedback] could not reach DashForms", e);
    }
  });
}
