import type { SupabaseClient } from "@supabase/supabase-js";
import { getPlan, PLAN_LIMITS, plansOn, type PlanKey } from "@/lib/plan-limits";
import type { BillingProps } from "@/components/settings/BillingScreen";

/**
 * What a screen needs to know to show the plan locks and limit banners (Figma section I).
 * While paid plans are off (plansOn() is false) nothing is ever blocked and no banner shows.
 */
export type Gate = {
  feature: "invoices" | "forms";
  plan: PlanKey;
  /** the plan cannot make these at all (Free): show the "Starter plan" tag and the upgrade window */
  locked: boolean;
  /** the plan can, but this month's / total number is used up (Starter) */
  full: boolean;
  /** locked or full: the New button opens the upgrade window instead */
  blocked: boolean;
  used: number;
  max: number | null;
  /** "1 January": when a monthly count starts again (invoices only) */
  resets: string;
  /** only when blocked: what the pay windows need, so upgrading happens on this same screen */
  billing?: BillingProps;
};

const NONE = (feature: Gate["feature"], plan: PlanKey): Gate => ({ feature, plan, locked: false, full: false, blocked: false, used: 0, max: null, resets: "" });

/** "1 January": the first of next month (UTC, the same clock the database counts with). */
export function nextMonthStart(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return `1 ${d.toLocaleString("en-GB", { month: "long", timeZone: "UTC" })}`;
}

export async function loadGate(supabase: SupabaseClient, owner: string, feature: Gate["feature"]): Promise<Gate> {
  const plan = await getPlan(supabase, owner);
  if (!plansOn()) return NONE(feature, plan);
  const max = feature === "invoices" ? PLAN_LIMITS[plan].invoicesMonth : PLAN_LIMITS[plan].forms;
  if (max === null) return NONE(feature, plan);
  let used = 0;
  if (feature === "forms") {
    const { count } = await supabase.from("forms").select("id", { count: "exact", head: true }).eq("owner", owner);
    used = count ?? 0;
  } else {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const { count } = await supabase.from("invoices").select("id", { count: "exact", head: true }).eq("owner", owner).gte("created_at", start);
    used = count ?? 0;
  }
  const locked = max === 0;
  const full = !locked && used >= max;
  const blocked = locked || full;
  // loaded only here (and only when blocked): this file is also imported by tests that cannot load server-only code
  const { loadBilling, testPayments } = await import("@/lib/billing-server");
  const { hasAdmin } = await import("@/lib/supabase/admin");
  const bill = blocked && hasAdmin() ? await loadBilling(owner) : blocked ? { country: null, sub: null, methods: [], receipts: [] } : null;
  return {
    feature, plan, locked, full, blocked, used, max, resets: feature === "invoices" ? nextMonthStart() : "",
    billing: bill ? { ...bill, testMode: testPayments(), email: "" } : undefined,
  };
}
