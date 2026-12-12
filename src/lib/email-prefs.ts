/**
 * Which emails Rink sends to an owner (Settings → Notifications). Stored as a small JSON object on the owner's
 * page (pages.email_prefs, migration 0054). Missing keys use the default below. The bell inside Rink is not affected.
 */
export type PrefKey = "account_security" | "billing_receipts" | "billing_problems" | "form_answers" | "invoice_paid" | "invoice_overdue" | "page_milestones" | "news";

export interface PrefRow {
  key: PrefKey;
  title: string;
  hint: string;
  default: boolean;
  /** shown on and cannot be changed */
  locked?: boolean;
  /** the email is not sent yet: shown with "Coming soon" and a switch that cannot be used */
  soon?: boolean;
}
export interface PrefGroup { id: string; title: string; rows: PrefRow[] }

export const INTRO = "The bell inside Rink always shows everything. Here you choose what also comes to your email.";

export const PREF_GROUPS: PrefGroup[] = [
  { id: "account", title: "Account and security", rows: [
    { key: "account_security", title: "Account and security", default: true, locked: true,
      hint: "Codes, password and email changes, two-step login, deleting your account. These are always sent so you hear about anything odd." },
  ] },
  { id: "billing", title: "Billing", rows: [
    { key: "billing_receipts", title: "Receipts and plan changes", default: true, hint: "When your plan is about to end or has ended." },
    { key: "billing_problems", title: "Payment problems", default: true, locked: true, hint: "When a payment doesn’t go through. Always sent." },
  ] },
  { id: "forms", title: "Forms", rows: [
    { key: "form_answers", title: "New answers", default: true, hint: "This is the starting point for new forms. Each form still has its own switch in its Settings." },
  ] },
  { id: "invoices", title: "Invoices", rows: [
    { key: "invoice_paid", title: "A client says they paid", default: true, soon: true, hint: "When a client tells you they have paid an invoice." },
    { key: "invoice_overdue", title: "An invoice is overdue", default: true, soon: true, hint: "When an invoice passes its due date and is still unpaid." },
  ] },
  { id: "page", title: "Your page", rows: [
    { key: "page_milestones", title: "Milestones, like 100 views", default: false, soon: true, hint: "A note when your page reaches a number worth celebrating." },
  ] },
  { id: "news", title: "From Rink", rows: [
    { key: "news", title: "News and tips from Rink", default: false, soon: true, hint: "New things in Rink and ways to get more from it." },
  ] },
];

const ROWS: PrefRow[] = PREF_GROUPS.flatMap((g) => g.rows);
export const PREF_KEYS = ROWS.map((r) => r.key);
export const prefRow = (key: string): PrefRow | undefined => ROWS.find((r) => r.key === key);
/** A switch the owner can really change. */
export const canChangePref = (key: string): boolean => { const r = prefRow(key); return !!r && !r.locked && !r.soon; };

type Prefs = Record<string, unknown> | null | undefined;

/** The saved choice, or the default when there is none. A locked row is always on. */
export function emailPref(prefs: Prefs, key: PrefKey): boolean {
  const row = prefRow(key);
  if (!row) return false;
  if (row.locked) return true;
  const v = prefs && typeof prefs === "object" ? prefs[key] : undefined;
  return typeof v === "boolean" ? v : row.default;
}

/** Keeps only known keys that hold true or false. Anything else is dropped. */
export function cleanPrefs(raw: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const k of PREF_KEYS) {
    const v = (raw as Record<string, unknown>)[k];
    if (typeof v === "boolean") out[k] = v;
  }
  return out;
}
