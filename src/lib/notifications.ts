import { invoiceHref, listRows } from "@/lib/invoice-summary";
import { shownStatus, todayISO, type InvoiceRow } from "@/lib/invoices";
import { agoWords, fmtNumber, timeAgo } from "@/lib/utils";

/** What kind of thing happened. Decides the little round icon (Figma D1b). */
export type NoteTone = "paid" | "overdue" | "due" | "seen" | "milestone" | "usage" | "reported" | "answer";

/** One line in the notifications panel. Worked out from what is already in the database. */
export interface Note {
  id: string;
  tone: NoteTone;
  title: string;
  meta: string;
  /** when it happened, so we can say what is new and sort newest first */
  at: string;
  /** where the row goes when tapped */
  href: string;
  /** the one thing to do about it; the first button */
  action?: { label: string; href: string; primary?: boolean };
  /** a second, quieter button, e.g. "Open" beside "Confirm payment" */
  second?: { label: string; href: string };
}

const days = (from: string, to: string) =>
  Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);

/**
 * Invoice notifications, newest first. One per invoice: the thing that most
 * needs them is the only thing worth saying. Wording follows Figma D1b.
 */
export function invoiceNotes(invoices: InvoiceRow[], today = todayISO(), base = "/dashboard/invoices"): Note[] {
  const rows = new Map(listRows(invoices, today, base).map((r) => [r.id, r]));
  const out: Note[] = [];
  for (const inv of invoices) {
    const r = rows.get(inv.id);
    if (!r) continue;
    const who = r.client || "Your client";
    const status = shownStatus(inv, today);
    const open = `${base}/${inv.id}`;

    if (inv.client_says_paid_at && inv.status === "sent") {
      out.push({
        id: `says-paid-${inv.id}`, tone: "paid", at: inv.client_says_paid_at,
        title: `${who} says they paid invoice ${r.number}`,
        meta: `${r.amount} · ${agoWords(inv.client_says_paid_at)}`,
        href: open,
        action: { label: "Confirm payment", href: `${open}?record=1`, primary: true },
        second: { label: "Open", href: open },
      });
      continue;
    }
    if (status === "overdue" && inv.due_date) {
      const late = Math.max(1, days(inv.due_date, today));
      out.push({
        id: `overdue-${inv.id}`, tone: "overdue", at: inv.due_date,
        title: `Invoice ${r.number} is ${late} ${late === 1 ? "day" : "days"} overdue`,
        meta: `${who} · ${r.amount}`, href: open, action: { label: "Send reminder", href: open },
      });
      continue;
    }
    if (status === "sent" && inv.due_date) {
      const left = days(today, inv.due_date);
      if (left >= 0 && left <= 2) {
        out.push({
          id: `due-${inv.id}`, tone: "due", at: inv.due_date,
          title: `Invoice ${r.number} is due ${left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`}`,
          meta: `${who} · ${r.amount}`, href: open, action: { label: "Send reminder", href: open },
        });
        continue;
      }
    }
    if (inv.first_seen_at && inv.status === "sent") {
      out.push({
        id: `seen-${inv.id}`, tone: "seen", at: inv.first_seen_at,
        title: `${who} opened your invoice`,
        meta: `${r.number} · seen ${inv.views === 1 ? "once" : `${inv.views} times`}`, href: invoiceHref(inv, base),
      });
    }
  }
  return out;
}

/** A form with answers nobody has opened yet. */
export interface FormUnread { id: string; title: string; unread: number; latest: string }

/** One line per form that has new answers: "3 new answers on Waitlist". Taps open that form's answers. */
export function formNotes(forms: FormUnread[], base = "/dashboard/forms"): Note[] {
  return forms.filter((f) => f.unread > 0).map((f) => ({
    id: `answers-${f.id}-${f.unread}`, tone: "answer" as const, at: f.latest,
    title: f.unread === 1 ? `New answer on ${f.title}` : `${f.unread} new answers on ${f.title}`,
    meta: agoWords(f.latest), href: `${base}/${f.id}/responses`,
    action: { label: "Read", href: `${base}/${f.id}/responses`, primary: true },
  }));
}

/** The view counts worth celebrating. */
export const VIEW_MILESTONES = [100, 500, 1_000, 5_000, 10_000, 50_000, 100_000, 500_000, 1_000_000];

export interface PageFacts {
  /** the biggest milestone passed, and when the view that passed it came in */
  milestone?: { views: number; at: string } | null;
  /** tracked clicks this month against the plan's cap (null = no cap) */
  clicks?: { used: number; cap: number | null; monthStart: string; resets: string } | null;
  /** short links paused after reports */
  reported?: { slug: string; short: string; at: string }[];
  /** "/dashboard", or "/demo/dash" for the sample-data dashboard */
  base?: string;
}

/** Notifications about the page and links, from facts the server looked up. */
export function pageNotes(f: PageFacts): Note[] {
  const out: Note[] = [];
  const base = f.base ?? "/dashboard";
  const plans = `${base}/settings?tab=billing`;
  if (f.milestone) {
    out.push({
      id: `views-${f.milestone.views}`, tone: "milestone", at: f.milestone.at,
      title: `Your page passed ${fmtNumber(f.milestone.views)} views`,
      meta: dayWord(f.milestone.at), href: `${base}/analytics`,
    });
  }
  if (f.clicks && f.clicks.cap) {
    const pct = Math.floor(((f.clicks.used / f.clicks.cap) * 100) / 10) * 10;
    if (pct >= 80) {
      out.push({
        id: `usage-${f.clicks.monthStart}-${pct}`, tone: "usage", at: f.clicks.monthStart,
        title: pct >= 100 ? "You have used all of this month’s free clicks" : `You have used ${pct}% of this month’s free clicks`,
        meta: `${fmtNumber(f.clicks.used)} of ${fmtNumber(f.clicks.cap)} · resets on ${f.clicks.resets}`,
        href: plans, action: { label: "See plans", href: plans },
      });
    }
  }
  for (const l of f.reported ?? []) {
    out.push({
      id: `reported-${l.slug}`, tone: "reported", at: l.at,
      title: "A short link you made was reported",
      meta: `${l.short} · we are checking it`, href: `${base}/links`,
      action: { label: "Review", href: `${base}/links` },
    });
  }
  return out;
}

/** "Yesterday", "2 hours ago", "3 Nov". */
function dayWord(iso: string) {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  if (diff < 86_400_000) return timeAgo(iso);
  if (diff < 2 * 86_400_000) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Everything sorted the way the panel shows it. */
export const sortNotes = (notes: Note[]) =>
  [...notes].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

export const isNew = (n: Note, seenAt: string) => !seenAt || n.at > seenAt;

/** Cookie holding when they last opened the panel, so we know what is new. */
export const NOTES_SEEN_COOKIE = "rink_notes_seen";
