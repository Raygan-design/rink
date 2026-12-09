import { daysBetween, paidSoFar, round2, totals, type InvoiceRow, type ReminderLogEntry } from "@/lib/invoices";

/**
 * Automatic reminders to the client, only when the owner switched them on for that invoice.
 * Three emails at most: 3 days before the due date, 3 days after, and 10 days after. Each goes once,
 * and nothing is sent once the invoice is paid, cancelled, or the client has said they paid.
 * If the owner switches it on late, only the latest step that applies is sent (the older ones are skipped, not sent in a pile).
 */
export const REMINDER_STEPS = [
  { key: "before3", offset: -3 },
  { key: "late3", offset: 3 },
  { key: "late10", offset: 10 },
] as const;
export type ReminderKey = (typeof REMINDER_STEPS)[number]["key"];

export interface ReminderPlan { send: ReminderKey; skip: ReminderKey[] }

type Candidate = Pick<InvoiceRow, "status" | "due_date" | "items" | "discount" | "tax_percent" | "deposit_percent" | "payments" | "client_says_paid_at" | "auto_remind"> &
  { discount_percent?: number; reminder_log?: ReminderLogEntry[]; client?: { email?: string | null } | null };

/** What to send today for this invoice, or null for nothing. `today` is a YYYY-MM-DD day. */
export function planReminder(inv: Candidate, today: string): ReminderPlan | null {
  if (!inv.auto_remind || inv.status !== "sent" || !inv.due_date) return null;
  if (inv.client_says_paid_at) return null;
  if (!inv.client?.email?.trim()) return null;
  const left = round2(totals(inv).total - paidSoFar(inv));
  if (left <= 0) return null;
  const done = new Set((inv.reminder_log ?? []).map((e) => e.k));
  const offset = daysBetween(inv.due_date, today);
  // the steps whose day has come, and have not been sent or skipped yet
  const reached = REMINDER_STEPS.filter((s) => !done.has(s.key) && offset >= s.offset);
  // 3 days before only counts up to the due day itself; after that the "before" email would make no sense
  const usable = reached.filter((s) => s.key !== "before3" || offset < 0);
  const last = usable[usable.length - 1];
  if (!last) {
    // a "before" step that is now too late is skipped quietly so it never fires
    return null;
  }
  return { send: last.key, skip: reached.filter((s) => s.key !== last.key).map((s) => s.key) };
}

/** The words of each email. `who` is the owner's name, `to` the client's. */
export function reminderWords(key: ReminderKey, a: { who: string; number: string; amount: string; due: string; days: number }): { subject: string; lead: string } {
  if (key === "before3") return {
    subject: `Reminder: invoice ${a.number} from ${a.who} is due ${a.days <= 1 ? "tomorrow" : `in ${a.days} days`}`,
    lead: `Invoice ${a.number} for ${a.amount} is due on ${a.due}.`,
  };
  if (key === "late10") return {
    subject: `Invoice ${a.number} from ${a.who} is still unpaid`,
    lead: `Invoice ${a.number} for ${a.amount} was due on ${a.due}, ${a.days} days ago, and we still can't see a payment. Please pay it, or tell ${a.who} if something is wrong.`,
  };
  return {
    subject: `Invoice ${a.number} from ${a.who} is overdue`,
    lead: `Invoice ${a.number} for ${a.amount} was due on ${a.due} and we can't see a payment yet.`,
  };
}

/**
 * Version 1: Rink does NOT email anybody's clients on its own. The owner is reminded of unpaid invoices on Home
 * and in Invoices, and sends the reminder themselves with the WhatsApp or Email buttons on the invoice.
 * Flip to true to bring the daily reminder emails back (the code, the cron and the stop page are all still here).
 */
export const CLIENT_REMINDER_EMAILS = false;
