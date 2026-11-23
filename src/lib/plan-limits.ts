import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * What each plan includes. The database enforces bio links, Smart rules and link
 * protection too (supabase/migrations/0004), so keep these numbers in sync with it
 * and with src/lib/plans.ts, which is what the pricing page shows.
 * null means no limit.
 */
export type PlanKey = "free" | "starter" | "pro" | "studio";

export interface Limits {
  /** tracked short-link clicks per calendar month */
  clicks: number | null;
  bioLinks: number | null;
  smartRules: number | null;
  /** how far back analytics can look, in days */
  historyDays: number;
  /** "All time" and "This year" (looking back past historyDays) */
  allTime: boolean;
  /** password and expiry on short links */
  linkProtection: boolean;
  /** download the analytics as a spreadsheet (CSV) */
  csvExport: boolean;
}

export const PLAN_LIMITS: Record<PlanKey, Limits> = {
  free: { clicks: 1_000, bioLinks: 3, smartRules: 1, historyDays: 7, allTime: false, linkProtection: false, csvExport: false },
  starter: { clicks: 10_000, bioLinks: 10, smartRules: 3, historyDays: 30, allTime: false, linkProtection: true, csvExport: true },
  pro: { clicks: 100_000, bioLinks: null, smartRules: null, historyDays: 400, allTime: false, linkProtection: true, csvExport: true },
  studio: { clicks: null, bioLinks: null, smartRules: null, historyDays: 3650, allTime: true, linkProtection: true, csvExport: true },
};

export const PLAN_NAME: Record<PlanKey, string> = { free: "Free", starter: "Starter", pro: "Pro", studio: "Studio" };

/** The plan to suggest when someone hits a limit. */
export const NEXT_PLAN: Record<PlanKey, PlanKey | null> = { free: "starter", starter: "pro", pro: "studio", studio: null };

export const isPlan = (v: unknown): v is PlanKey => v === "free" || v === "starter" || v === "pro" || v === "studio";

/** The signed-in user's plan. Falls back to Free if anything is missing. */
export async function getPlan(supabase: SupabaseClient, userId: string): Promise<PlanKey> {
  const { data } = await supabase.from("accounts").select("plan").eq("user_id", userId).maybeSingle();
  return isPlan(data?.plan) ? data.plan : "free";
}

/** Tracked clicks used this calendar month. */
export async function clicksThisMonth(supabase: SupabaseClient, userId: string): Promise<number> {
  const { data } = await supabase.rpc("clicks_this_month", { uid: userId });
  return Number(data ?? 0);
}

export const fmtLimit = (n: number | null) => (n === null ? "unlimited" : new Intl.NumberFormat("en-GH").format(n));

const upgradeLine = (plan: PlanKey) => {
  const next = NEXT_PLAN[plan];
  return next ? ` ${PLAN_NAME[next]} gives you more.` : "";
};

/** Turns a database limit error into words a person can act on. Returns null for other errors. */
export function friendlyDbError(message: string, plan: PlanKey = "free"): string | null {
  if (message.includes("plan_limit:bio_links")) return `Your ${PLAN_NAME[plan]} plan includes ${fmtLimit(PLAN_LIMITS[plan].bioLinks)} bio links.${upgradeLine(plan)}`;
  if (message.includes("plan_limit:smart_rules")) return `Your ${PLAN_NAME[plan]} plan includes ${fmtLimit(PLAN_LIMITS[plan].smartRules)} Smart page ${PLAN_LIMITS[plan].smartRules === 1 ? "rule" : "rules"}.${upgradeLine(plan)}`;
  if (message.includes("plan_feature:link_protection")) return "Passwords and expiry dates on short links are on the Starter plan and above.";
  if (message.includes("rate_limit:links")) return "You're creating links very quickly. Please wait a little and try again.";
  if (message.includes("link_locked")) return "This link was paused after reports and can't be turned back on. Write to support if you think that's a mistake.";
  return null;
}

/** How many days of analytics this user's plan can see. */
export async function historyDaysFor(supabase: SupabaseClient, userId: string): Promise<number> {
  return PLAN_LIMITS[await getPlan(supabase, userId)].historyDays;
}
