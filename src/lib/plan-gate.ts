import type { SupabaseClient } from "@supabase/supabase-js";
import { getPlan, PAID_LIMITS, type PlanKey } from "@/lib/plan-limits";
import type { BillingProps } from "@/components/settings/BillingScreen";
import { nextMonthLabel } from "@/lib/invoice-tz";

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
  /** a Free person who paid for a plan before: their old work stays on screen and the lock asks to renew (Figma section Q) */
  former?: { plan: "starter" | "pro"; endedOn: string; ranOut: boolean };
};

const NONE = (feature: Gate["feature"], plan: PlanKey): Gate => ({ feature, plan, locked: false, full: false, blocked: false, used: 0, max: null, resets: "" });

/** "1 January": the first of next month in the OWNER'S time zone (the same clock the database counts with; UTC when none is saved). */
export function nextMonthStart(now = new Date(), tz = "UTC"): string {
  return nextMonthLabel(tz, now.getTime());
}

/** "5 December" */
const dayMonthLong = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** Did this person pay for a plan before? The last paid receipt says which plan and when it ran out. A failed payment after it means the plan ran out because a payment did not go through. */
export function formerPlan(receipts: { plan: string; status: string; created_at: string; period_end?: string | null }[]): Gate["former"] {
  const sorted = [...receipts].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const paid = sorted.find((r) => r.status === "paid");
  if (!paid) return undefined;
  const plan = paid.plan === "pro" || paid.plan === "studio" ? "pro" : "starter";
  const ranOut = sorted.some((r) => r.status === "failed" && r.created_at > paid.created_at);
  return { plan, endedOn: paid.period_end ? dayMonthLong(paid.period_end) : dayMonthLong(paid.created_at), ranOut };
}

export async function loadGate(supabase: SupabaseClient, owner: string, feature: Gate["feature"]): Promise<Gate> {
  const plan = await getPlan(supabase, owner);
  // both switches (app and database) are read; if either is on the limits show, so the screen never says "open" while the database says "locked"
  const { plansEnforced } = await import("@/lib/plan-switch-server");
  if (!(await plansEnforced())) return NONE(feature, plan);
  const max = feature === "invoices" ? PAID_LIMITS[plan].invoicesMonth : PAID_LIMITS[plan].forms;
  if (max === null) return NONE(feature, plan);
  let used = 0;
  let tz = "UTC";
  if (feature === "forms") {
    const { count } = await supabase.from("forms").select("id", { count: "exact", head: true }).eq("owner", owner);
    used = count ?? 0;
  } else {
    // the same sum the "can I make one?" check uses: the bigger of this month's invoices and the counter that deleting never lowers,
    // counted in the owner's own month (so the screen never says "7 of 10" while the button is refused)
    const { invoicesThisMonth, ownerTz } = await import("@/lib/invoice-usage");
    tz = await ownerTz(supabase, owner);
    used = await invoicesThisMonth(supabase, owner, tz);
  }
  const locked = max === 0;
  const full = !locked && used >= max;
  const blocked = locked || full;
  // loaded only here (and only when blocked): this file is also imported by tests that cannot load server-only code
  const { loadBilling, testPayments } = await import("@/lib/billing-server");
  const { hasAdmin } = await import("@/lib/supabase/admin");
  const bill = blocked && hasAdmin() ? await loadBilling(owner) : blocked ? { country: null, sub: null, methods: [], receipts: [] } : null;
  return {
    feature, plan, locked, full, blocked, used, max, resets: feature === "invoices" ? nextMonthStart(new Date(), tz) : "",
    billing: bill ? { ...bill, testMode: testPayments(), email: "" } : undefined,
    former: locked && bill ? formerPlan(bill.receipts) : undefined,
  };
}
