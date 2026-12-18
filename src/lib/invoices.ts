import { CURRENCIES, CURRENCY_LIST, type Currency } from "@/lib/currency";
import { FONTS } from "@/lib/font-stacks";
import type { FontKey } from "@/lib/types";
import { compactNumber } from "@/lib/utils";

/**
 * Invoicing: plain data and rules shared by the dashboard, the editor and the
 * public invoice page. Nothing here talks to the database.
 *
 * Rink never moves money. An invoice is "paid" when the owner records payments
 * that add up to the total.
 */

export type InvoiceStatus = "draft" | "sent" | "paid" | "cancelled";
/** What the owner sees: a sent invoice past its due date shows as overdue. */
export type ShownStatus = InvoiceStatus | "overdue" | "part";
/** Sent and not fully paid yet: waiting (sent), late (overdue) or part paid. */
export const isOpenStatus = (s: ShownStatus) => s === "sent" || s === "overdue" || s === "part";

export type PayKind = "mobile_money" | "bank" | "link" | "cash" | "other";
/** One way to pay the owner. Saved once, switched on per invoice. */
/** holder: the name on the account; branch: the bank branch, if the bank needs one. Both are optional and older saved methods have neither. */
export interface PayMethod { id: string; kind: PayKind; label: string; details: string; holder?: string; branch?: string }

/** How a payment that landed was made. */
export type PaidBy = "mobile_money" | "bank" | "cash" | "card" | "other";

/** A column the owner added to the table (e.g. "Date", "Unit"); each line holds its own short text for it, by the column's id. */
export interface ExtraColumn { id: string; name: string }
export interface InvoiceItem { id: string; title: string; qty: number; price: number; extra?: Record<string, string> }

/** The look (colours of the top band or column). Saved as `template` for historical reasons. */
export type InvoiceTemplate = "clean" | "bold" | "classic";
/** The layout: "band" is the original (a band on top), "side" is the Side panel. Missing means "band", so old invoices do not change. */
export type InvoiceLayout = "band" | "side";
export interface InvoiceLook {
  layout: InvoiceLayout;
  template: InvoiceTemplate;
  colour: string;
  font: FontKey;
  /** a picture URL; empty means the page picture is used */
  logo: string;
  /** show a PAID stamp once it is paid */
  stamp: boolean;
  /** let the client download a PDF */
  pdf: boolean;
  /** the small "Made with Rink" mark at the bottom of the invoice and its PDF (a link to rinkbio.com). Missing = shown. Only paid plans can switch it off; the public page ignores "off" for free plans. */
  credit?: boolean;
  /** the owner's own wording for the fixed words on the invoice ("Invoice" -> "Quote", "Qty" -> "Hours"); missing means the default */
  labels?: Partial<Record<LabelKey, string>>;
  /** which of the optional columns show (missing = the layout's usual: Qty on both, Price only on Band) and the owner's own extra columns */
  columns?: { qty?: boolean; price?: boolean; extras?: ExtraColumn[] };
  /** the line under the owner's name on this invoice ("Photographer · Accra"); missing = the one saved on the page */
  tagline?: string;
}
/** A saved template: everything about how an invoice looks and reads, so a new invoice starts filled in. */
export interface LookTemplate { id: string; name: string; look: InvoiceLook; isDefault?: boolean }
export const TEMPLATE_NAME_MAX = 40;
export const COLUMN_LIMITS = { extras: 2, name: 24, value: 60 } as const;
/** Is the Qty / Price column shown? Band shows both by default; the Side panel shows Qty and keeps Price under the description. */
export function showsColumn(look: Pick<InvoiceLook, "columns" | "layout">, key: "qty" | "price"): boolean {
  const v = look.columns?.[key];
  return v === undefined ? (key === "qty" ? true : look.layout !== "side") : v;
}

/** The words on an invoice the owner can rename, with what they say by default. */
export const LABELS = [
  { key: "doc", label: "Title of the invoice", fallback: "Invoice" },
  { key: "billedTo", label: "Who it is for", fallback: "Billed to" },
  { key: "item", label: "First column", fallback: "Description" },
  { key: "qty", label: "Second column", fallback: "Qty" },
  { key: "price", label: "Third column", fallback: "Price" },
  { key: "amount", label: "Last column", fallback: "Amount" },
  { key: "subtotal", label: "Before tax", fallback: "Subtotal" },
  { key: "total", label: "The total", fallback: "Total" },
] as const;
export type LabelKey = (typeof LABELS)[number]["key"];
export const LABEL_MAX = 24;
/** The word to show: the owner's own if they set one, else the default. */
export function word(look: Pick<InvoiceLook, "labels">, key: LabelKey): string {
  const own = look.labels?.[key]?.trim();
  return own || LABELS.find((l) => l.key === key)!.fallback;
}

/** Saved on the page (pages.billing) and reused on every invoice. */
export interface Billing {
  tagline?: string;
  currency?: Currency;
  /** extra currencies the owner added with "More currencies" on an invoice */
  currencies?: Currency[];
  dueDays?: number;
  pay?: PayMethod[];
  /** the colour, font, logo and look the owner used last: new invoices start from it (the words and columns do not) */
  look?: InvoiceLook;
  templates?: LookTemplate[];
}

export interface ClientRow {
  id: string;
  owner: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  created_at: string;
}

export interface PaymentRow {
  id: string;
  invoice_id: string;
  amount: number;
  paid_on: string;
  method: PaidBy;
  note: string;
  created_at: string;
}

export interface InvoiceRow {
  /** when the invoice used a slot of the plan (the first time it was sent); 1970 = sent but never counted */
  counted_at?: string | null;
  id: string;
  owner: string;
  client_id: string | null;
  number: string;
  slug: string;
  status: InvoiceStatus;
  currency: Currency;
  issue_date: string;
  due_date: string | null;
  items: InvoiceItem[];
  discount: number;
  /** above 0: take this % off the subtotal instead of the fixed `discount` */
  discount_percent?: number;
  tax_percent: number;
  deposit_percent: number;
  note: string;
  pay_ids: string[];
  sent_at: string | null;
  first_seen_at: string | null;
  views: number;
  paid_at: string | null;
  cancelled_at: string | null;
  client_says_paid_at: string | null;
  /** what the client typed when they tapped "I have paid this" (migration 0028): both are optional */
  client_paid_amount?: number | null;
  client_paid_ref?: string;
  /** email the client automatically before and after the due date (migration 0028) */
  auto_remind?: boolean;
  /** the automatic reminders already sent or skipped: [{ k: "before3", at: "2026-12-01T08:00:00Z", skipped?: true }] */
  reminder_log?: ReminderLogEntry[];
  /** set when the amounts were changed after the invoice was sent or opened (migration 0052): the public invoice shows "Updated on <date>" */
  edited_at?: string | null;
  edit_note?: string;
  created_at: string;
  /** this invoice's own look (migration 0025); missing on an older database = use the page's look */
  look?: unknown;
  client?: Pick<ClientRow, "id" | "name" | "email" | "phone"> | null;
  /** a copy of the client's name, email and phone, made when the invoice was sent (migration 0062): "Bill to" still reads right after the client is deleted */
  bill_to?: { name?: string; email?: string; phone?: string } | null;
  payments?: PaymentRow[];
}

/** What the database select for an invoice list should ask for. */
export interface ReminderLogEntry { k: string; at: string; skipped?: boolean }

export const INVOICE_SELECT = "*, client:invoice_clients(id,name,email,phone), payments:invoice_payments(*)";

export const DEFAULT_LOOK: InvoiceLook = {
  layout: "band", template: "bold", colour: "#FF5A36", font: "space-grotesk", logo: "", stamp: true, pdf: true,
};

export const LAYOUTS: { value: InvoiceLayout; label: string }[] = [
  { value: "band", label: "Band" },
  { value: "side", label: "Side panel" },
];

export const TEMPLATES: { value: InvoiceTemplate; label: string }[] = [
  { value: "clean", label: "Clean" },
  { value: "bold", label: "Bold" },
  { value: "classic", label: "Classic" },
];

export const LOOK_COLOURS = ["#FF5A36", "#14130F", "#1F9D6B", "#2563EB", "#8B5CF6", "#D92D20", "#B54708", "#0F766E"];
export const LOOK_FONTS: FontKey[] = ["space-grotesk", "inter", "playfair"];

export const PAY_KINDS: { value: PayKind; label: string; example: string }[] = [
  { value: "bank", label: "Bank", example: "Account number, e.g. 0123456789" },
  { value: "mobile_money", label: "Mobile money", example: "Number, e.g. 024 123 4567" },
  { value: "cash", label: "Cash", example: "Cash on the day" },
  { value: "link", label: "Payment link", example: "paystack.com/pay/you" },
  { value: "other", label: "Other", example: "" },
];

export const PAID_BY: { value: PaidBy; label: string }[] = [
  { value: "mobile_money", label: "Mobile money" },
  { value: "bank", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
];

export const DUE_CHOICES: { days: number; label: string }[] = [
  { days: 7, label: "7 days" },
  { days: 14, label: "14 days" },
  { days: 30, label: "30 days" },
];

export const STATUS_LABEL: Record<ShownStatus, string> = {
  draft: "Draft", sent: "Sent", part: "Part paid", paid: "Paid", overdue: "Overdue", cancelled: "Cancelled",
};

// ───────────────────────── money
const fmt = (n: number) => new Intl.NumberFormat("en-US", {
  minimumFractionDigits: Number.isInteger(round2(n)) ? 0 : 2, maximumFractionDigits: 2,
}).format(n);

/** To 2 decimals, halves going up (1.005 is 1.01, not 1), the way a person doing the sum on paper would. */
export const round2 = (n: number) => {
  const x = Number(n) || 0;
  const r = Number(`${Math.round(Number(`${Math.abs(x)}e2`))}e-2`);
  return (Number.isFinite(r) ? Math.sign(x) * r : Math.round(x * 100) / 100) + 0;
};

/** GH₵1,250 · ₦220,000 · US$40.50 */
export function money(currency: Currency, n: number) {
  const sym = CURRENCIES[currency]?.symbol ?? "";
  const r = round2(n);
  // after rounding: -0.004 is 0, never "-GH₵0"
  return `${r < 0 ? "-" : ""}${sym}${fmt(Math.abs(r))}`;
}

/** An amount for a number card: GH₵4,250, then GH₵900K, GH₵1.2M (see compactNumber). */
export function moneyCompact(currency: Currency, n: number) {
  const sym = CURRENCIES[currency]?.symbol ?? "";
  const a = Math.abs(round2(n));
  if (a < 100_000) return money(currency, n);
  return `${n < 0 ? "-" : ""}${sym}${compactNumber(a)}`;
}

export interface Totals { subtotal: number; discount: number; tax: number; total: number; deposit: number }

export function totals(inv: Pick<InvoiceRow, "items" | "discount" | "tax_percent" | "deposit_percent"> & { discount_percent?: number }): Totals {
  const subtotal = round2(inv.items.reduce((s, i) => s + round2(round2(i.qty) * round2(i.price)), 0));
  const pct = Math.min(100, Math.max(0, round2(inv.discount_percent ?? 0)));
  const discount = pct > 0 ? round2((subtotal * pct) / 100) : Math.min(subtotal, round2(inv.discount));
  const tax = round2(((subtotal - discount) * round2(inv.tax_percent)) / 100);
  const total = round2(subtotal - discount + tax);
  const deposit = round2((total * round2(inv.deposit_percent)) / 100);
  return { subtotal, discount, tax, total, deposit };
}

export const paidSoFar = (inv: Pick<InvoiceRow, "payments">) => round2((inv.payments ?? []).reduce((s, p) => s + Number(p.amount), 0));

// ───────────────────────── dates and status
const DAY = 86_400_000;
/** Today as YYYY-MM-DD in the visitor's own time. */
export function todayISO(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return todayISO(d);
}
/** Whole days from a to b (both YYYY-MM-DD). */
export function daysBetween(a: string, b: string) {
  return Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / DAY);
}
/** 18 Nov 2026 */
export function niceDate(iso: string | null | undefined, withYear = true) {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}

/**
 * What the owner sees. A sent invoice past its due date is overdue (even if part of it was paid: the late part is
 * what needs chasing). Otherwise a sent invoice with some money recorded, but not all, is "part paid".
 * Pass `payments` and `items` for part paid to show; without them a sent invoice just stays "sent".
 */
export function shownStatus(
  inv: Pick<InvoiceRow, "status" | "due_date"> & Partial<Pick<InvoiceRow, "payments" | "items" | "discount" | "discount_percent" | "tax_percent" | "deposit_percent">>,
  today = todayISO(),
): ShownStatus {
  if (inv.status !== "sent") return inv.status;
  if (inv.due_date && inv.due_date < today) return "overdue";
  if (inv.payments?.length && inv.items) {
    const paid = paidSoFar(inv);
    const total = totals({ items: inv.items, discount: inv.discount ?? 0, discount_percent: inv.discount_percent, tax_percent: inv.tax_percent ?? 0, deposit_percent: inv.deposit_percent ?? 0 }).total;
    if (paid > 0 && paid < total) return "part";
  }
  return "sent";
}

/** "Due in 6 days", "4 days late", "Paid 12 Nov", "Not sent yet". */
export function dueText(inv: Pick<InvoiceRow, "status" | "due_date" | "paid_at" | "cancelled_at">, today = todayISO()) {
  if (inv.status === "draft") return "Not sent yet";
  if (inv.status === "cancelled") return `Cancelled ${niceDate(inv.cancelled_at, false)}`.trim();
  if (inv.status === "paid") return `Paid ${niceDate(inv.paid_at, false)}`.trim();
  if (!inv.due_date) return "No due date";
  const d = daysBetween(today, inv.due_date);
  if (d === 0) return "Due today";
  if (d > 0) return d === 1 ? "Due tomorrow" : `Due in ${d} days`;
  return -d === 1 ? "1 day late" : `${-d} days late`;
}

// ───────────────────────── numbers and links
/** INV-0014: one more than the highest number already used. */
export function nextNumber(existing: string[]) {
  let max = 0;
  for (const n of existing) {
    const m = n.match(/(\d+)\s*$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `INV-${String(max + 1).padStart(4, "0")}`;
}

const GENERIC_PREFIX = "INV";
const STANDARD_NUMBER = /^([A-Z0-9]{2,6})-(\d+)$/i;

/** True for numbers Rink made (KWA-003, INV-0014); a number someone typed their own way is left alone. */
export const isStandardNumber = (n: string) => STANDARD_NUMBER.test(n.trim());

/**
 * The letters at the front of one client's invoice numbers: KWA for "Kwame Studios".
 * Every client gets their own, so each client counts from 001 on their own. If another client
 * already has it (Kwame and Kwasi), the next idea is tried (their initials, then more letters,
 * then a digit: KWA2). INV is kept for invoices that have no client yet.
 */
export function clientPrefix(name: string, takenByOthers: Set<string>): string {
  const words = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  const first = words[0] ?? "CLIENT";
  const pad = (s: string) => (s.length >= 2 ? s : (s + (words[1] ?? "X")).slice(0, 3).padEnd(2, "X"));
  const ideas = [pad(first.slice(0, 3)), words.length > 1 ? pad(words.map((w) => w[0]).join("").slice(0, 4)) : "", first.slice(0, 4), first.slice(0, 5)].filter((x) => x.length >= 2);
  const free = (p: string) => p !== GENERIC_PREFIX && !takenByOthers.has(p);
  for (const p of ideas) if (free(p)) return p;
  for (let i = 2; i < 100; i++) { const p = `${ideas[0].slice(0, 4)}${i}`; if (free(p)) return p; }
  return `${ideas[0]}${Date.now() % 1000}`;
}

/**
 * The next number for one client: it carries on from the last invoice made for THAT client
 * (KWA-001, KWA-002, ...). `rows` are all the owner's invoices; `excludeId` is the draft being
 * numbered, so it never counts itself. A client with older invoices numbered the old way
 * (INV-0003) carries on from how many they already have.
 */
export function numberForClient(a: { name: string; clientId: string; rows: { id: string; number: string; client_id: string | null }[]; excludeId?: string }): string {
  const rows = a.rows.filter((r) => r.id !== a.excludeId);
  const mine = rows.filter((r) => r.client_id === a.clientId);
  const others = new Set<string>();
  for (const r of rows) {
    if (r.client_id === a.clientId) continue;
    const m = r.number.trim().match(STANDARD_NUMBER);
    if (m) others.add(m[1].toUpperCase());
  }
  // the front part this client already uses (rows come newest first), if it isn't the plain INV
  const used = mine.map((r) => r.number.trim().match(STANDARD_NUMBER)).find((m) => m && m[1].toUpperCase() !== GENERIC_PREFIX);
  const prefix = used ? used[1].toUpperCase() : clientPrefix(a.name, others);
  let max = 0, any = false;
  for (const r of mine) {
    const m = r.number.trim().match(STANDARD_NUMBER);
    if (m && m[1].toUpperCase() === prefix) { max = Math.max(max, Number(m[2])); any = true; }
  }
  const seq = any ? max + 1 : mine.length + 1;
  return `${prefix}-${String(seq).padStart(3, "0")}`;
}

/** ayo-0014 (old links; new ones are made by privateSlug in invoice-link.ts) */
export function slugFor(username: string, number: string) {
  const digits = number.match(/(\d+)\s*$/)?.[1] ?? "";
  const base = `${username}-${digits || number}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return base.slice(0, 50) || "invoice";
}

export const newId = () => Math.random().toString(36).slice(2, 10);

// ───────────────────────── limits (one place, so the boxes, the screen and the server agree)
/**
 * What one invoice can hold. The screen stops people at these and says so; the server cuts at them as a last guard.
 * `total` is under a billion because the database keeps a payment as at most 9,999,999,999.99, so a bigger invoice could never be marked paid.
 */
export const INVOICE_LIMITS = {
  /** lines a person can add (about two A4 pages) */
  items: 40,
  /** lines the server will still read, so an invoice made before the limit is never cut */
  itemsRead: 60,
  title: 120,
  number: 30,
  note: 500,
  payMethods: 12,
  payLabel: 60,
  payDetails: 160,
  payHolder: 60,
  qty: 1_000_000,
  /** the biggest an invoice (before tax) can be */
  total: 999_999_999.99,
} as const;

/**
 * How big a big amount may be drawn: 0 = normal, 1 = long (GH₵12,345,678), 2 = very long (GH₵1,000,000,000.50).
 * The invoice uses it to pick a smaller type size so a long amount never runs out of its box.
 */
export const amountScale = (text: string): 0 | 1 | 2 => (text.length > 14 ? 2 : text.length > 10 ? 1 : 0);

/** True when the lines add up to more than one invoice can hold. */
export function overTotalLimit(items: Pick<InvoiceItem, "qty" | "price">[]) {
  return items.reduce((s, i) => s + round2(i.qty) * round2(i.price), 0) > INVOICE_LIMITS.total;
}

/**
 * What a number box keeps while someone is still typing: digits, dots, commas and spaces only. A comma stays a comma until the box
 * is left, because "12,5" is twelve and a half but "1,500" is fifteen hundred. Read it with cleanNumberText.
 */
export const typingNumber = (v: string): string => v.replace(/[^\d.,\s\u00a0]/g, "").slice(0, 24);

/**
 * Cleans what someone types into a number box: digits and one decimal point, at most two decimals.
 * "1.2.3" becomes "1.23", "12abc" becomes "12", "-5" becomes "5", ".5" becomes "0.5".
 */
export function cleanNumberText(v: string, decimals = 2): string {
  // amounts written the French way, with dots or spaces for thousands and a comma for cents: "1.500,50", "1 500,50"
  if (/^\s*\d{1,3}([.\s\u00a0]\d{3})*,\d{1,2}\s*$/.test(v)) v = v.replace(/[.\s\u00a0]/g, "").replace(",", ".");
  // a phone keyboard whose decimal key is a comma: "12," while typing, "12,5", "0,75" (a comma with no dot and at most two digits after it)
  else if (/^\s*\d*,\d{0,2}\s*$/.test(v)) v = v.replace(/\s/g, "").replace(",", ".");
  let out = "";
  let dot = false;
  let after = 0;
  for (const ch of v) {
    if (ch >= "0" && ch <= "9") {
      if (dot) { if (after >= decimals) continue; after++; }
      out += ch;
    } else if (ch === "." && !dot && decimals > 0) {
      dot = true;
      out += out === "" ? "0." : ".";
    }
  }
  return out;
}

// ───────────────────────── cleaning what comes in
const HEX = /^#[0-9a-fA-F]{6}$/;
const num = (v: unknown, max = 1e9) => {
  const n = round2(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
};
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** A title may break onto a second line (Enter), but not run to blank lines: at most one break in a row, none at the ends, spaces around a break dropped. */
export function lines(v: string): string {
  return v.replace(/\r/g, "").replace(/[ \t]*\n[ \t\n]*/g, "\n").trim();
}

/**
 * A plain sentence when a line has a negative quantity or price (the server used to quietly turn those into 0), else null.
 * Looks at what was typed, before cleanItems cleans it.
 */
export function negativeItemProblem(raw: unknown): string | null {
  if (!Array.isArray(raw)) return null;
  for (const r of raw) {
    const o = (r ?? {}) as Record<string, unknown>;
    if (Number(o.qty) < 0) return "Quantity can’t be below 0.";
    if (Number(o.price) < 0) return "Price can’t be below 0.";
  }
  return null;
}

/** "Updated on 12 Dec 2026" for the public invoice, or null when the amounts were never changed after sending. */
export function updatedLine(inv: Pick<InvoiceRow, "edited_at" | "status">): string | null {
  if (!inv.edited_at || inv.status === "draft") return null;
  const d = niceDate(inv.edited_at);
  return d ? `Updated on ${d}` : null;
}

export function cleanItems(raw: unknown): InvoiceItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, INVOICE_LIMITS.itemsRead).map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    const extra = cleanExtraValues(o.extra);
    return { id: str(o.id, 20) || newId(), title: lines(str(o.title, INVOICE_LIMITS.title)), qty: num(o.qty, INVOICE_LIMITS.qty), price: num(o.price, INVOICE_LIMITS.total), ...(extra ? { extra } : {}) };
  });
}

export function cleanPay(raw: unknown): PayMethod[] {
  if (!Array.isArray(raw)) return [];
  const kinds = PAY_KINDS.map((k) => k.value);
  return raw.slice(0, INVOICE_LIMITS.payMethods).map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    const kind = kinds.includes(o.kind as PayKind) ? (o.kind as PayKind) : "other";
    return { id: str(o.id, 20) || newId(), kind, label: str(o.label, INVOICE_LIMITS.payLabel), details: str(o.details, INVOICE_LIMITS.payDetails), holder: str(o.holder, INVOICE_LIMITS.payHolder) || undefined, branch: str(o.branch, INVOICE_LIMITS.payHolder) || undefined };
  }).filter((m) => m.label || m.details);
}

export function cleanLook(raw: unknown): InvoiceLook {
  const o = (raw ?? {}) as Record<string, unknown>;
  const logo = str(o.logo, 500);
  return {
    layout: o.layout === "side" ? "side" : "band",
    template: (["clean", "bold", "classic"] as const).includes(o.template as InvoiceTemplate) ? (o.template as InvoiceTemplate) : DEFAULT_LOOK.template,
    colour: HEX.test(String(o.colour)) ? String(o.colour) : DEFAULT_LOOK.colour,
    font: (String(o.font) in FONTS ? o.font : DEFAULT_LOOK.font) as FontKey,
    logo: /^https:\/\//.test(logo) ? logo : "",
    stamp: o.stamp === undefined ? DEFAULT_LOOK.stamp : Boolean(o.stamp),
    pdf: o.pdf === undefined ? DEFAULT_LOOK.pdf : Boolean(o.pdf),
    ...(o.credit === false ? { credit: false } : {}),
    ...cleanLabels(o.labels),
    ...cleanColumns(o.columns),
    ...(typeof o.tagline === "string" ? { tagline: str(o.tagline, 80) } : {}),
  };
}

export function cleanTemplates(raw: unknown): LookTemplate[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: LookTemplate[] = [];
  // no cap here: Pro keeps as many templates as it likes (the plan limits are checked where one is saved)
  for (const r of raw) {
    const o = (r ?? {}) as Record<string, unknown>;
    const name = str(o.name, TEMPLATE_NAME_MAX).replace(/\s+/g, " ").trim();
    const id = str(o.id, 20) || newId();
    if (!name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name, look: cleanLook(o.look), ...(o.isDefault === true && !out.some((t) => t.isDefault) ? { isDefault: true } : {}) });
  }
  return out;
}

/** The look an invoice is drawn in: its own, or (an old invoice) the page's. The tagline falls back to the page's. */
export function lookOf(inv: Pick<InvoiceRow, "look"> | null | undefined, billing: Pick<Required<Billing>, "look" | "tagline">): InvoiceLook {
  const look = cleanLook(inv?.look ?? billing.look);
  return look.tagline === undefined ? { ...look, tagline: billing.tagline } : look;
}

/** Do two looks come out the same on paper? Compares what a client would see (layout, style, colour, font, logo, wording, columns, tagline), not how it is stored. */
export function sameLook(a: InvoiceLook, b: InvoiceLook, tagline: string): boolean {
  const key = (l: InvoiceLook) => JSON.stringify({
    layout: l.layout, template: l.template, colour: l.colour.toLowerCase(), font: l.font, logo: l.logo, stamp: l.stamp, pdf: l.pdf, credit: l.credit !== false,
    labels: LABELS.filter((x) => (l.labels?.[x.key] ?? "").trim() && l.labels?.[x.key] !== x.fallback).map((x) => [x.key, l.labels?.[x.key]]),
    qty: showsColumn(l, "qty"), price: showsColumn(l, "price"), extras: (l.columns?.extras ?? []).map((c) => c.name.trim().toLowerCase()),
    tagline: (l.tagline ?? tagline).trim(),
  });
  return key(a) === key(b);
}

/**
 * The name of a template this look already matches, so "Save as template" can say so first:
 * one the owner saved, or one of our two starting layouts. Null when it is new.
 */
export function lookTwin(look: InvoiceLook, billing: Required<Billing>, justSaved: { name: string; look: InvoiceLook }[] = []): string | null {
  const mine = [...billing.templates, ...justSaved].find((t) => sameLook(look, t.look, billing.tagline));
  if (mine) return `your “${mine.name}” template`;
  for (const [choice, name] of [["band", "Band"], ["side", "Side panel"]] as const) {
    if (sameLook(look, startingLook(billing, choice), billing.tagline)) return `our ${name} starting layout`;
  }
  return null;
}

/** What a new invoice starts with: a saved template ("t:<id>"), or a layout ("band" / "side") with the owner's usual colour, font, logo and look. */
export function startingLook(billing: Required<Billing>, choice: string): InvoiceLook {
  const saved = choice.startsWith("t:") ? billing.templates.find((t) => t.id === choice.slice(2)) : undefined;
  if (saved) return { ...saved.look, tagline: saved.look.tagline ?? billing.tagline };
  const b = billing.look;
  return { ...DEFAULT_LOOK, layout: choice === "side" ? "side" : choice === "band" ? "band" : b.layout, template: b.template, colour: b.colour, font: b.font, logo: b.logo, stamp: b.stamp, pdf: b.pdf, tagline: billing.tagline };
}

function cleanExtraValues(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 6)) {
    const key = str(k, 20);
    const val = str(v, COLUMN_LIMITS.value).replace(/\s+/g, " ");
    if (key && val) out[key] = val;
  }
  return Object.keys(out).length ? out : undefined;
}

function cleanColumns(raw: unknown): { columns?: NonNullable<InvoiceLook["columns"]> } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: NonNullable<InvoiceLook["columns"]> = {};
  if (typeof o.qty === "boolean") out.qty = o.qty;
  if (typeof o.price === "boolean") out.price = o.price;
  if (Array.isArray(o.extras)) {
    const seen = new Set<string>();
    const extras = o.extras.slice(0, 10).flatMap((e) => {
      const x = (e ?? {}) as Record<string, unknown>;
      const id = str(x.id, 20);
      const name = str(x.name, COLUMN_LIMITS.name).replace(/\s+/g, " ");
      if (!id || seen.has(id)) return [];
      seen.add(id);
      return [{ id, name }];
    }).slice(0, COLUMN_LIMITS.extras);
    if (extras.length) out.extras = extras;
  }
  return Object.keys(out).length ? { columns: out } : {};
}

function cleanLabels(raw: unknown): { labels?: Partial<Record<LabelKey, string>> } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Partial<Record<LabelKey, string>> = {};
  for (const l of LABELS) {
    const v = str(o[l.key], LABEL_MAX).replace(/\s+/g, " ");
    if (v && v !== l.fallback) out[l.key] = v;
  }
  return Object.keys(out).length ? { labels: out } : {};
}

/** Currency codes the owner added, real ones only, no repeats, at most 12. */
function cleanCurrencies(raw: unknown): Currency[] {
  const out: Currency[] = [];
  for (const v of Array.isArray(raw) ? raw : []) {
    const c = String(v ?? "").toUpperCase();
    if ((CURRENCY_LIST as string[]).includes(c) && !out.includes(c)) out.push(c);
  }
  return out.slice(0, 12);
}

export function cleanBilling(raw: unknown): Required<Billing> {
  const o = (raw ?? {}) as Record<string, unknown>;
  const cur = String(o.currency ?? "").toUpperCase();
  const due = Number(o.dueDays);
  return {
    tagline: str(o.tagline, 80),
    currency: (CURRENCY_LIST as string[]).includes(cur) ? (cur as Currency) : "GHS",
    currencies: cleanCurrencies(o.currencies),
    dueDays: Number.isFinite(due) ? Math.min(365, Math.max(0, Math.round(due))) : 14,
    pay: cleanPay(o.pay),
    look: cleanLook(o.look),
    templates: cleanTemplates(o.templates),
  };
}

/** Who the invoice is billed to: the live client while there is one, else the copy made when it was sent (the client was deleted). */
export function billTo(row: Record<string, unknown>): InvoiceRow["client"] {
  const live = row.client as InvoiceRow["client"] | undefined;
  if (live) return live;
  const b = row.bill_to as { name?: unknown; email?: unknown; phone?: unknown } | null | undefined;
  if (!b || typeof b !== "object" || typeof b.name !== "string" || !b.name.trim()) return null;
  return { id: "", name: b.name, email: typeof b.email === "string" ? b.email : "", phone: typeof b.phone === "string" ? b.phone : "" };
}

/** Numbers come back from Postgres numeric columns as strings. This makes a row safe to use. */
export function shapeInvoice(row: Record<string, unknown>): InvoiceRow {
  const r = row as unknown as InvoiceRow;
  const payments = Array.isArray(row.payments)
    ? (row.payments as Record<string, unknown>[]).map((p) => ({ ...(p as unknown as PaymentRow), amount: Number(p.amount) || 0 }))
      .sort((a, b) => (a.paid_on < b.paid_on ? 1 : -1))
    : undefined;
  return {
    ...r,
    items: cleanItems(row.items),
    discount: Number(row.discount) || 0,
    discount_percent: Number(row.discount_percent) || 0,
    tax_percent: Number(row.tax_percent) || 0,
    deposit_percent: Number(row.deposit_percent) || 0,
    pay_ids: Array.isArray(row.pay_ids) ? (row.pay_ids as unknown[]).map(String) : [],
    views: Number(row.views) || 0,
    client: billTo(row),
    payments,
  };
}

/** The ways to pay that show on this invoice, in the owner's order. */
export const payFor = (inv: Pick<InvoiceRow, "pay_ids">, all: PayMethod[]) => all.filter((m) => inv.pay_ids.includes(m.id));

/** True when the error means migration 0006 hasn't been run yet. */
export const missingTables = (message?: string | null) =>
  Boolean(message && /invoice|relation .* does not exist|schema cache|billing/i.test(message) && /does not exist|schema cache|could not find/i.test(message));

/**
 * The number for a wa.me link: digits with the country code. A local number ("024 123 4567", "0803 123 4567")
 * gets the code of the invoice's country, from its currency. "" when it can't be a phone number.
 */
export function whatsappDigits(phone: string, currency?: string): string {
  // "+233 (0) 24 123 4567": the (0) is not part of the number
  let d = (phone ?? "").replace(/\(0\)/g, "").replace(/\D/g, "");
  const code = ({ GHS: "233", NGN: "234", KES: "254" } as Record<string, string>)[currency ?? ""];
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0") && code) d = code + d.slice(1);
  // a number still starting with 0 has no country code we know: better no link than a wrong one
  if (d.startsWith("0")) return "";
  return d.length >= 11 && d.length <= 15 ? d : "";
}

/** "Due 20 Dec" in the middle of a sentence: "due 20 Dec" (the month keeps its capital). */
export const midSentence = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);


/** What a client may type when they say they have paid: an amount and a reference, both optional and kept short. */
export function cleanClaim(amount: unknown, ref: unknown): { amount: number | null; ref: string } {
  const n = Number(String(amount ?? "").replace(/,/g, ""));
  const a = Number.isFinite(n) && n > 0 && n <= INVOICE_LIMITS.total ? round2(n) : null;
  const r = String(ref ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  return { amount: a, ref: r };
}

/** What the Copy button on a payment method copies: the number or account itself, not the whole line with the name. */
/** The address to open for a "Payment link" way to pay; null when the details are not a web address. */
export function payLinkHref(details: string): string | null {
  const t = (details.split(/\s/)[0] ?? "").trim();
  if (!/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t)) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** What a client reads under the number of a way to pay: the name on the account and the branch, each on its own line. */
export function payMore(p: Pick<PayMethod, "holder" | "branch">): string {
  return [p.holder ? `Account name: ${p.holder}` : "", p.branch ? `Branch: ${p.branch}` : ""].filter(Boolean).join("\n");
}

export function payCopyText(details: string): string {
  const first = details.split(/\r?\n/)[0] ?? "";
  const head = first.split(/\s[·|•–-]\s/)[0] ?? first;
  return head.trim() || details.trim();
}
