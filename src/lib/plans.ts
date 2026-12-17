/**
 * Plans. The yearly and monthly numbers are US dollars (the real prices per currency come from src/lib/currency.ts).
 * `soon` marks a feature that is planned but not built yet.
 */
export interface Feature { t: string; soon?: boolean }
export interface Plan {
  key: "free" | "starter" | "pro";
  name: string;
  /** per month, billed yearly */
  yearly: number;
  /** per month, billed monthly */
  monthly: number;
  hot?: boolean;
  lead?: string;
  features: Feature[];
}

export const PLANS: Plan[] = [
  {
    key: "free", name: "Free", yearly: 0, monthly: 0,
    features: [
      { t: "Unlimited links and tiles" }, { t: "Ready-made looks and 1 font" },
      { t: "YouTube and Spotify players" }, { t: "Short links and QR codes" },
      { t: "7 days of page insights" }, { t: "Two-step sign-in" }, { t: "See examples of invoices and forms" }, { t: "“Made with Rink” footer" },
    ],
  },
  {
    key: "starter", name: "Starter", yearly: 3, monthly: 4, lead: "Everything in Free, plus",
    features: [
      { t: "Up to 10 invoices a month" }, { t: "Up to 4 forms, unlimited answers" },
      { t: "Up to 10 saved clients and 1 invoice template" },
      { t: "90 days of page insights, 3 fonts" }, { t: "Remove “Made with Rink”", soon: true },
      { t: "Passwords and expiry on links" }, { t: "Countdown and WhatsApp cards" }, { t: "Photo page backgrounds" },
    ],
  },
  {
    key: "pro", name: "Pro", yearly: 6, monthly: 8, hot: true, lead: "Everything in Starter, plus",
    features: [
      { t: "Unlimited invoices, forms, saved clients and templates" }, { t: "All-time page insights" },
      { t: "Smart page rules" }, { t: "Data export (CSV) for insights, forms and invoices" },
      { t: "Tip jar and form cards" },
    ],
  },
];

export const cedi = (n: number) => `GH₵${new Intl.NumberFormat("en-GH").format(n)}`;

/** How much cheaper yearly billing is than monthly, in whole percent. */
export const yearlySaving = (p: Plan) => (p.monthly > 0 ? Math.round((1 - p.yearly / p.monthly) * 100) : 0);
/** The biggest saving across the paid plans, for the toggle label. */
export const BEST_SAVING = Math.max(...PLANS.map(yearlySaving));

import { money, PRICES, type Currency } from "@/lib/currency";

/** Per-month price of a plan in a currency. Free is always 0. */
export function priceOf(p: Plan, c: Currency, yearly: boolean): number {
  if (p.key === "free") return 0;
  const [y, m] = PRICES[c][p.key];
  return yearly ? y : m;
}

export const priceLabel = (p: Plan, c: Currency, yearly: boolean) => money(c, priceOf(p, c, yearly));

/** Whole-percent saving for billing yearly, in that currency. */
export function savingFor(p: Plan, c: Currency): number {
  if (p.key === "free") return 0;
  const [y, m] = PRICES[c][p.key];
  return Math.round((1 - y / m) * 100);
}

export const bestSavingFor = (c: Currency) => Math.max(...PLANS.map((p) => savingFor(p, c)));
