import { BRAND } from "@/lib/brand";
import { currencyForCountry, type Currency } from "@/lib/currency";
import {
  daysBetween, dueText, isOpenStatus, money, niceDate, paidSoFar, round2, shownStatus, todayISO, totals,
  type ClientRow, type InvoiceRow, type ShownStatus,
} from "@/lib/invoices";

/**
 * Turns invoices into the numbers on the Invoices and Clients screens.
 * Money is only added up within one currency; other currencies are listed separately.
 */

/** The currency totals are added up in: the one used most, else the one saved on the page, else the account's country, else cedis (Rink starts in Ghana). */
export function mainCurrency(invoices: (Pick<InvoiceRow, "currency"> & { status?: string })[], billing?: { currency?: Currency } | null, country?: string | null): Currency {
  const counts = new Map<Currency, number>();
  // cancelled invoices don't count, so one cancelled dollar invoice can't outvote the real cedi ones
  const live = invoices.filter((i) => i.status !== "cancelled");
  for (const i of live.length ? live : invoices) counts.set(i.currency, (counts.get(i.currency) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return top?.[0] ?? billing?.currency ?? (country ? currencyForCountry(country) : "GHS");
}

/** Every currency the owner has invoiced in (not counting cancelled ones), the one used most first. */
export function currenciesUsed(invoices: Pick<InvoiceRow, "currency" | "status">[]): Currency[] {
  const counts = new Map<Currency, number>();
  for (const i of invoices) if (i.status !== "cancelled") counts.set(i.currency, (counts.get(i.currency) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

export interface Summary {
  currency: Currency;
  paidThisMonth: number;
  /** percent change on last month, or null when there is nothing to compare */
  change: number | null;
  waiting: number;
  waitingCount: number;
  overdue: number;
  overdueCount: number;
  oldestLate: number;
  allTime: number;
  since: string | null;
  /** paid per month, and what is still owed on invoices issued that month */
  months: { label: string; total: number; owed: number }[];
  best: { label: string; total: number } | null;
  owing: { id: string; name: string; amount: number; when: string; late: boolean; draft?: boolean }[];
  /** other currencies with money in them, already formatted */
  others: string[];
}

const monthKey = (iso: string) => iso.slice(0, 7);
const monthLabel = (key: string) => new Date(`${key}-15T12:00:00`).toLocaleDateString("en-GB", { month: "short" });

export function summarize(invoices: InvoiceRow[], currency: Currency, today = todayISO()): Summary {
  const mine = invoices.filter((i) => i.currency === currency && i.status !== "cancelled");
  const payments = mine.flatMap((i) => i.payments ?? []);
  const thisMonth = monthKey(today);
  // the 15th is used so a short month can't spill over (31 March minus a month must be February, not 3 March)
  const lastDate = new Date(`${thisMonth}-15T12:00:00`);
  lastDate.setMonth(lastDate.getMonth() - 1);
  const lastMonth = monthKey(todayISO(lastDate));

  const byMonth = new Map<string, number>();
  for (const p of payments) byMonth.set(monthKey(p.paid_on), round2((byMonth.get(monthKey(p.paid_on)) ?? 0) + p.amount));
  const paidThisMonth = byMonth.get(thisMonth) ?? 0;
  const paidLast = byMonth.get(lastMonth) ?? 0;

  const owedBy = new Map<string, number>();
  for (const inv of mine) {
    const st = shownStatus(inv, today);
    if (!isOpenStatus(st)) continue;
    const k = monthKey(inv.issue_date);
    owedBy.set(k, round2((owedBy.get(k) ?? 0) + Math.max(0, totals(inv).total - paidSoFar(inv))));
  }
  const months: Summary["months"] = [];
  for (let k = 5; k >= 0; k--) {
    const d = new Date(`${today}T12:00:00`);
    d.setDate(15);
    d.setMonth(d.getMonth() - k);
    const key = monthKey(todayISO(d));
    months.push({ label: monthLabel(key), total: byMonth.get(key) ?? 0, owed: owedBy.get(key) ?? 0 });
  }
  let best: Summary["best"] = null;
  for (const [key, total] of byMonth) if (!best || total > best.total) best = { label: new Date(`${key}-15T12:00:00`).toLocaleDateString("en-GB", { month: "long" }), total };

  let waiting = 0, waitingCount = 0, overdue = 0, overdueCount = 0, oldestLate = 0;
  const owingBy = new Map<string, Summary["owing"][number]>();
  for (const inv of mine) {
    const s = shownStatus(inv, today);
    if (!isOpenStatus(s)) continue;
    const left = Math.max(0, round2(totals(inv).total - paidSoFar(inv)));
    if (!left) continue;
    waiting += left; waitingCount++;
    if (s === "overdue") {
      overdue += left; overdueCount++;
      oldestLate = Math.max(oldestLate, daysBetween(inv.due_date!, today));
    }
    const key = inv.client_id ?? inv.id;
    const prev = owingBy.get(key);
    owingBy.set(key, {
      id: inv.id, name: inv.client?.name ?? "No client", amount: round2((prev?.amount ?? 0) + left),
      when: prev?.late || s === "overdue" ? (s === "overdue" ? dueText(inv, today) : prev!.when) : dueText(inv, today),
      late: Boolean(prev?.late) || s === "overdue",
    });
  }

  // a draft is not money anyone owes yet, so it is not listed here (the header total leaves drafts out too)

  const others = new Map<string, number>();
  for (const inv of invoices) if (inv.currency !== currency && inv.status !== "cancelled") others.set(inv.currency, round2((others.get(inv.currency) ?? 0) + paidSoFar(inv)));
  const since = payments.length ? payments.reduce((a, p) => (p.paid_on < a ? p.paid_on : a), payments[0].paid_on) : null;

  return {
    currency, paidThisMonth,
    change: paidLast > 0 ? Math.round(((paidThisMonth - paidLast) / paidLast) * 100) : null,
    waiting: round2(waiting), waitingCount, overdue: round2(overdue), overdueCount, oldestLate,
    allTime: round2(payments.reduce((s, p) => s + p.amount, 0)), since,
    months, best: best && best.total > 0 ? best : null,
    owing: [...owingBy.values()].sort((a, b) => Number(b.late) - Number(a.late) || Number(!!a.draft) - Number(!!b.draft) || b.amount - a.amount).slice(0, 30),
    others: [...others.entries()].filter(([, n]) => n > 0).map(([c, n]) => money(c as Currency, n)),
  };
}

export interface InvoiceListRow {
  id: string;
  number: string;
  client: string;
  what: string;
  amount: string;
  due: string;
  status: ShownStatus;
  href: string;
  /** the link the client opens (rinkbio.com/i/...); a draft has none yet */
  url: string | null;
  /** the client tapped "I have paid this" and it isn't recorded yet */
  saysPaid: boolean;
  /** set when it can be marked paid */
  left: number;
  /** money recorded so far */
  paid: number;
  currency: Currency;
}

export const invoiceHref = (inv: Pick<InvoiceRow, "id" | "status">, base = "/dashboard/invoices") =>
  inv.status === "draft" ? `${base}/${inv.id}/edit` : `${base}/${inv.id}`;

export function listRows(invoices: InvoiceRow[], today = todayISO(), base?: string): InvoiceListRow[] {
  return invoices.map((inv) => {
    const lines = inv.items.filter((i) => i.title.trim());
    const status = shownStatus(inv, today);
    const total = totals(inv).total;
    return {
      id: inv.id, number: inv.number, client: inv.client?.name ?? "",
      what: lines.length ? `${lines[0].title}${lines.length > 1 ? ` · ${lines.length} things` : ""}` : "Nothing added yet",
      amount: money(inv.currency, total), due: isOpenStatus(status) && paidSoFar(inv) > 0 ? `${dueText(inv, today)} · ${money(inv.currency, Math.max(0, round2(total - paidSoFar(inv))))} left` : dueText(inv, today), status, href: invoiceHref(inv, base),
      url: inv.status === "draft" ? null : base?.startsWith("/demo") ? `${BRAND.siteUrl}/demo/i?id=${inv.id}` : `${BRAND.siteUrl}/i/${inv.slug}`,
      saysPaid: Boolean(inv.client_says_paid_at) && inv.status === "sent",
      left: isOpenStatus(status) ? Math.max(0, round2(total - paidSoFar(inv))) : 0,
      paid: status === "cancelled" ? 0 : paidSoFar(inv),
      currency: inv.currency,
    };
  });
}

/** Invoices where the client tapped "I have paid this" and nothing is recorded yet. */
export function saysPaidRows(invoices: InvoiceRow[], base = "/dashboard/invoices") {
  return invoices
    .filter((i) => i.client_says_paid_at && i.status === "sent")
    .sort((a, b) => (a.client_says_paid_at! < b.client_says_paid_at! ? 1 : -1))
    .map((i) => ({
      id: i.id, number: i.number, client: i.client?.name ?? "",
      amount: money(i.currency, totals(i).total), at: i.client_says_paid_at!,
      left: Math.max(0, round2(totals(i).total - paidSoFar(i))), currency: i.currency,
      href: invoiceHref(i, base),
      claimAmount: i.client_paid_amount ? Number(i.client_paid_amount) : null, claimRef: i.client_paid_ref ?? "",
    }));
}

export interface ClientStat {
  id: string;
  name: string;
  email: string;
  phone: string;
  invoices: number;
  paid: string;
  owes: string;
  late: boolean;
  /** for sorting: money paid in the main currency */
  paidMain: number;
  since: string;
  /** average days from sending to paid, when known */
  paysIn: number | null;
  /** invoices that went past their due date: paid late, or late now */
  lateCount: number;
}

/** "June", or "June 2025" when it was another year (Figma F11 "Client since June"). */
const sinceMonth = (iso: string, today: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { month: "long", ...(iso.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) });
};

const joinMoney = (m: Map<Currency, number>) => [...m.entries()].filter(([, n]) => n > 0).map(([c, n]) => money(c, n)).join(" + ");

export function clientStats(clients: ClientRow[], invoices: InvoiceRow[], currency: Currency, today = todayISO()): ClientStat[] {
  return clients.map((c) => {
    const theirs = invoices.filter((i) => i.client_id === c.id && i.status !== "cancelled");
    const paid = new Map<Currency, number>(), owes = new Map<Currency, number>();
    let late = false, lateCount = 0;
    const gaps: number[] = [];
    for (const inv of theirs) {
      paid.set(inv.currency, round2((paid.get(inv.currency) ?? 0) + paidSoFar(inv)));
      const s = shownStatus(inv, today);
      if (isOpenStatus(s)) owes.set(inv.currency, round2((owes.get(inv.currency) ?? 0) + Math.max(0, totals(inv).total - paidSoFar(inv))));
      if (s === "overdue") { late = true; lateCount++; }
      else if (inv.status === "paid" && inv.due_date && inv.paid_at && inv.paid_at.slice(0, 10) > inv.due_date) lateCount++;
      if (inv.status === "paid" && inv.sent_at && inv.paid_at) gaps.push(Math.max(0, daysBetween(inv.sent_at.slice(0, 10), inv.paid_at.slice(0, 10))));
    }
    return {
      id: c.id, name: c.name, email: c.email, phone: c.phone, invoices: theirs.length,
      paid: joinMoney(paid) || money(currency, 0), owes: joinMoney(owes) || "—", late,
      paidMain: paid.get(currency) ?? 0, since: sinceMonth(c.created_at, today),
      paysIn: gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null,
      lateCount,
    };
  }).sort((a, b) => b.paidMain - a.paidMain || a.name.localeCompare(b.name));
}

/* ───────────────────────── periods (Figma F2: the period bar)
   This month · Last month · 3 months · This year · All time, or one month
   picked from the list ("2026-08"). Dates are ISO days, both ends included. */

export type PeriodKey = "this-month" | "last-month" | "3m" | "year" | "all" | string;
export interface Period {
  key: PeriodKey;
  /** "November 2026", "Last 3 months", "All time" */
  label: string;
  /** "last month", "the 3 months before" — for "+12% vs …" */
  before: string;
  from: string | null;
  to: string | null;
  prevFrom: string | null;
  prevTo: string | null;
  /** months to show in the chart, oldest first, and which to highlight */
  chart: string[];
  highlight: string[];
}

const firstOf = (key: string) => `${key}-01`;
const lastOf = (key: string) => { const d = new Date(`${key}-15T12:00:00`); d.setMonth(d.getMonth() + 1, 0); return todayISO(d); };
const shift = (key: string, by: number) => { const d = new Date(`${key}-15T12:00:00`); d.setMonth(d.getMonth() + by); return monthKey(todayISO(d)); };
const longMonth = (key: string) => new Date(`${key}-15T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const span = (end: string, n: number) => Array.from({ length: n }, (_, i) => shift(end, i - n + 1));

export function parsePeriod(v: string | undefined): PeriodKey {
  if (v && (["this-month", "last-month", "3m", "year", "all"].includes(v) || /^\d{4}-(0[1-9]|1[0-2])$/.test(v))) return v;
  return "this-month";
}

export function periodFor(key: PeriodKey, today = todayISO()): Period {
  const now = monthKey(today);
  const month = (k: string, label: string, before: string): Period => ({
    key, label, before, from: firstOf(k), to: lastOf(k), prevFrom: firstOf(shift(k, -1)), prevTo: lastOf(shift(k, -1)),
    chart: span(k > now ? now : (shift(k, 3) > now ? now : shift(k, 3)), 6), highlight: [k],
  });
  if (key === "this-month") return month(now, longMonth(now), "last month");
  if (key === "last-month") return month(shift(now, -1), longMonth(shift(now, -1)), "the month before");
  if (key === "3m") return {
    key, label: "Last 3 months", before: "the 3 months before", from: firstOf(shift(now, -2)), to: lastOf(now),
    prevFrom: firstOf(shift(now, -5)), prevTo: lastOf(shift(now, -3)), chart: span(now, 6), highlight: span(now, 3),
  };
  if (key === "year") {
    const y = now.slice(0, 4);
    return {
      key, label: `This year (${y})`, before: "last year", from: `${y}-01-01`, to: `${y}-12-31`,
      prevFrom: `${Number(y) - 1}-01-01`, prevTo: `${Number(y) - 1}-12-31`, chart: span(`${y}-12` > now ? now : `${y}-12`, 12), highlight: span(now, Number(now.slice(5, 7))),
    };
  }
  if (key === "all") return { key, label: "All time", before: "", from: null, to: null, prevFrom: null, prevTo: null, chart: span(now, 12), highlight: [] };
  return month(key, longMonth(key), "the month before");
}

const inside = (d: string | null | undefined, from: string | null, to: string | null) => !!d && (!from || d >= from) && (!to || d <= to);

export interface PeriodSummary {
  period: Period;
  moneyIn: number;
  /** % against the period before, null when there's nothing to compare */
  moneyChange: number | null;
  sentCount: number;
  sentTotal: number;
  sentChange: number | null;
  owed: number;
  owedCount: number;
  overdue: number;
  overdueCount: number;
  /** days the oldest late one is past its due date */
  oldestLate: number;
  /** money in and still owed per chart month */
  months: { key: string; label: string; total: number; owed: number; on: boolean }[];
  /** months that have invoices, newest first, for "Pick a month" */
  months_with_invoices: { key: string; label: string }[];
}

/** The four numbers, the chart and the month list for one period. */
export function summarizePeriod(invoices: InvoiceRow[], currency: Currency, key: PeriodKey, today = todayISO()): PeriodSummary {
  const p = periodFor(key, today);
  const mine = invoices.filter((i) => i.currency === currency && i.status !== "cancelled");
  const payments = mine.flatMap((i) => i.payments ?? []);
  const paidIn = (from: string | null, to: string | null) => round2(payments.filter((x) => inside(x.paid_on, from, to)).reduce((s, x) => s + x.amount, 0));
  const sentIn = (from: string | null, to: string | null) => mine.filter((i) => i.status !== "draft" && inside(i.issue_date, from, to));
  const pctChange = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

  const moneyIn = paidIn(p.from, p.to);
  const sent = sentIn(p.from, p.to);
  const sentTotal = round2(sent.reduce((s, i) => s + totals(i).total, 0));
  let owed = 0, owedCount = 0, overdue = 0, overdueCount = 0, oldestLate = 0;
  for (const inv of sent) {
    const st = shownStatus(inv, today);
    if (!isOpenStatus(st)) continue;
    const left = Math.max(0, round2(totals(inv).total - paidSoFar(inv)));
    if (!left) continue;
    owed += left; owedCount++;
    if (st === "overdue") { overdue += left; overdueCount++; oldestLate = Math.max(oldestLate, daysBetween(inv.due_date!, today)); }
  }
  // late invoices count and show in every period: money you are owed doesn't go away because the month changed
  const inSent = new Set(sent.map((i) => i.id));
  for (const inv of mine) {
    if (inv.status === "draft" || inSent.has(inv.id) || shownStatus(inv, today) !== "overdue") continue;
    const left = Math.max(0, round2(totals(inv).total - paidSoFar(inv)));
    if (!left) continue;
    owed += left; owedCount++; overdue += left; overdueCount++;
    oldestLate = Math.max(oldestLate, daysBetween(inv.due_date!, today));
  }
  const hasPrev = p.prevFrom !== null;
  const prevSent = hasPrev ? sentIn(p.prevFrom, p.prevTo) : [];

  const owedBy = new Map<string, number>();
  for (const inv of mine) {
    const st = shownStatus(inv, today);
    if (!isOpenStatus(st)) continue;
    const k = monthKey(inv.issue_date);
    owedBy.set(k, round2((owedBy.get(k) ?? 0) + Math.max(0, totals(inv).total - paidSoFar(inv))));
  }
  const months = p.chart.map((k) => ({
    key: k, label: monthLabel(k), total: paidIn(firstOf(k), lastOf(k)), owed: owedBy.get(k) ?? 0, on: p.highlight.includes(k),
  }));
  const keys = [...new Set(invoices.map((i) => monthKey(i.issue_date)))].sort().reverse();

  return {
    period: p, moneyIn, moneyChange: hasPrev ? pctChange(moneyIn, paidIn(p.prevFrom, p.prevTo)) : null,
    sentCount: sent.length, sentTotal, sentChange: hasPrev ? pctChange(sent.length, prevSent.length) : null,
    owed: round2(owed), owedCount, overdue: round2(overdue), overdueCount, oldestLate,
    months, months_with_invoices: keys.map((k) => ({ key: k, label: longMonth(k) })),
  };
}

/**
 * Invoices made in the period (by their date), for the list, plus every late one from other periods:
 * an unpaid invoice from October still shows in December, so nothing owed is hidden by the month picker.
 */
export function inPeriod(invoices: InvoiceRow[], key: PeriodKey, today = todayISO()): InvoiceRow[] {
  const p = periodFor(key, today);
  return invoices.filter((i) => inside(i.issue_date, p.from, p.to) || isLateOutside(i, today));
}

const isLateOutside = (i: InvoiceRow, today: string) =>
  shownStatus(i, today) === "overdue" && Math.max(0, round2(totals(i).total - paidSoFar(i))) > 0;

/** How many late invoices the list shows that were made outside the chosen period (for the note under the period bar). */
export function lateFromOtherPeriods(invoices: InvoiceRow[], key: PeriodKey, today = todayISO()): number {
  const p = periodFor(key, today);
  return invoices.filter((i) => !inside(i.issue_date, p.from, p.to) && isLateOutside(i, today)).length;
}
