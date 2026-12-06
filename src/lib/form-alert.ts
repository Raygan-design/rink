import { after } from "next/server";
import { BRAND } from "@/lib/brand";
import { answerText, shownAnswer, type Answer, type Question } from "@/lib/forms";

/**
 * "You got a new answer" email to the owner of a form. It goes to the email the owner logs in with, through
 * Resend, after the visitor's answer is already saved, so it never slows a form down or makes it fail.
 * With no RESEND_API_KEY nothing is sent. Files are never attached: the email only says a file came in.
 */
const FROM = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

export function emailNewAnswer(a: { to: string | null | undefined; formId: string; title: string; questions: Question[]; answers: Record<string, Answer>; total: number }) {
  if (!a.to) return;
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[form alert] RESEND_API_KEY is not set, so no email was sent."); return; }
  const rows = a.questions
    .filter((q) => a.answers[q.id] !== undefined)
    .slice(0, 6)
    .map((q) => ({ label: q.label, value: (q.type === "file" ? "A file was attached" : shownAnswer(q, a.answers[q.id]) || answerText(a.answers[q.id])).slice(0, 240) }));
  const link = `${BRAND.siteUrl}/dashboard/forms/${a.formId}/responses`;
  const subject = `New answer on “${a.title}”`;
  const count = `That makes ${a.total} answer${a.total === 1 ? "" : "s"} so far.`;
  const text = `${subject}\n\n${rows.map((r) => `${r.label}: ${r.value}`).join("\n")}\n\n${count}\nSee it: ${link}\n\nTo stop these emails, turn off "Email me new answers" in the form's Settings.`;
  const list = rows.map((r) => `<p style="margin:0 0 10px;font-size:14px;line-height:1.5"><span style="display:block;font-size:12px;color:#717680">${esc(r.label)}</span>${esc(r.value)}</p>`).join("");
  const html = `<div style="background:#F9FAFB;padding:32px 16px;font-family:Inter,Helvetica,Arial,sans-serif;color:#181D27"><div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E9EAEB;border-radius:20px;padding:32px 28px"><p style="margin:0 0 24px;font-size:22px;font-weight:800;letter-spacing:-0.5px;color:#FF5A36">rink</p><h1 style="margin:0 0 16px;font-size:20px;line-height:1.25">${esc(subject)}</h1>${list}<p style="margin:16px 0 20px;font-size:13px;color:#717680">${count}</p><a href="${link}" style="display:inline-block;background:#181D27;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:12px">See the answer</a><p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#717680">To stop these emails, turn off “Email me new answers” in the form’s Settings.</p></div></div>`;
  after(async () => {
    try {
      const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ from: FROM, to: [a.to], subject, html, text }) });
      if (!res.ok) console.error(`[form alert] Resend answered ${res.status}`);
    } catch (e) {
      console.error("[form alert] could not send", e);
    }
  });
}
