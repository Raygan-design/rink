import { ALL_COUNTRIES } from "@/lib/world";
import { billingCurrency, money, PRICES, type BillingCurrency, type PaidPlan } from "@/lib/currency";

/** Plan, payment methods and receipts: the rules, with no database in them (so they can be tested). */

export type Period = "monthly" | "yearly";
export type MethodKind = "card" | "momo";
export type Brand = "visa" | "mastercard" | "mtn" | "telecel" | "airteltigo";

export interface Method {
  id: string;
  kind: MethodKind;
  brand: Brand;
  last4: string;
  masked: string;
  exp_month: number | null;
  exp_year: number | null;
  nickname: string | null;
  is_default: boolean;
  is_backup: boolean;
}

export interface Sub {
  plan: PaidPlan;
  period: Period;
  currency: BillingCurrency;
  amount: number;
  status: "active" | "past_due";
  period_end: string;
  cancel_at_period_end: boolean;
  method_id: string | null;
  last_failed_at: string | null;
}

export interface Receipt {
  id: string; plan: string; period: string; currency: string; amount: number; status: "paid" | "failed"; method_label: string | null; created_at: string;
  /** after migration 0045 */
  receipt_no?: number | null; period_start?: string | null; period_end?: string | null; method_kind?: MethodKind | null; method_last4?: string | null;
}

export const NETWORKS: { brand: "mtn" | "telecel" | "airteltigo"; name: string }[] = [
  { brand: "mtn", name: "MTN MoMo" }, { brand: "telecel", name: "Telecel Cash" }, { brand: "airteltigo", name: "AirtelTigo Money" },
];
export const networkName = (b: string) => NETWORKS.find((n) => n.brand === b)?.name ?? "Mobile money";

/** Every country in the world, A to Z (see world.ts). */
export const COUNTRIES: { code: string; name: string }[] = ALL_COUNTRIES;
export const isCountry = (c: unknown): c is string => typeof c === "string" && COUNTRIES.some((x) => x.code === c);
export const countryName = (c: string | null | undefined) => COUNTRIES.find((x) => x.code === (c ?? "").toUpperCase())?.name ?? "Other";

export const CURRENCY_NAME: Record<BillingCurrency, string> = { GHS: "cedis (GH₵)", USD: "US dollars (US$)" };
/** Prices are shown in US$ everywhere. Mobile money (Ghana only) is charged in cedis at a fixed rate: this says how much. */
export const momoLine = (plan: PaidPlan, period: Period) =>
  `Mobile money in Ghana: ${momoAmount(plan, period)}.`;
/** "GH₵36 a month, GH₵432 billed yearly" */
export const momoAmount = (plan: PaidPlan, period: Period) =>
  `${fmtMoney("GHS", perMonth(plan, "GHS", period))} a month, ${billedLine(period, "GHS", chargeFor(plan, "GHS", period)).replace(/^Billed/, "billed")}`;
/** Both plans on one line, for the foot of a plan list. */
export const momoBoth = (period: Period) =>
  `Mobile money in Ghana: Starter ${momoAmount("starter", period)}. Pro ${momoAmount("pro", period)}.`;

/**
 * The ONE quiet line under every price, everywhere (landing page, plan windows, upgrade windows, Settings):
 * "US$36 billed yearly" or "Billed monthly". `amount` is what one period costs.
 */
export const billedLine = (period: Period, currency: BillingCurrency, amount: number) =>
  period === "yearly" ? `${fmtMoney(currency, amount)} billed yearly` : "Billed monthly";
/** The plan version of billedLine, from the price table. */
export const billedFor = (plan: PaidPlan, currency: BillingCurrency, period: Period) => billedLine(period, currency, chargeFor(plan, currency, period));
/** "Save US$12 a year": what paying yearly saves on a plan (shown only while Yearly is picked). */
export const saveYearLine = (plan: PaidPlan, currency: BillingCurrency) => {
  const [y, m] = PRICES[currency][plan];
  return `Save ${fmtMoney(currency, (m - y) * 12)} a year`;
};
/** The pill on the Yearly side of the switch: "Save 25%" (from PRICES, never typed by hand), "Save up to 25%" when plans differ. */
export function saveTag(plans: PaidPlan[], currency: BillingCurrency): string | undefined {
  const pct = plans.map((k) => { const [y, m] = PRICES[currency][k]; return Math.round((1 - y / m) * 100); });
  const hi = Math.max(...pct), lo = Math.min(...pct);
  return hi > 0 ? `Save ${hi === lo ? "" : "up to "}${hi}%` : undefined;
}
/** What you are charged in, by how you pay: mobile money is cedis, a card is US dollars. */
export const chargeCurrencyFor = (kind: string | null | undefined): BillingCurrency => (kind === "momo" ? "GHS" : "USD");

/** What one period costs, whole numbers (see the table in currency.ts). Yearly is twelve months at the yearly rate. */
export function chargeFor(plan: PaidPlan, currency: BillingCurrency, period: Period): number {
  const [y, m] = PRICES[currency][plan];
  return period === "yearly" ? y * 12 : m;
}
export const perMonth = (plan: PaidPlan, currency: BillingCurrency, period: Period) => PRICES[currency][plan][period === "yearly" ? 0 : 1];
export const fmtMoney = (currency: BillingCurrency, n: number) => money(currency, n);

export function addPeriod(from: Date, period: Period): Date {
  const d = new Date(from);
  const day = d.getUTCDate();
  // 31 Jan + 1 month is 28 Feb (not 3 Mar): go to the 1st, move, then put the day back, but never past the month's end
  d.setUTCDate(1);
  if (period === "yearly") d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/** "Visa ending 4242" / "MTN MoMo 024 *** 4567" (or the person's own name for it). */
export function methodTitle(m: Pick<Method, "masked" | "nickname">): string { return m.nickname?.trim() || m.masked; }

export function maskCard(brand: "visa" | "mastercard", last4: string) { return `${brand === "visa" ? "Visa" : "Mastercard"} ending ${last4}`; }
/** Phone numbers are never shown in full: first 3 and last 4 digits. */
export function maskMomo(brand: "mtn" | "telecel" | "airteltigo", national: string) {
  const d = ghanaNumber(national) ?? national.replace(/\D/g, "").replace(/^0/, "");
  return `${networkName(brand)} 0${d.slice(0, 2)} *** ${d.slice(-4)}`;
}
/** Ghana numbers: 9 digits after the 0 or +233, starting 2 or 5. Returns the 9 digits, or null. */
export function ghanaNumber(input: string): string | null {
  let d = input.replace(/[^\d]/g, "");
  if (d.startsWith("233")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  return /^[25]\d{8}$/.test(d) ? d : null;
}

export type Expiry = "ok" | "soon" | "expired";
/** Cards: expired once the month after the expiry month starts; "soon" in the month before it ends. */
export function expiryState(m: Pick<Method, "kind" | "exp_month" | "exp_year">, now = new Date()): Expiry {
  if (m.kind !== "card" || !m.exp_month || !m.exp_year) return "ok";
  const end = Date.UTC(m.exp_year, m.exp_month, 1); // first moment after the expiry month
  if (now.getTime() >= end) return "expired";
  const soonFrom = Date.UTC(m.exp_year, m.exp_month - 1, 1) - 31 * 86400_000; // about a month before the expiry month starts, through its end
  return now.getTime() >= soonFrom ? "soon" : "ok";
}

export type RemoveCheck = { ok: true } | { ok: false; why: "default" | "only" };
/** A method can go unless it is the default (pick a new one first) or the only one while a paid plan is running. */
export function canRemove(methods: Method[], id: string, paid: boolean): RemoveCheck {
  const m = methods.find((x) => x.id === id);
  if (!m) return { ok: true };
  if (paid && methods.length <= 1) return { ok: false, why: "only" };
  if (m.is_default && methods.length > 1) return { ok: false, why: "default" };
  return { ok: true };
}

/** Which method to charge, in order: the default, then the backup. Expired cards are skipped. */
export function chargeOrder(methods: Method[], now = new Date()): Method[] {
  const ok = (m: Method) => expiryState(m, now) !== "expired";
  return [methods.find((m) => m.is_default), methods.find((m) => m.is_backup)].filter((m): m is Method => !!m && ok(m));
}

export type SubView = "free" | "active" | "ending" | "ends_soon" | "failed";
/** What state the Plan and billing page is in. A mobile money plan is "ends_soon" in its last 3 days. */
export function subView(sub: Sub | null, methods: Method[], now = new Date()): SubView {
  if (!sub) return "free";
  if (sub.status === "past_due") return (sub as SubRow).past_due_reason === "momo" ? "ends_soon" : "failed";
  if (sub.cancel_at_period_end) return "ending";
  const left = new Date(sub.period_end).getTime() - now.getTime();
  const m = methods.find((x) => x.id === sub.method_id);
  if (m?.kind === "momo" && left <= 3 * 86400_000) return "ends_soon";
  return "active";
}

export const dayLong = (iso: string | Date) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/* ───────────── renewals, retries, switching plans (pure; billing-server.ts does the database part) ───────────── */

export const DAY = 86400_000;
/** How long a plan is kept after a payment fails (or mobile money runs out) before the page moves to Free. */
export const GRACE_DAYS = 7;
/** Days after the first failed payment on which we try the card again (inside the grace days). */
export const RETRY_DAYS = [1, 3, 6] as const;
/** Mobile money is reminded this many days before the period ends. */
export const REMIND_DAYS = 3;

export type PlanRank = 0 | 1 | 2;
export const planRank = (p: string): PlanRank => (p === "pro" || p === "studio" ? 2 : p === "starter" ? 1 : 0);

/** Extra fields the subscription row has after migration 0045. All optional so an older row still reads. */
export interface SubRow extends Sub {
  card_fallback?: boolean | null;
  pending_plan?: PaidPlan | null;
  pending_period?: Period | null;
  retry_count?: number | null;
  past_due_reason?: "failed" | "momo" | null;
  reminder_sent_for?: string | null;
}

export function subtractPeriod(from: Date, period: Period): Date {
  const d = new Date(from);
  if (period === "yearly") d.setUTCFullYear(d.getUTCFullYear() - 1);
  else d.setUTCMonth(d.getUTCMonth() - 1);
  return d;
}

/**
 * The dates of the period a renewal pays for. Normally it starts where the old one ended, so the billing day
 * stays the same. After a long gap (more than the grace days, e.g. nobody ran the renewal for months) we charge
 * ONCE and the new period starts now: never one charge per missed month.
 */
export function renewalWindow(oldEnd: Date, period: Period, now = new Date()): { start: Date; end: Date } {
  if (now.getTime() - oldEnd.getTime() <= GRACE_DAYS * DAY) {
    const end = addPeriod(oldEnd, period);
    if (end.getTime() > now.getTime()) return { start: oldEnd, end };
  }
  return { start: now, end: addPeriod(now, period) };
}

/** True once the grace days after the first failed payment are over. */
export const graceOver = (lastFailedAt: string | null | undefined, now = new Date()) =>
  !!lastFailedAt && now.getTime() - new Date(lastFailedAt).getTime() > GRACE_DAYS * DAY;
export const graceEndsOn = (lastFailedAt: string) => new Date(new Date(lastFailedAt).getTime() + GRACE_DAYS * DAY);

/** A failed card is tried again on day 1, 3 and 6 after the first failure. retryCount = tries already made. */
export function retryDue(lastFailedAt: string | null | undefined, retryCount: number, now = new Date()): boolean {
  if (!lastFailedAt || retryCount >= RETRY_DAYS.length) return false;
  return now.getTime() >= new Date(lastFailedAt).getTime() + RETRY_DAYS[retryCount] * DAY;
}

/**
 * Who pays a renewal without the person being there. A card default renews by itself (then a card backup if the
 * default card expired). Mobile money is approved on the phone each time, so it never renews by itself, and a
 * backup card is ONLY used for a mobile money plan when the person switched on "Use my card if mobile money
 * isn't available" (card_fallback). Returns null when nothing may be charged.
 */
export function autoPayer(methods: Method[], cardFallback: boolean, now = new Date()): { payer: Method | null; momo: boolean } {
  const def = methods.find((m) => m.is_default);
  const order = chargeOrder(methods, now);
  if (def?.kind === "momo") return { payer: cardFallback ? order.find((m) => m.kind === "card") ?? null : null, momo: true };
  const card = order.find((m) => m.kind === "card") ?? null;
  return { payer: card, momo: !card && order.some((m) => m.kind === "momo") };
}

export type Step =
  | { t: "none" }
  | { t: "remind" }
  | { t: "end" }
  | { t: "charge"; payer: Method; retry: boolean }
  | { t: "lapse" }
  | { t: "fail"; retry: boolean }
  | { t: "wait" };

/** What the daily run (and opening Settings) should do for one subscription. One step per run. */
export function planStep(sub: SubRow, methods: Method[], now = new Date()): Step {
  const end = new Date(sub.period_end).getTime();
  const { payer, momo } = autoPayer(methods, !!sub.card_fallback, now);
  if (sub.status === "past_due") {
    if (graceOver(sub.last_failed_at, now)) return { t: "end" };
    if (sub.past_due_reason === "momo") return { t: "wait" };
    if (!retryDue(sub.last_failed_at, sub.retry_count ?? 0, now)) return { t: "wait" };
    return payer ? { t: "charge", payer, retry: true } : { t: "fail", retry: true };
  }
  if (now.getTime() < end) {
    const left = end - now.getTime();
    if (!sub.cancel_at_period_end && momo && !payer && left <= REMIND_DAYS * DAY && sub.reminder_sent_for !== sub.period_end) return { t: "remind" };
    return { t: "none" };
  }
  if (sub.cancel_at_period_end) return { t: "end" };
  if (payer) return { t: "charge", payer, retry: false };
  return momo ? { t: "lapse" } : { t: "fail", retry: false };
}

/** What the next renewal charges: a downgrade or a period switch waiting for the end of the period comes in now. */
export function renewalTerms(sub: SubRow): { plan: PaidPlan; period: Period; amount: number } {
  const plan = (sub.pending_plan ?? (sub.plan === ("studio" as string) ? "pro" : sub.plan)) as PaidPlan;
  const period = sub.pending_period ?? sub.period;
  const changed = !!sub.pending_plan || !!sub.pending_period;
  return { plan, period, amount: changed ? chargeFor(plan, sub.currency, period) : Number(sub.amount) };
}

export type Quote =
  | { kind: "same" }
  | { kind: "upgrade"; charge: number; credit: number; full: number; share: number }
  | { kind: "downgrade"; on: string };

/**
 * Switching plans. Upgrade: pay the difference now for the days left (the unused part of what you paid is taken
 * off), and the end date stays. Downgrade: nothing is charged; you keep the plan you paid for until the end of
 * the period, then the cheaper plan starts. Amounts are whole numbers in the currency the plan is paid in.
 */
export function switchQuote(sub: Pick<Sub, "plan" | "period" | "amount" | "period_end" | "currency">, to: PaidPlan, now = new Date()): Quote {
  const from = planRank(sub.plan), want = planRank(to);
  if (from === want) return { kind: "same" };
  if (want < from) return { kind: "downgrade", on: sub.period_end };
  const end = new Date(sub.period_end), start = subtractPeriod(end, sub.period);
  const share = Math.min(1, Math.max(0, (end.getTime() - now.getTime()) / Math.max(1, end.getTime() - start.getTime())));
  const full = chargeFor(to, sub.currency, sub.period);
  const credit = Math.round(Number(sub.amount) * share);
  return { kind: "upgrade", charge: Math.max(0, Math.round(full * share) - credit), credit, full, share };
}

/** May "Pay now" run? Only for a failed payment, or mobile money in its last days (or just run out). */
export function canPayNow(sub: SubRow, methods: Method[], now = new Date()): boolean {
  if (sub.status === "past_due") return true;
  if (sub.cancel_at_period_end) return false;
  const m = methods.find((x) => x.id === sub.method_id) ?? methods.find((x) => x.is_default);
  return m?.kind === "momo" && new Date(sub.period_end).getTime() - now.getTime() <= REMIND_DAYS * DAY;
}

/**
 * One key per thing that may be charged, so the same charge can never be stored twice (two tabs, a double tap,
 * the daily run and the page at the same moment). The database refuses a second payment with the same key.
 */
export function idemKey(kind: "start" | "renew" | "upgrade" | "fail", userId: string, ...parts: (string | number)[]): string {
  return [kind, userId, ...parts.map((p) => String(p))].join(":");
}
/** Timestamps from the database come back in different spellings; keys use one. */
export const isoKey = (t: string | Date) => new Date(t).toISOString();

/** Receipt numbers: RNK-000123. */
export const receiptNumber = (n: number | string | null | undefined) => (n == null || n === "" ? "" : `RNK-${String(n).padStart(6, "0")}`);
