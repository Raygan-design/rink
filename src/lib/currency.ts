/**
 * Prices are shown in the visitor's own currency:
 * Ghana sees cedis, Nigeria sees naira, everyone else sees US dollars.
 *
 * The numbers below are written out, not calculated, so every price is a clean whole number.
 * Working rates when they were set (November 2026), to re-check before charging anyone:
 *   GH₵11.6 per US$1 (mid-market, early November 2026)
 *   ₦1,400 per US$1 (quotes range from about ₦1,330 to ₦1,550, so this is a middle figure)
 * US$ is the cedi price divided by 11.6 and rounded to the nearest dollar.
 * ₦ is the same amount rounded to the nearest ₦100.
 */
export type Currency = "GHS" | "NGN" | "USD";

export const CURRENCIES: Record<Currency, { symbol: string; label: string; where: string }> = {
  GHS: { symbol: "GH₵", label: "Ghana cedis", where: "Ghana" },
  NGN: { symbol: "₦", label: "Nigerian naira", where: "Nigeria" },
  USD: { symbol: "US$", label: "US dollars", where: "Everywhere else" },
};

/** The short plain name, for a sentence: "Who still owes you in cedis". */
export const CURRENCY_WORD: Record<Currency, string> = { GHS: "cedis", NGN: "naira", USD: "US dollars" };

export const CURRENCY_LIST = Object.keys(CURRENCIES) as Currency[];

export function currencyForCountry(country: string | null | undefined): Currency {
  const c = (country ?? "").toUpperCase();
  return c === "GH" ? "GHS" : c === "NG" ? "NGN" : "USD";
}

/**
 * A sensible time zone for "today" when an account has not saved one: where the money is from (cedis: Ghana, naira: Nigeria).
 * Dollars have no single place, so they use UTC. Used by the daily reminder run so "due today" is the owner's today.
 */
export function defaultTimeZone(c: Currency | string | null | undefined): string {
  return c === "GHS" ? "Africa/Accra" : c === "NGN" ? "Africa/Lagos" : "UTC";
}

export const parseCurrency = (v: unknown): Currency | null => {
  const s = String(v ?? "").toUpperCase();
  return (CURRENCY_LIST as string[]).includes(s) ? (s as Currency) : null;
};

export type PaidPlan = "starter" | "pro";

/** [billed yearly, billed monthly], both per month */
export const PRICES: Record<Currency, Record<PaidPlan, [number, number]>> = {
  GHS: { starter: [35, 45], pro: [70, 85] },
  NGN: { starter: [4200, 5400], pro: [8400, 10300] },
  USD: { starter: [3, 4], pro: [6, 7] },
};

export const money = (c: Currency, n: number) => `${CURRENCIES[c].symbol}${new Intl.NumberFormat("en-US").format(n)}`;

/**
 * What a person PAYS in (subscriptions). US dollars unless their country is Ghana, which pays in cedis.
 * Naira stays out of billing: the payment account is Ghana-based and can charge cedis and dollars only.
 * (currencyForCountry above is still used for invoices and the public price list.)
 */
export type BillingCurrency = "GHS" | "USD";
export const billingCurrency = (country: string | null | undefined): BillingCurrency => ((country ?? "").toUpperCase() === "GH" ? "GHS" : "USD");
