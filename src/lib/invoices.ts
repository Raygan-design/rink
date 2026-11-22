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
export type ShownStatus = InvoiceStatus | "overdue";

export type PayKind = "mobile_money" | "bank" | "link" | "cash" | "other";
/** One way to pay the owner. Saved once, switched on per invoice. */
export interface PayMethod { id: string; kind: PayKind; label: string; details: string }

/** How a payment that landed was made. */
export type PaidBy = "mobile_money" | "bank" | "cash" | "card" | "other";

export interface InvoiceItem { id: string; title: string; qty: number; price: number }

export type InvoiceTemplate = "clean" | "bold" | "classic";
export interface InvoiceLook {
  template: InvoiceTemplate;
  colour: string;
  font: FontKey;
  /** a picture URL; empty means the page picture is used */
  logo: string;
  /** show a PAID stamp once it is paid */
  stamp: boolean;
  /** let the client download a PDF */
  pdf: boolean;
}

/** Saved on the page (pages.billing) and reused on every invoice. */
export interface Billing {
  tagline?: string;
  currency?: Currency;
  dueDays?: number;
  pay?: PayMethod[];
  look?: InvoiceLook;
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
  created_at: string;
  client?: Pick<ClientRow, "id" | "name" | "email" | "phone"> | null;
  payments?: PaymentRow[];
}

/** What the database select for an invoice list should ask for. */
export const INVOICE_SELECT = "*, client:invoice_clients(id,name,email,phone), payments:invoice_payments(*)";

export const DEFAULT_LOOK: InvoiceLook = {
  template: "bold", colour: "#FF5A36", font: "space-grotesk", logo: "", stamp: true, pdf: true,
};

export const TEMPLATES: { value: InvoiceTemplate; label: string }[] = [
  { value: "clean", label: "Clean" },
  { value: "bold", label: "Bold" },
  { value: "classic", label: "Classic" },
];

export const LOOK_COLOURS = ["#FF5A36", "#14130F", "#1F9D6B", "#2563EB", "#8B5CF6", "#D92D20", "#B54708", "#0F766E"];
export const LOOK_FONTS: FontKey[] = ["space-grotesk", "inter", "playfair"];

export const PAY_KINDS: { value: PayKind; label: string; example: string }[] = [
  { value: "mobile_money", label: "Mobile money", example: "MTN Mobile Money · 024 123 4567" },
  { value: "bank", label: "Bank", example: "Absa · 0123456789" },
  { value: "link", label: "Payment link", example: "paystack.com/pay/you" },
  { value: "cash", label: "Cash", example: "Cash on the day" },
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
  { days: 0, label: "On receipt" },
  { days: 7, label: "7 days" },
  { days: 14, label: "14 days" },
  { days: 30, label: "30 days" },
];

export const STATUS_LABEL: Record<ShownStatus, string> = {
  draft: "Draft", sent: "Sent", paid: "Paid", overdue: "Overdue", cancelled: "Cancelled",
};

// ───────────────────────── money
const fmt = (n: number) => new Intl.NumberFormat("en-US", {
  minimumFractionDigits: Number.isInteger(round2(n)) ? 0 : 2, maximumFractionDigits: 2,
}).format(n);

export const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** GH₵1,250 · ₦220,000 · US$40.50 */
export function money(currency: Currency, n: number) {
  const sym = CURRENCIES[currency]?.symbol ?? "";
  return `${n < 0 ? "-" : ""}${sym}${fmt(Math.abs(round2(n)))}`;
}

/** An amount for a number card: GH₵4,250, then GH₵900K, GH₵1.2M (see compactNumber). */
export function moneyCompact(currency: Currency, n: number) {
  const sym = CURRENCIES[currency]?.symbol ?? "";
  const a = Math.abs(round2(n));
  if (a < 100_000) return money(currency, n);
  return `${n < 0 ? "-" : ""}${sym}${compactNumber(a)}`;
}

export interface Totals { subtotal: number; discount: number; tax: number; total: number; deposit: number }

export function totals(inv: Pick<InvoiceRow, "items" | "discount" | "tax_percent" | "deposit_percent">): Totals {
  const subtotal = round2(inv.items.reduce((s, i) => s + round2(i.qty) * round2(i.price), 0));
  const discount = Math.min(subtotal, round2(inv.discount));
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

export function shownStatus(inv: Pick<InvoiceRow, "status" | "due_date">, today = todayISO()): ShownStatus {
  if (inv.status === "sent" && inv.due_date && inv.due_date < today) return "overdue";
  return inv.status;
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

/** ayo-0014 */
export function slugFor(username: string, number: string) {
  const digits = number.match(/(\d+)\s*$/)?.[1] ?? "";
  const base = `${username}-${digits || number}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return base.slice(0, 50) || "invoice";
}

export const newId = () => Math.random().toString(36).slice(2, 10);

// ───────────────────────── cleaning what comes in
const HEX = /^#[0-9a-fA-F]{6}$/;
const num = (v: unknown, max = 1e9) => {
  const n = round2(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
};
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export function cleanItems(raw: unknown): InvoiceItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 60).map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    return { id: str(o.id, 20) || newId(), title: str(o.title, 120), qty: num(o.qty, 1e6), price: num(o.price) };
  });
}

export function cleanPay(raw: unknown): PayMethod[] {
  if (!Array.isArray(raw)) return [];
  const kinds = PAY_KINDS.map((k) => k.value);
  return raw.slice(0, 12).map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    const kind = kinds.includes(o.kind as PayKind) ? (o.kind as PayKind) : "other";
    return { id: str(o.id, 20) || newId(), kind, label: str(o.label, 60), details: str(o.details, 160) };
  }).filter((m) => m.label || m.details);
}

export function cleanLook(raw: unknown): InvoiceLook {
  const o = (raw ?? {}) as Record<string, unknown>;
  const logo = str(o.logo, 500);
  return {
    template: (["clean", "bold", "classic"] as const).includes(o.template as InvoiceTemplate) ? (o.template as InvoiceTemplate) : DEFAULT_LOOK.template,
    colour: HEX.test(String(o.colour)) ? String(o.colour) : DEFAULT_LOOK.colour,
    font: (String(o.font) in FONTS ? o.font : DEFAULT_LOOK.font) as FontKey,
    logo: /^https:\/\//.test(logo) ? logo : "",
    stamp: o.stamp === undefined ? DEFAULT_LOOK.stamp : Boolean(o.stamp),
    pdf: o.pdf === undefined ? DEFAULT_LOOK.pdf : Boolean(o.pdf),
  };
}

export function cleanBilling(raw: unknown): Required<Billing> {
  const o = (raw ?? {}) as Record<string, unknown>;
  const cur = String(o.currency ?? "").toUpperCase();
  const due = Number(o.dueDays);
  return {
    tagline: str(o.tagline, 80),
    currency: (CURRENCY_LIST as string[]).includes(cur) ? (cur as Currency) : "GHS",
    dueDays: Number.isFinite(due) ? Math.min(365, Math.max(0, Math.round(due))) : 14,
    pay: cleanPay(o.pay),
    look: cleanLook(o.look),
  };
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
    tax_percent: Number(row.tax_percent) || 0,
    deposit_percent: Number(row.deposit_percent) || 0,
    pay_ids: Array.isArray(row.pay_ids) ? (row.pay_ids as unknown[]).map(String) : [],
    views: Number(row.views) || 0,
    client: (row.client as InvoiceRow["client"]) ?? null,
    payments,
  };
}

/** The ways to pay that show on this invoice, in the owner's order. */
export const payFor = (inv: Pick<InvoiceRow, "pay_ids">, all: PayMethod[]) => all.filter((m) => inv.pay_ids.includes(m.id));

/** True when the error means migration 0006 hasn't been run yet. */
export const missingTables = (message?: string | null) =>
  Boolean(message && /invoice|relation .* does not exist|schema cache|billing/i.test(message) && /does not exist|schema cache|could not find/i.test(message));
