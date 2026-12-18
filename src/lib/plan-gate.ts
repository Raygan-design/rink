import type { SupabaseClient } from "@supabase/supabase-js";
import { getPlan, PAID_LIMITS, type PlanKey } from "@/lib/plan-limits";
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
  /** the plan can, but this window's slots are used up (Starter): invoices SENT, forms PUBLISHED. Sending / publishing a new one is what is blocked */
  full: boolean;
  /** only the plan that cannot make these at all (Free): the New button opens the upgrade window instead. A full Starter can still make drafts. */
  blocked: boolean;
  /** slots used in this window */
  used: number;
  max: number | null;
  /** "7 February": when the next window starts, i.e. when the plan renews and the slots come back */
  resets: string;
  /** invoices only: open drafts (Starter keeps at most 10 at once) */
  drafts?: { used: number; max: number };
  /** only when blocked: what the pay windows need, so upgrading happens on this same screen */
  billing?: BillingProps;
  /** a Free person who paid for a plan before: their old work stays on screen and the lock asks to renew (Figma section Q) */
  former?: { plan: "starter" | "pro"; endedOn: string; ranOut: boolean };
};

const NONE = (feature: Gate["feature"], plan: PlanKey): Gate => ({ feature, plan, locked: false, full: false, blocked: false, used: 0, max: null, resets: "" });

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
  const { sendUsage } = await import("@/lib/send-usage");
  const usage = await sendUsage(supabase, owner, feature === "invoices" ? "invoice" : "form");
  const used = usage.used;
  let drafts: Gate["drafts"];
  if (feature === "invoices" && max > 0) {
    const { count } = await supabase.from("invoices").select("id", { count: "exact", head: true }).eq("owner", owner).eq("status", "draft");
    drafts = { used: count ?? 0, max: 10 };
  }
  const locked = max === 0;
  const full = !locked && used >= max;
  const blocked = locked;
  // loaded only here (and only when blocked): this file is also imported by tests that cannot load server-only code
  const { loadBilling, testPayments } = await import("@/lib/billing-server");
  const { hasAdmin } = await import("@/lib/supabase/admin");
  const needBilling = locked || full; // the upgrade window opens on this screen for a full plan too
  const bill = needBilling && hasAdmin() ? await loadBilling(owner) : needBilling ? { country: null, sub: null, methods: [], receipts: [] } : null;
  return {
    feature, plan, locked, full, blocked, used, max, resets: usage.resets, drafts,
    billing: bill ? { ...bill, testMode: testPayments(), email: "" } : undefined,
    former: locked && bill ? formerPlan(bill.receipts) : undefined,
  };
}
