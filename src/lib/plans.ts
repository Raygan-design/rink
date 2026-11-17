/**
 * Plans, priced in Ghana cedis (GH₵).
 * Working rate when these were set: about GH₵11.5 per US$1. Re-check before launch.
 * `soon` marks a feature that is planned but not built yet.
 */
export interface Feature { t: string; soon?: boolean }
export interface Plan {
  key: "free" | "starter" | "pro" | "studio";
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
      { t: "Unlimited links and tiles" }, { t: "List, Bento and Featured layouts" }, { t: "Playground, themes, fonts and card pictures" },
      { t: "YouTube and Spotify players" }, { t: "Short links, 1,000 tracked clicks a month" }, { t: "3 bio links · 1 Smart page rule" },
      { t: "7-day analytics · QR code" }, { t: "“Made with loop” footer" },
    ],
  },
  {
    key: "starter", name: "Starter", yearly: 35, monthly: 45, lead: "Everything in Free, plus",
    features: [
      { t: "10,000 tracked clicks a month" }, { t: "10 bio links · 3 Smart page rules" }, { t: "30-day analytics" },
      { t: "Password and expiry on short links" }, { t: "Schedule tiles", soon: true },
    ],
  },
  {
    key: "pro", name: "Pro", yearly: 70, monthly: 85, hot: true, lead: "Everything in Starter, plus",
    features: [
      { t: "Remove the footer", soon: true }, { t: "Your own domain", soon: true }, { t: "100,000 tracked clicks a month" },
      { t: "Unlimited bio links and Smart rules" }, { t: "12-month analytics + CSV", soon: true },
      { t: "Email sign-up block", soon: true }, { t: "Upload your own fonts", soon: true },
    ],
  },
  {
    key: "studio", name: "Studio", yearly: 175, monthly: 200, lead: "Everything in Pro, plus",
    features: [
      { t: "5 pages for clients", soon: true }, { t: "Team seats", soon: true }, { t: "Unlimited tracked clicks" },
      { t: "All-time analytics" }, { t: "Priority support on WhatsApp" }, { t: "QR with your logo", soon: true },
    ],
  },
];

export const FREE_CLICKS = 1000;
export const cedi = (n: number) => `GH₵${new Intl.NumberFormat("en-GH").format(n)}`;

/** How much cheaper yearly billing is than monthly, in whole percent. */
export const yearlySaving = (p: Plan) => (p.monthly > 0 ? Math.round((1 - p.yearly / p.monthly) * 100) : 0);
/** The biggest saving across the paid plans, for the toggle label. */
export const BEST_SAVING = Math.max(...PLANS.map(yearlySaving));
