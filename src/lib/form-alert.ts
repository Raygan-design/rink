import { after } from "next/server";
import { BRAND } from "@/lib/brand";
import { button, emailShell, esc, facts, para } from "@/lib/email-layout";
import { answerText, shownAnswer, type Answer, type Question } from "@/lib/forms";

/**
 * "You got a new answer" email to the owner of a form. It goes to the email the owner logs in with, through
 * Resend, after the visitor's answer is already saved, so it never slows a form down or makes it fail.
 * With no RESEND_API_KEY nothing is sent. Files are never attached: the email only says a file came in.
 */
const FROM = process.env.ALERT_FROM_EMAIL ?? "Rink <dev@rinkbio.com>";
/** Said under the answers: they come from a visitor, so a link or a request in them isn't from Rink. */
export const VISITOR_NOTE = "Written by the person who filled in your form, not by Rink.";
const FILE_LINE = "Includes a file. Open it in your Answers.";

/**
 * Which email an answer sends, from the number of answers to the form in the last hour (this one included):
 * one email each for the first 10, ONE "More answers are coming in" email at the 11th, then none until it calms down.
 */
export function alertKind(recent: number): "answer" | "more" | "none" {
  if (recent <= 10) return "answer";
  return recent === 11 ? "more" : "none";
}

type NewAnswer = { to: string | null | undefined; formId: string; title: string; questions: Question[]; answers: Record<string, Answer>; total: number };

/** The words and look of the "new answer" email. Also used by the email preview page. */
export function newAnswerEmail(a: NewAnswer): { subject: string; html: string; text: string } {
  const rows = a.questions
    .filter((q) => a.answers[q.id] !== undefined)
    .slice(0, 6)
    .map((q) => ({ label: q.label, value: (q.type === "file" ? FILE_LINE : shownAnswer(q, a.answers[q.id]) || answerText(a.answers[q.id])).slice(0, 240) }));
  const link = `${BRAND.siteUrl}/dashboard/forms/${a.formId}/responses`;
  const subject = `New answer on \u201c${a.title}\u201d`;
  const count = `That makes ${a.total} answer${a.total === 1 ? "" : "s"} so far.`;
  const text = `${subject}\n\n${rows.map((r) => `${r.label}: ${r.value}`).join("\n")}\n\n${VISITOR_NOTE}\n${count}\nSee it: ${link}\n\nTo stop these emails, turn off "Email me new answers" in the form's Settings.`;
  const html = emailShell({
    preheader: `Someone answered \u201c${a.title}\u201d. Open Rink to read it.`,
    heading: subject,
    body: facts(rows) + para(esc(VISITOR_NOTE), { small: true }) + para(count, { small: true }) + button("See the answer", link),
    why: `You are getting this because \u201cEmail me new answers\u201d is on for this form. <a href="${BRAND.siteUrl}/dashboard/forms/${a.formId}?tab=share" style="color:#717680">Turn it off in the form\u2019s Settings</a>.`,
  });
  return { subject, html, text };
}

type MoreAnswers = { to: string | null | undefined; formId: string; title: string; total: number };

/** The one email sent when a form gets more than 10 answers in an hour, instead of one email for each. */
export function moreAnswersEmail(a: MoreAnswers): { subject: string; html: string; text: string } {
  const link = `${BRAND.siteUrl}/dashboard/forms/${a.formId}/responses`;
  const subject = `More answers are coming in on \u201c${a.title}\u201d`;
  const line = `Your form got more than 10 answers in the last hour. So your inbox doesn\u2019t fill up, we won\u2019t email you about each one for now. They are all saved in Rink.`;
  const count = `That makes ${a.total} answer${a.total === 1 ? "" : "s"} so far.`;
  const text = `${subject}\n\n${line}\n\n${count}\nSee them: ${link}\n\nTo stop these emails, turn off "Email me new answers" in the form's Settings.`;
  const html = emailShell({
    preheader: `Lots of people are answering \u201c${a.title}\u201d.`,
    heading: subject,
    body: para(esc(line), { muted: false }) + para(count, { small: true }) + button("See the answers", link),
    why: `You are getting this because \u201cEmail me new answers\u201d is on for this form. <a href="${BRAND.siteUrl}/dashboard/forms/${a.formId}?tab=share" style="color:#717680">Turn it off in the form\u2019s Settings</a>.`,
  });
  return { subject, html, text };
}

function send(to: string, m: { subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[form alert] RESEND_API_KEY is not set, so no email was sent."); return; }
  after(async () => {
    try {
      const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ from: FROM, to: [to], subject: m.subject, html: m.html, text: m.text }) });
      if (!res.ok) console.error(`[form alert] Resend answered ${res.status}`);
    } catch (e) {
      console.error("[form alert] could not send", e);
    }
  });
}

export function emailMoreAnswers(a: MoreAnswers) {
  if (a.to) send(a.to, moreAnswersEmail(a));
}

export function emailNewAnswer(a: NewAnswer) {
  if (a.to) send(a.to, newAnswerEmail(a));
}
