import { COUNTRY_CURRENCY, CURRENCY_TABLE, ALL_CURRENCY_CODES } from "@/lib/world";

/**
 * Money. Any currency in the world can be on an invoice; prices for Rink's own plans are the same everywhere,
 * shown in the visitor's currency.
 *
 * The plan prices below are written out, not calculated, for the three currencies Rink started with, so every price is a clean whole number.
 * Working rates when they were set (November 2026), to re-check before charging anyone:
 *   GH₵11.6 per US$1 (mid-market, early November 2026)
 *   ₦1,400 per US$1 (quotes range from about ₦1,330 to ₦1,550, so this is a middle figure)
 * US$ is the cedi price divided by 11.6 and rounded to the nearest dollar.
 * ₦ is the same amount rounded to the nearest ₦100.
 * Every other currency is the US$ price times the rate in RATES, rounded to a clean number (see niceRound).
 */
export type Currency = string;

export const CURRENCIES: Record<string, { symbol: string; label: string; where: string }> = {
  ...CURRENCY_TABLE,
  GHS: { symbol: "GH₵", label: "Ghana cedis", where: "Ghana" },
  NGN: { symbol: "₦", label: "Nigerian naira", where: "Nigeria" },
  USD: { symbol: "US$", label: "US dollars", where: "United States and many other places" },
};

/** The short plain name, for a sentence: "Who still owes you in cedis". */
export const CURRENCY_WORD: Record<string, string> = new Proxy({ GHS: "cedis", NGN: "naira", USD: "US dollars" } as Record<string, string>, {
  get: (t, k: string) => t[k] ?? CURRENCIES[k]?.label ?? k,
});

/** Every currency an invoice can be in. */
export const CURRENCY_LIST: string[] = ALL_CURRENCY_CODES;

/** The currency a country uses. A country we do not know, or no country, is US dollars. */
export function currencyForCountry(country: string | null | undefined): Currency {
  return COUNTRY_CURRENCY[(country ?? "").toUpperCase()] ?? "USD";
}

/**
 * A sensible time zone for "today" when an account has not saved one: where the money is from (cedis: Ghana, naira: Nigeria).
 * Dollars have no single place, so they use UTC. Used by the daily reminder run so "due today" is the owner's today.
 */
export function defaultTimeZone(c: Currency | string | null | undefined): string {
  return c === "GHS" ? "Africa/Accra" : c === "NGN" ? "Africa/Lagos" : c === "KES" ? "Africa/Nairobi" : c === "ZAR" ? "Africa/Johannesburg" : "UTC";
}

export const parseCurrency = (v: unknown): Currency | null => {
  const s = String(v ?? "").toUpperCase();
  return CURRENCY_LIST.includes(s) ? s : null;
};

export type PaidPlan = "starter" | "pro";

/** US$ for each plan: [billed yearly, billed monthly], both per month. The one price everything else follows. */
const USD_PRICES: Record<PaidPlan, [number, number]> = { starter: [3, 4], pro: [6, 8] };

/** Working rates: how many of each currency is US$1 (early November 2026). Re-check before charging anyone. */
export const RATES: Record<string, number> = {
  GHS: 11.6, NGN: 1400, KES: 129, ZAR: 18, UGX: 3700, TZS: 2600, RWF: 1400, ZMW: 27, XOF: 600, XAF: 600, EGP: 50, MAD: 9.8, ETB: 125,
  GBP: 0.78, EUR: 0.92, CAD: 1.38, AUD: 1.52, AED: 3.67, SAR: 3.75, INR: 84, BRL: 5.5, MXN: 18, JPY: 150, CNY: 7.2, CHF: 0.88, SEK: 10.5,
  NOK: 10.7, DKK: 6.9, PLN: 4, TRY: 34, PHP: 57, IDR: 15800, PKR: 280, BDT: 120, NZD: 1.65, SGD: 1.34, USD: 1,
};

/** A price that looks like a price: 903 becomes 900, 12,950 becomes 13,000, under 10 goes to the nearest half: 4.4 becomes 4.5. */
export function niceRound(n: number): number {
  if (n < 10) return Math.max(1, Math.round(n * 2) / 2);
  if (n < 100) return Math.round(n / 5) * 5 || Math.round(n);
  if (n < 1000) return Math.round(n / 10) * 10;
  if (n < 10000) return Math.round(n / 100) * 100;
  if (n < 100000) return Math.round(n / 500) * 500;
  return Math.round(n / 1000) * 1000;
}

const stepFor = (n: number) => (n <= 10 ? 0.5 : n <= 100 ? 5 : n <= 1000 ? 10 : n <= 10000 ? 100 : n <= 100000 ? 500 : 1000);
/** [yearly, monthly] in another currency. Yearly is always a step cheaper than monthly, even when rounding would make them equal. */
function derived(usd: [number, number], rate: number): [number, number] {
  const m = niceRound(usd[1] * rate);
  let y = niceRound(usd[0] * rate);
  if (y >= m) y = m - stepFor(m);
  return [y, m];
}

/** [billed yearly, billed monthly], both per month */
export const PRICES: Record<string, Record<PaidPlan, [number, number]>> = {
  // Ghana pays cedis at a fixed, hand-set GH₵12 per US$1 (owner, 16 Dec 2026). Review the rate every 2 to 3 months.
  GHS: { starter: [36, 48], pro: [72, 96] },
  USD: USD_PRICES,
  ...Object.fromEntries(Object.keys(RATES).filter((c) => !["GHS", "USD"].includes(c)).map((c) => [c, {
    starter: derived(USD_PRICES.starter, RATES[c]),
    pro: derived(USD_PRICES.pro, RATES[c]),
  }])),
};

/** The currencies the landing page can show prices in (the ones in PRICES). */
export const PRICE_CURRENCIES: string[] = Object.keys(PRICES);

export const money = (c: Currency, n: number) => `${CURRENCIES[c]?.symbol ?? `${c} `}${new Intl.NumberFormat("en-US", Number.isInteger(n) ? undefined : { minimumFractionDigits: 2 }).format(n)}`;

/**
 * What a person PAYS in (subscriptions). US dollars unless their country is Ghana, which pays in cedis.
 * Naira stays out of billing: the payment account is Ghana-based and can charge cedis and dollars only.
 * (currencyForCountry above is still used for invoices and the public price list.)
 */
export type BillingCurrency = "GHS" | "USD";
export const billingCurrency = (country: string | null | undefined): BillingCurrency => ((country ?? "").toUpperCase() === "GH" ? "GHS" : "USD");
