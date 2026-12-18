/**
 * THE one place for the words on every lock, limit and upgrade prompt in the dashboard.
 * Change wording here only; screens read it through these helpers.
 *
 * Patterns
 *  - Something Starter unlocks: the button reads "Upgrade to <do the thing>" (e.g. "Upgrade to make invoices"), tag "Starter".
 *  - Something only Pro has: tag "Pro", the title reads "Pro feature: <thing>", and a Starter person's button reads "Upgrade to Pro".
 *  - A limit used up on Starter: "You have used all 10 invoices this month. Upgrade to Pro for unlimited." (UsageBanner).
 *  - A person whose paid plan ended keeps "Renew Starter" / "Pay again" (UsageBanner, UpgradeDialog).
 *  - Buttons: "Upgrade" (never paid), "Upgrade to Pro" (Starter), "Renew Starter" (paid before).
 */
import { FONTS } from "@/lib/font-stacks";
import { FONT_CAPS, fontsMessage, type PlanKey } from "@/lib/plan-limits";

export type PlanTag = "Starter" | "Pro";
export type LockIcon =
  | "invoices" | "forms" | "clients" | "insights" | "download" | "smart" | "design" | "countdown" | "qr" | "footer" | "password" | "photo" | "range";

export interface LockCopy {
  /** the plan that unlocks it */
  tag: PlanTag;
  icon: LockIcon;
  /** "make invoices": finishes "Upgrade to …" */
  doThing: string;
  /** "Invoices": names the thing in "Pro feature: …" and ticks it in the plan comparison */
  noun: string;
  /** one line: why it is locked and what it gives */
  reason: string;
  /** a window title of its own, when "Upgrade to <doThing>" does not read right ("Unlock saved clients") */
  title?: string;
}

export const LOCKS = {
  invoices: { tag: "Starter", icon: "invoices", doThing: "make invoices", noun: "Invoices", reason: "Make an invoice in a minute, send the link on WhatsApp, and tick it off when the money lands." },
  forms: { tag: "Starter", icon: "forms", doThing: "make forms", noun: "Forms", reason: "Collect answers, bookings and orders from one link, and read every answer in one place." },
  invoiceAnalytics: { tag: "Starter", icon: "invoices", doThing: "see invoice analytics", noun: "Invoice analytics", reason: "See what has come in, what is still owed and who owes it." },
  clients: { tag: "Starter", icon: "clients", doThing: "add clients", noun: "Saved clients", title: "Unlock saved clients", reason: "Save the people you bill once, so the next invoice takes two taps." },
  insightRange: { tag: "Starter", icon: "range", doThing: "see more insights", noun: "More page insights", reason: "Look back further than 7 days: 14, 30 and 90 days of visits and clicks." },
  insightRangeLong: { tag: "Pro", icon: "range", doThing: "see all-time insights", noun: "All-time page insights", reason: "See every visit and click since day one, and pick any dates you like." },
  insightFilters: { tag: "Starter", icon: "insights", doThing: "filter your insights", noun: "Insight filters", reason: "Filter your visits by country, city, device, browser or where they came from." },
  insightCsv: { tag: "Pro", icon: "download", doThing: "download your insights", noun: "Insights download (CSV)", reason: "Download your visits and clicks as a spreadsheet." },
  invoiceCsv: { tag: "Pro", icon: "download", doThing: "download your invoices", noun: "Invoices download (CSV)", reason: "Download all your invoices as a spreadsheet for your accountant or your own records." },
  formCsv: { tag: "Pro", icon: "download", doThing: "download your answers", noun: "Answers download (CSV)", reason: "Download every answer as a spreadsheet." },
  smartRules: { tag: "Pro", icon: "smart", doThing: "use Smart rules", noun: "Smart rules", reason: "Show a different card to visitors from TikTok, Instagram, Ghana or anywhere else." },
  qr: { tag: "Starter", icon: "qr", doThing: "make QR codes", noun: "QR codes", reason: "Print a QR code for your page, short links and forms, so phones open them right away." },
  qrScans: { tag: "Starter", icon: "qr", doThing: "see QR scan counts", noun: "QR scan counts", reason: "See how many people scanned your QR code, apart from the ones who tapped the link." },
  footer: { tag: "Starter", icon: "footer", doThing: "hide “Made with Rink”", noun: "Hide “Made with Rink”", reason: "Take the small Rink note off your invoices and forms." },
  linkProtection: { tag: "Starter", icon: "password", doThing: "protect links", noun: "Link password and expiry", reason: "Put a password on a short link, or make it stop working on a date you choose." },
  photoBg: { tag: "Starter", icon: "photo", doThing: "use a photo background", noun: "Photo page background", reason: "Use your own photo behind your page." },
  moreClients: { tag: "Pro", icon: "clients", doThing: "save more clients", noun: "Unlimited saved clients", reason: "Starter keeps 10 saved clients. Pro keeps as many as you like." },
  formCard: { tag: "Pro", icon: "forms", doThing: "add a Form card", noun: "Form card", reason: "Show one of your forms as a card on your page." },
  countdown: { tag: "Starter", icon: "countdown", doThing: "add a Countdown", noun: "Countdown card", reason: "Build hype for a launch with a live countdown." },
  insightIdeas: { tag: "Starter", icon: "insights", doThing: "see ideas for your page", noun: "Ideas for your page", reason: "Plain tips from your own numbers: which card nobody taps, and when to share your link." },
  fonts: { tag: "Starter", icon: "design", doThing: "use more fonts", noun: "More fonts", reason: fontsMessage("free") },
  fontsMore: { tag: "Pro", icon: "design", doThing: "use any fonts", noun: "Unlimited fonts", reason: fontsMessage("starter") },
} as const satisfies Record<string, LockCopy>;

export type LockKey = keyof typeof LOCKS;

/** page card kind (src/lib/blocks.ts) to its lock */
export const CARD_LOCK: Record<string, LockKey> = { form: "formCard", countdown: "countdown" };

/** "Upgrade to make invoices". For a Pro-only thing: "Upgrade to Pro" when you are on Starter, plain "Upgrade" when you are on Free. */
export function lockButton(key: LockKey, plan: PlanKey): string {
  const c: LockCopy = LOCKS[key];
  if (c.tag === "Pro") return plan === "starter" ? "Upgrade to Pro" : "Upgrade";
  return `Upgrade to ${c.doThing}`;
}

/** Window title: "Upgrade to make invoices" or "Pro feature: Smart rules" */
export function lockTitle(key: LockKey): string {
  const c: LockCopy = LOCKS[key];
  return c.title ?? (c.tag === "Pro" ? `Pro feature: ${c.noun}` : `Upgrade to ${c.doThing}`);
}

/** The sentence under the title in the upgrade window. */
export function lockBody(key: LockKey, plan: PlanKey): string {
  const c: LockCopy = LOCKS[key];
  if (c.tag === "Pro") return `${c.reason} ${plan === "starter" ? "It comes with Pro." : "It comes with Pro, along with everything in Starter."}`;
  return `${c.reason} It comes with Starter and Pro.`;
}

/** A tag when a thing is a bit nearer to a day count: the smallest plan that keeps this many days of insights. */
export const rangeLock = (days: number): LockKey => (days > 90 ? "insightRangeLong" : "insightRange");

/** Usage lines for limits (used by UsageBanner and the upgrade window). */
export const limitCopy = {
  invoicesFull: (max: number) => `You have used all ${max} invoices this month`,
  invoicesNear: (used: number, max: number) => `You have used ${used} of ${max} invoices this month`,
  invoicesBody: (resets: string, full: boolean) => `Your count starts again on ${resets}. Upgrade to Pro for unlimited invoices.${full ? " Everything you made stays yours." : ""}`,
  formsFull: (max: number) => `You have used all ${max} forms on Starter`,
  formsBody: "Your forms keep collecting answers. Delete one you no longer need, or upgrade to Pro for unlimited forms.",
  clientsFull: (max: number) => `You have saved all ${max} clients on Starter`,
  clientsBody: "Everyone you saved stays here. Delete a client you no longer need, or upgrade to Pro for unlimited clients.",
  rulesFull: (max: number) => `You have used all ${max} Smart rules`,
} as const;

/** The line under a first-time screen a Free person sees (invoices, forms, clients). */
export const INCLUDED = "Included with Starter and Pro.";

/**
 * A refusal the server sent back as plain words (see friendlyDbError in plan-limits.ts) mapped to the lock it belongs to,
 * so a screen can open the upgrade window instead of showing a bare error. null when it is not a plan refusal.
 */
export function lockForRefusal(message: string | undefined | null): LockKey | null {
  if (!message) return null;
  if (message === fontsMessage("free")) return "fonts";
  if (message === fontsMessage("starter")) return "fontsMore";
  if (message.startsWith("A photo page background is on the Starter plan")) return "photoBg";
  if (message.startsWith("Insights filters are on the Starter plan")) return "insightFilters";
  return null;
}

/** "Free: 1 font to choose from. Starter: 3." (numbers come from FONT_CAPS, never typed by hand) */
export const fontsLine = `Free: ${FONT_CAPS.free} ${FONT_CAPS.free === 1 ? "font" : "fonts"} to choose from. Starter: ${FONT_CAPS.starter}. Pro: all ${Object.keys(FONTS).length}.`;
