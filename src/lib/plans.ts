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
  /** the full breakdown, shown only when someone taps a locked feature ("See full breakdown"). Check each line against src/lib/plan-limits.ts. */
  details?: string[];
}

export const PLANS: Plan[] = [
  {
    key: "free", name: "Free", yearly: 0, monthly: 0, blurb: "Get your page live",
    features: [
      { t: "Your link-in-bio page", icon: "links" }, { t: "Basic page customisation", icon: "looks" },
      { t: "Short links", icon: "qr" }, { t: "7 days of page insights", icon: "insights" },
    ],
  },
  {
    key: "starter", name: "Starter", yearly: 3, monthly: 4, lead: "Everything in Free, plus", blurb: "For creators who send invoices and collect answers",
    features: [
      { t: "Up to 10 invoices a month", icon: "invoices" }, { t: "Up to 4 forms", icon: "forms" },
      { t: "Up to 10 saved clients", icon: "clients" }, { t: "More page customisation", icon: "looks" },
      { t: "90 days of page insights", icon: "insights" },
    ],
    details: [
      "10 invoices a month", "4 forms, unlimited answers", "10 saved clients and 1 invoice template", "90 days of page insights, with filters and ideas",
      "Up to 3 fonts on your page", "Photo page background", "Countdown and WhatsApp cards", "“Made with Rink” removed on invoices and forms",
    ],
  },
  {
    key: "pro", name: "Pro", yearly: 6, monthly: 8, hot: true, lead: "Everything in Starter, plus", blurb: "For busy creators and businesses with no limits",
    features: [
      { t: "Unlimited invoices, forms, saved clients and templates", icon: "unlimited" }, { t: "Full page customisation", icon: "looks" },
      { t: "Smart page rules", icon: "smart" }, { t: "All-time page insights", icon: "insights" },
      { t: "Data export (CSV) for insights, forms and invoices", icon: "export" }, { t: "Form cards on your page", icon: "cards" },
      { t: "Unlimited QR codes", icon: "qr" },
    ],
    details: [
      "Unlimited invoices, forms and saved clients", "Up to 50 saved invoice templates", "All-time page insights", "Smart page rules", "All 6 fonts",
      "Data export (CSV) for insights, forms and invoices", "Form cards on your page", "QR codes for your page, short links and forms",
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
