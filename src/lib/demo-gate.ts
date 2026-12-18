import type { Gate } from "@/lib/plan-gate";
import type { PlanKey } from "@/lib/plan-limits";

/** Demo pages only: ?plan=free|starter|pro shows the locked states (default: no plan, nothing locked). */
export const demoPlan = (v?: string): PlanKey | null => (v === "free" || v === "starter" || v === "pro" ? v : null);

const BILLING = { country: null, sub: null, methods: [], receipts: [], testMode: false, email: "" };

/** A made-up Gate for the invoice and form screens. Free can't make them; Starter has used every slot of the cycle (?full=1, or ?sent=10 / ?used=4); ?drafts=10 fills the draft cap. */
export function demoGate(feature: Gate["feature"], plan: PlanKey | null, full = false, usedOverride?: number, draftsOverride?: number): Gate | undefined {
  if (!plan || plan === "pro") return undefined;
  if (plan === "free") return { feature, plan, locked: true, full: false, blocked: true, used: 0, max: 0, resets: "", billing: BILLING };
  const max = feature === "invoices" ? 10 : 4;
  const used = full ? max : usedOverride !== undefined ? Math.min(max, Math.max(0, usedOverride)) : feature === "invoices" ? 8 : 2;
  const isFull = used >= max;
  return { feature, plan, locked: false, full: isFull, blocked: false, used, max, resets: "7 February", billing: isFull ? BILLING : undefined, drafts: feature === "invoices" ? { used: draftsOverride ?? 2, max: 10 } : undefined };
}
