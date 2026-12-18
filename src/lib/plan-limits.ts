import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * What each plan includes. Clicks and links are never counted against a plan: every plan
 * gets unlimited links, short links and clicks. The database enforces Smart rules and link
 * protection too (supabase/migrations/0004, 0020), so keep these in sync with it
 * and with src/lib/plans.ts, which is what the pricing page shows.
 * null means no limit.
 */
export type PlanKey = "free" | "starter" | "pro";

export interface Limits {
  smartRules: number | null;
  /** how far back page and link insights can look, in days (invoice history is never limited) */
  historyDays: number;
  /** "All time" and "This year" (looking back past historyDays) */
  allTime: boolean;
  /** password and expiry on short links */
  linkProtection: boolean;
  /** download the analytics, form answers and invoices as a spreadsheet (CSV) */
  csvExport: boolean;
  /** invoices you can SEND in a window (a month counted from your billing day); 0 = none (the plan can't make invoices) */
  invoicesMonth: number | null;
  /** forms you can PUBLISH in a window (a month counted from your billing day); 0 = none */
  forms: number | null;
  /** saved invoice clients */
  clients: number | null;
  /** saved invoice templates */
  templates: number | null;
}

/**
 * THE SWITCH. The one real switch is the DATABASE flag (supabase/migrations/0056: app_flags.plan_limits). On the server,
 * `plansEnforced()` in plan-switch-server.ts reads it (cached 20 s) and screens must get their answer from there:
 *     const on = await plansEnforced();  const limits = limitsFor(plan, on);   // or planNow() / effectiveLimits(plan)
 * This env value (PLAN_LIMITS_ON=1) is ONLY the fallback when the flag cannot be read (no service key, table missing),
 * and a mismatch between the two is logged and sent to Sentry. Do NOT read plansOn() / PLAN_LIMITS in new server code:
 * they look at the env value only, so they show the wrong plan numbers when the env and the database disagree.
 * (PLAN_LIMITS is still used by code that cannot await, e.g. client components; being moved over.)
 */
export const plansOn = () => process.env.PLAN_LIMITS_ON === "1";

/** What each plan gets once paid plans are on sale. Matches the pricing planner and PLAN-GATES.md. */
export const PAID_LIMITS: Record<PlanKey, Limits> = {
  free: { smartRules: 0, historyDays: 7, allTime: false, linkProtection: false, csvExport: false, invoicesMonth: 0, forms: 0, clients: 0, templates: 0 },
  starter: { smartRules: 0, historyDays: 90, allTime: false, linkProtection: true, csvExport: false, invoicesMonth: 10, forms: 4, clients: 10, templates: 1 },
  pro: { smartRules: null, historyDays: 3650, allTime: true, linkProtection: true, csvExport: true, invoicesMonth: null, forms: null, clients: null, templates: null },
};

/** What the app did before the paid limits (nothing about invoices, forms or clients was limited). */
export const LAUNCH_LIMITS: Record<PlanKey, Limits> = {
  free: { smartRules: 1, historyDays: 7, allTime: false, linkProtection: false, csvExport: false, invoicesMonth: null, forms: null, clients: null, templates: 10 },
  starter: { smartRules: 3, historyDays: 30, allTime: false, linkProtection: false, csvExport: true, invoicesMonth: null, forms: null, clients: null, templates: 10 },
  pro: { smartRules: null, historyDays: 3650, allTime: true, linkProtection: false, csvExport: true, invoicesMonth: null, forms: null, clients: null, templates: 10 },
};

export const PLAN_LIMITS: Record<PlanKey, Limits> = plansOn() ? PAID_LIMITS : LAUNCH_LIMITS;

export const PLAN_NAME: Record<PlanKey, string> = { free: "Free", starter: "Starter", pro: "Pro" };

/** The plan to suggest when someone hits a limit. */
export const NEXT_PLAN: Record<PlanKey, PlanKey | null> = { free: "starter", starter: "pro", pro: null };

export const isPlan = (v: unknown): v is PlanKey => v === "free" || v === "starter" || v === "pro";
/** Three plans: Free, Starter and Pro. Anyone still saved as the old "studio" plan counts as Pro. */
export const asPlan = (v: unknown): PlanKey => (v === "studio" ? "pro" : isPlan(v) ? v : "free");

/** The signed-in user's plan. Falls back to Free if anything is missing. */
export async function getPlan(supabase: SupabaseClient, userId: string): Promise<PlanKey> {
  const { data } = await supabase.from("accounts").select("plan").eq("user_id", userId).maybeSingle();
  return asPlan(data?.plan);
}

export const fmtLimit = (n: number | null) => (n === null ? "unlimited" : new Intl.NumberFormat("en-GH").format(n));

const upgradeLine = (plan: PlanKey) => {
  const next = NEXT_PLAN[plan];
  return next ? ` ${PLAN_NAME[next]} gives you more.` : "";
};

/** Starter keeps 10 open drafts at once (the 11th "New invoice" is refused). */
export const DRAFTS_FULL = "You have 10 drafts. Send or delete one to start another.";

/** Turns a database limit error into words a person can act on. Returns null for other errors. */
export function friendlyDbError(message: string, plan: PlanKey = "free"): string | null {
  // A "plan_limit:..." error comes from the database, so it already means the database's limits are in force: the wording
  // uses the paid numbers (PAID_LIMITS), not whatever the app's own env switch says. Smart rules carry their own number.
  const sr = /plan_limit:smart_rules:(\d+)/.exec(message);
  if (message.includes("plan_limit:smart_rules")) { const n = sr ? Number(sr[1]) : PAID_LIMITS[plan].smartRules; return `Your ${PLAN_NAME[plan]} plan includes ${fmtLimit(n)} Smart page ${n === 1 ? "rule" : "rules"}.${upgradeLine(plan)}`; }
  if (message.includes("plan_limit:drafts")) return DRAFTS_FULL;
  if (message.includes("plan_limit:invoices")) return plan === "free" ? "Invoices are on the Starter plan. Upgrade to send them." : `You have sent all ${fmtLimit(PAID_LIMITS[plan].invoicesMonth)} invoices your ${PLAN_NAME[plan]} plan includes this cycle.${upgradeLine(plan)}`;
  if (message.includes("plan_limit:forms")) return plan === "free" ? "Forms are on the Starter plan. Upgrade to build them." : `You have published all ${fmtLimit(PAID_LIMITS[plan].forms)} forms your ${PLAN_NAME[plan]} plan includes this cycle.${upgradeLine(plan)}`;
  if (message.includes("plan_limit:clients")) return plan === "free" ? "Saved clients are on the Starter plan." : `You've saved ${fmtLimit(PAID_LIMITS[plan].clients)} clients, the most your ${PLAN_NAME[plan]} plan keeps.${upgradeLine(plan)}`;
  if (message.includes("plan_feature:card:")) return "That card is on a higher plan. Upgrade to add it.";
  if (message.includes("plan_feature:background_photo")) return "A photo page background is on the Starter plan. Upgrade to use one.";
  if (message.includes("plan_feature:fonts")) return fontsMessage(plan);
  if (message.includes("plan_feature:filters")) return "Insights filters are on the Starter plan. Upgrade to use them.";
  if (message.includes("plan_limit:history")) return "That much history is on a higher plan. Upgrade to look further back.";
  if (message.includes("plan_limit:templates")) return plan === "free" ? "Saved templates are on the Starter plan." : `Your ${PLAN_NAME[plan]} plan keeps ${fmtLimit(PAID_LIMITS[plan].templates)} template${PAID_LIMITS[plan].templates === 1 ? "" : "s"}.${upgradeLine(plan)}`;
  if (message.includes("plan_feature:link_protection")) return "Passwords and expiry dates on short links are not available.";
  if (message.includes("rate_limit:links_day")) return "You've made 300 links today, which is the most for one day. Try again tomorrow.";
  if (message.includes("rate_limit:links")) return "You're creating links very quickly. Please wait a little and try again.";
  if (message.includes("link_locked")) return "This link was paused after reports and can't be turned back on. Write to support if you think that's a mistake.";
  return null;
}

/** How many days of analytics this user's plan can see. */
export async function historyDaysFor(supabase: SupabaseClient, userId: string, on: boolean): Promise<number> {
  // `on` comes from await plansEnforced() in the caller: importing plan-switch-server here broke the browser bundle (it is server-only)
  return limitsFor(await getPlan(supabase, userId), on).historyDays;
}

/**
 * The plain message for a "plan_limit:..." error from the database, when the caller does not know the plan.
 * The number in the error tells us: 0 means the plan cannot make these at all (Free), anything else is Starter.
 */
export function planLimitMessage(message: string): string | null {
  const m = /plan_limit:(invoices|forms|clients|drafts):(\d+)/.exec(message);
  if (!m) return null;
  return friendlyDbError(message, Number(m[2]) === 0 ? "free" : "starter");
}

/**
 * Page cards a plan can add. Form cards are on Pro; Countdown cards are on Starter and Pro. The Tip jar and WhatsApp cards are free.
 * Cards already on a page stay when someone moves to a lower plan; they just can't add new ones (PLAN-GATES.md).
 * Nothing is locked while paid plans are off.
 */
export const CARD_NEEDS: Partial<Record<string, "starter" | "pro">> = { countdown: "starter", form: "pro" };
const RANK: Record<PlanKey, number> = { free: 0, starter: 1, pro: 2 };
/** `on`: are the paid limits switched on? (see switchState: the app switch and the database flag together) */
export function cardNeedsFor(kind: string, plan: PlanKey, on: boolean): "starter" | "pro" | null {
  if (!on) return null;
  const need = CARD_NEEDS[kind];
  return need && RANK[plan] < RANK[need] ? need : null;
}
/** @deprecated reads the env switch only. Use cardNeedsFor(kind, plan, await plansEnforced()). */
export function cardNeeds(kind: string, plan: PlanKey): "starter" | "pro" | null {
  return cardNeedsFor(kind, plan, plansOn());
}

// ───────────────────────── the two switches, and what happens when they disagree
/**
 * The database flag (app_flags.plan_limits) is THE switch: when it can be read, it decides. The env value (PLAN_LIMITS_ON)
 * only counts when `db` is null (flag could not be read: older database, no service key). If the two differ, `mismatch`
 * is true and the caller logs it (once a minute) and reports it to Sentry; the database still wins.
 */
export function switchState(env: boolean, db: boolean | null): { on: boolean; mismatch: boolean } {
  return { on: db ?? env, mismatch: db !== null && env !== db };
}
/** The limits in force for a plan when the switch is `on`. */
export const limitsFor = (plan: PlanKey, on: boolean): Limits => (on ? PAID_LIMITS : LAUNCH_LIMITS)[plan];

// ───────────────────────── Insights filters
/** Filters (country, device, source, QR or link...) in Insights are on Starter and Pro; Free sees the last 7 days unfiltered. */
export const filtersAllowedFor = (plan: PlanKey, on: boolean): boolean => !on || plan !== "free";

// ───────────────────────── fonts
/**
 * "Fonts: Free 1, Starter 3, Pro all" means how many DIFFERENT fonts one page may use: the page font plus any card
 * that picks its own font. Free: one font for the whole page. Starter: up to 3. Pro: any. Nothing already saved is
 * removed or blocked from staying; a change is refused only when it takes the page over the number AND uses more
 * different fonts than before.
 */
export const FONT_CAPS: Record<PlanKey, number | null> = { free: 1, starter: 3, pro: null };
export const fontCapFor = (plan: PlanKey, on: boolean): number | null => (on ? FONT_CAPS[plan] : null);
export function fontsUsed(pageFont: string | null | undefined, cardFonts: (string | null | undefined)[]): number {
  const s = new Set<string>();
  if (pageFont) s.add(pageFont);
  for (const f of cardFonts) if (f) s.add(f);
  return s.size;
}
export function fontChangeBlocked(cap: number | null, before: number, after: number): boolean {
  return cap !== null && after > cap && after > before;
}
export const fontsMessage = (plan: PlanKey) =>
  plan === "free" ? "Your Free plan has 1 font to choose from. Starter has 3 and Pro has all 6." : `Your ${PLAN_NAME[plan]} plan has ${FONT_CAPS[plan]} fonts to choose from. Pro has all 6.`;
export const CARD_NAME: Record<string, string> = { tip: "Tip jar", form: "Form cards", countdown: "Countdown cards" };

// ───────────────────────── pretend payments
/** Project reference of the LIVE database. Pretend payments never run against it, whatever else is set. */
export const LIVE_DB_REF = "qwpekudkjisuptjqwzfz";

/**
 * Pretend payments: only when explicitly switched on AND the app is clearly not the live site. Fails closed:
 * Production on Vercel, an unknown environment running a production build, and anything pointed at the live
 * database all say no. (Pure, so it is tested.)
 */
export function testPaymentsAllowed(e: { flag?: string; vercelEnv?: string; nodeEnv?: string; supabaseUrl?: string }): boolean {
  if (e.flag !== "1") return false;
  if (e.vercelEnv === "production") return false;
  if (!e.vercelEnv && e.nodeEnv === "production") return false;
  if (e.supabaseUrl && e.supabaseUrl.includes(LIVE_DB_REF)) return false;
  return true;
}
