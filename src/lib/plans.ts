/**
 * Plans: the one source of plan copy. The landing page, the plan windows in Settings, the upgrade windows and the
 * locked-card window all read from here, so wording and order never drift apart.
 * Every feature listed is live in the app. Do not add a feature here before it works.
 * The yearly and monthly numbers below are US dollars (the prices per currency come from src/lib/currency.ts).
 */
export type FeatureIcon =
  | "links" | "looks" | "players" | "qr" | "insights" | "security" | "examples" | "branding"
  | "invoices" | "forms" | "clients" | "cards" | "background" | "unlimited" | "smart" | "export";
export interface Feature { t: string; icon: FeatureIcon }
export interface Plan {
  key: "free" | "starter" | "pro";
  name: string;
  /** per month, billed yearly */
  yearly: number;
  /** per month, billed monthly */
  monthly: number;
  hot?: boolean;
  lead?: string;
  /** one short line for the top of a pay window */
  blurb: string;
  features: Feature[];
}

export const PLANS: Plan[] = [
  {
    key: "free", name: "Free", yearly: 0, monthly: 0, blurb: "Your page, your links and your QR codes.",
    features: [
      { t: "Unlimited links and tiles", icon: "links" }, { t: "Ready-made looks and 1 font", icon: "looks" },
      { t: "YouTube and Spotify players", icon: "players" }, { t: "Short links and QR codes", icon: "qr" },
      { t: "7 days of page insights", icon: "insights" }, { t: "Two-step sign-in", icon: "security" },
      { t: "See examples of invoices and forms", icon: "examples" }, { t: "“Made with Rink” footer", icon: "branding" },
    ],
  },
  {
    key: "starter", name: "Starter", yearly: 3, monthly: 4, lead: "Everything in Free, plus", blurb: "Invoices and forms for a growing small business.",
    features: [
      { t: "Up to 10 invoices a month", icon: "invoices" }, { t: "Up to 4 forms, unlimited answers", icon: "forms" },
      { t: "Up to 10 saved clients and 1 invoice template", icon: "clients" },
      { t: "90 days of page insights", icon: "insights" }, { t: "Up to 3 fonts on your page", icon: "looks" }, { t: "Remove “Made with Rink” on invoices and forms", icon: "branding" },
      { t: "Countdown and WhatsApp cards", icon: "cards" }, { t: "Photo page backgrounds", icon: "background" },
    ],
  },
  {
    key: "pro", name: "Pro", yearly: 6, monthly: 8, hot: true, lead: "Everything in Starter, plus", blurb: "No limits, plus smart rules and exports.",
    features: [
      { t: "Unlimited invoices, forms, saved clients and templates", icon: "unlimited" }, { t: "All-time page insights", icon: "insights" },
      { t: "Smart page rules", icon: "smart" }, { t: "Every font", icon: "looks" }, { t: "Data export (CSV) for insights, forms and invoices", icon: "export" },
      { t: "Tip jar and form cards", icon: "cards" },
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
