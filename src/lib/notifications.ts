import { invoiceHref, listRows } from "@/lib/invoice-summary";
import { shownStatus, todayISO, type InvoiceRow } from "@/lib/invoices";

export type NoteTone = "paid" | "overdue" | "due" | "seen" | "warn" | "info";

/** One line in the notifications panel. Worked out from what is already in the database. */
export interface Note {
  id: string;
  tone: NoteTone;
  title: string;
  meta: string;
  /** when it happened, so we can say what is new and sort newest first */
  at: string;
  href: string;
  /** the one thing to do about it */
  action?: string;
}

const days = (from: string, to: string) =>
  Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);

/**
 * Invoice notifications, newest first. One per invoice: the thing that most
 * needs them is the only thing worth saying.
 */
export function invoiceNotes(invoices: InvoiceRow[], today = todayISO()): Note[] {
  const rows = new Map(listRows(invoices, today).map((r) => [r.id, r]));
  const out: Note[] = [];
  for (const inv of invoices) {
    const r = rows.get(inv.id);
    if (!r) continue;
    const who = r.client || "Your client";
    const status = shownStatus(inv, today);

    if (inv.client_says_paid_at && inv.status === "sent") {
      out.push({
        id: `says-paid-${inv.id}`, tone: "paid", at: inv.client_says_paid_at,
        title: `${who} says they paid ${r.number}`,
        meta: `${r.amount} · waiting for you to confirm`,
        href: r.href, action: "Confirm payment",
      });
      continue;
    }
    if (status === "overdue" && inv.due_date) {
      const late = Math.max(1, days(inv.due_date, today));
      out.push({
        id: `overdue-${inv.id}`, tone: "overdue", at: inv.due_date,
        title: `${r.number} is ${late} ${late === 1 ? "day" : "days"} overdue`,
        meta: `${who} · ${r.amount}`, href: r.href, action: "Send a reminder",
      });
      continue;
    }
    if (status === "sent" && inv.due_date) {
      const left = days(today, inv.due_date);
      if (left >= 0 && left <= 2) {
        out.push({
          id: `due-${inv.id}`, tone: "due", at: inv.due_date,
          title: `${r.number} is due ${left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`}`,
          meta: `${who} · ${r.amount}`, href: r.href, action: "Send a reminder",
        });
        continue;
      }
    }
    if (inv.first_seen_at && inv.status === "sent") {
      out.push({
        id: `seen-${inv.id}`, tone: "seen", at: inv.first_seen_at,
        title: `${who} opened ${r.number}`,
        meta: `${r.amount} · not paid yet`, href: invoiceHref(inv),
      });
    }
  }
  return out;
}

/** Everything sorted the way the panel shows it. */
export const sortNotes = (notes: Note[]) =>
  [...notes].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

export const isNew = (n: Note, seenAt: string) => !seenAt || n.at > seenAt;

/** Cookie holding when they last opened the panel, so we know what is new. */
export const NOTES_SEEN_COOKIE = "rink_notes_seen";
