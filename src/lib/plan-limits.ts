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
  free: { smartRules: 1, historyDays: 7, allTime: false, linkProtection: false, csvExport: false },
  starter: { smartRules: 3, historyDays: 30, allTime: false, linkProtection: false, csvExport: true },
  pro: { smartRules: null, historyDays: 3650, allTime: true, linkProtection: false, csvExport: true },
};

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

/** Turns a database limit error into words a person can act on. Returns null for other errors. */
export function friendlyDbError(message: string, plan: PlanKey = "free"): string | null {
  if (message.includes("plan_limit:smart_rules")) return `Your ${PLAN_NAME[plan]} plan includes ${fmtLimit(PLAN_LIMITS[plan].smartRules)} Smart page ${PLAN_LIMITS[plan].smartRules === 1 ? "rule" : "rules"}.${upgradeLine(plan)}`;
  if (message.includes("plan_feature:link_protection")) return "Passwords and expiry dates on short links are not available.";
  if (message.includes("rate_limit:links_day")) return "You've made 300 links today, which is the most for one day. Try again tomorrow.";
  if (message.includes("rate_limit:links")) return "You're creating links very quickly. Please wait a little and try again.";
  if (message.includes("link_locked")) return "This link was paused after reports and can't be turned back on. Write to support if you think that's a mistake.";
  return null;
}

/** How many days of analytics this user's plan can see. */
export async function historyDaysFor(supabase: SupabaseClient, userId: string): Promise<number> {
  return PLAN_LIMITS[await getPlan(supabase, userId)].historyDays;
}
