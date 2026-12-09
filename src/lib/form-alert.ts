import { after } from "next/server";
import { BRAND } from "@/lib/brand";
import { button, emailShell, facts, para } from "@/lib/email-layout";
import { answerText, shownAnswer, type Answer, type Question } from "@/lib/forms";

/**
 * "You got a new answer" email to the owner of a form. It goes to the email the owner logs in with, through
 * Resend, after the visitor's answer is already saved, so it never slows a form down or makes it fail.
 * With no RESEND_API_KEY nothing is sent. Files are never attached: the email only says a file came in.
 */
const FROM = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

type NewAnswer = { to: string | null | undefined; formId: string; title: string; questions: Question[]; answers: Record<string, Answer>; total: number };

/** The words and look of the "new answer" email. Also used by the email preview page. */
export function newAnswerEmail(a: NewAnswer): { subject: string; html: string; text: string } {
  const rows = a.questions
    .filter((q) => a.answers[q.id] !== undefined)
    .slice(0, 6)
    .map((q) => ({ label: q.label, value: (q.type === "file" ? "A file was attached" : shownAnswer(q, a.answers[q.id]) || answerText(a.answers[q.id])).slice(0, 240) }));
  const link = `${BRAND.siteUrl}/dashboard/forms/${a.formId}/responses`;
  const subject = `New answer on \u201c${a.title}\u201d`;
  const count = `That makes ${a.total} answer${a.total === 1 ? "" : "s"} so far.`;
  const text = `${subject}\n\n${rows.map((r) => `${r.label}: ${r.value}`).join("\n")}\n\n${count}\nSee it: ${link}\n\nTo stop these emails, turn off "Email me new answers" in the form's Settings.`;
  const html = emailShell({
    preheader: `Someone answered \u201c${a.title}\u201d. Open Rink to read it.`,
    heading: subject,
    body: facts(rows) + para(count, { small: true }) + button("See the answer", link),
    why: `You are getting this because \u201cEmail me new answers\u201d is on for this form. <a href="${BRAND.siteUrl}/dashboard/forms/${a.formId}?tab=share" style="color:#717680">Turn it off in the form\u2019s Settings</a>.`,
  });
  return { subject, html, text };
}

export function emailNewAnswer(a: { to: string | null | undefined; formId: string; title: string; questions: Question[]; answers: Record<string, Answer>; total: number }) {
  if (!a.to) return;
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[form alert] RESEND_API_KEY is not set, so no email was sent."); return; }
  const { subject, html, text } = newAnswerEmail(a);
  after(async () => {
    try {
      const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ from: FROM, to: [a.to], subject, html, text }) });
      if (!res.ok) console.error(`[form alert] Resend answered ${res.status}`);
    } catch (e) {
      console.error("[form alert] could not send", e);
    }
  });
}
