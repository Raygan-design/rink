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

export interface Receipt { id: string; plan: string; period: string; currency: string; amount: number; status: "paid" | "failed"; method_label: string | null; created_at: string }

export const NETWORKS: { brand: "mtn" | "telecel" | "airteltigo"; name: string }[] = [
  { brand: "mtn", name: "MTN MoMo" }, { brand: "telecel", name: "Telecel Cash" }, { brand: "airteltigo", name: "AirtelTigo Money" },
];
export const networkName = (b: string) => NETWORKS.find((n) => n.brand === b)?.name ?? "Mobile money";

/** Countries to pick from. Ghana is the only one that pays in cedis; every other country pays in US dollars. */
export const COUNTRIES: { code: string; name: string }[] = [
  { code: "GH", name: "Ghana" }, { code: "NG", name: "Nigeria" }, { code: "KE", name: "Kenya" }, { code: "ZA", name: "South Africa" },
  { code: "TZ", name: "Tanzania" }, { code: "UG", name: "Uganda" }, { code: "RW", name: "Rwanda" }, { code: "ZM", name: "Zambia" },
  { code: "ZW", name: "Zimbabwe" }, { code: "SN", name: "Senegal" }, { code: "CI", name: "Côte d'Ivoire" }, { code: "CM", name: "Cameroon" },
  { code: "EG", name: "Egypt" }, { code: "MA", name: "Morocco" }, { code: "ET", name: "Ethiopia" }, { code: "SL", name: "Sierra Leone" },
  { code: "LR", name: "Liberia" }, { code: "GM", name: "Gambia" }, { code: "BJ", name: "Benin" }, { code: "TG", name: "Togo" },
  { code: "GB", name: "United Kingdom" }, { code: "US", name: "United States" }, { code: "CA", name: "Canada" }, { code: "DE", name: "Germany" },
  { code: "FR", name: "France" }, { code: "AE", name: "United Arab Emirates" }, { code: "IN", name: "India" }, { code: "BR", name: "Brazil" },
];
export const isCountry = (c: unknown): c is string => typeof c === "string" && COUNTRIES.some((x) => x.code === c);
export const countryName = (c: string | null | undefined) => COUNTRIES.find((x) => x.code === (c ?? "").toUpperCase())?.name ?? "Other";

export const CURRENCY_NAME: Record<BillingCurrency, string> = { GHS: "cedis (GH₵)", USD: "US dollars (US$)" };
export const countryLine = (country: string | null | undefined) => {
  const c = billingCurrency(country);
  return c === "GHS" ? "Prices are in cedis (GH₵), from your country (Ghana)." : `Prices are in US dollars (US$)${country ? `, from your country (${countryName(country)})` : ", the default"}.`;
};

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
  if (sub.status === "past_due") return "failed";
  if (sub.cancel_at_period_end) return "ending";
  const left = new Date(sub.period_end).getTime() - now.getTime();
  const m = methods.find((x) => x.id === sub.method_id);
  if (m?.kind === "momo" && left <= 3 * 86400_000) return "ends_soon";
  return "active";
}

export const dayLong = (iso: string | Date) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
