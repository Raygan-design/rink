import type { Gate } from "@/lib/plan-gate";
import type { PlanKey } from "@/lib/plan-limits";

/** Demo pages only: ?plan=free|starter|pro shows the locked states (default: no plan, nothing locked). */
export const demoPlan = (v?: string): PlanKey | null => (v === "free" || v === "starter" || v === "pro" ? v : null);

const BILLING = { country: null, sub: null, methods: [], receipts: [], testMode: false, email: "" };

/** A made-up Gate for the invoice and form screens. Free can't make them; Starter has used them all (?full=1). */
export function demoGate(feature: Gate["feature"], plan: PlanKey | null, full = false, usedOverride?: number): Gate | undefined {
  if (!plan || plan === "pro") return undefined;
  if (plan === "free") return { feature, plan, locked: true, full: false, blocked: true, used: 0, max: 0, resets: "", billing: BILLING };
  const max = feature === "invoices" ? 10 : 4;
  const used = full ? max : usedOverride !== undefined ? Math.min(max, Math.max(0, usedOverride)) : feature === "invoices" ? 8 : 2;
  return { feature, plan, locked: false, full: full, blocked: full, used, max, resets: "1 January", billing: full ? BILLING : undefined };
}
