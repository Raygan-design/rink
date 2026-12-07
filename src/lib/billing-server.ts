import "server-only";
import { addPeriod, chargeFor, chargeOrder, expiryState, methodTitle, type Method, type Period, type Receipt, type Sub } from "@/lib/billing";
import { billingCurrency } from "@/lib/currency";
import type { PlanKey } from "@/lib/plan-limits";
import { createAdmin } from "@/lib/supabase/admin";

/**
 * Subscriptions on the server. NO real payment provider is connected yet: while that is true, a "payment" here is
 * pretend (the method is marked provider 'test') and it only runs outside the live site (see testPayments).
 * Everything that changes money state goes through the service role, because people cannot write these tables.
 */
/**
 * Pretend payments run only where we know it is a test place: a Vercel preview, or a developer's own machine.
 * Anywhere else (the live site, or a host that does not say) it is OFF, so a missing setting can never give out paid plans.
 */
export const testPayments = () => process.env.VERCEL_ENV === "preview" || (!process.env.VERCEL_ENV && process.env.NODE_ENV === "development");
export const GRACE_DAYS = 7;

export interface BillingData { country: string | null; sub: Sub | null; methods: Method[]; receipts: Receipt[] }

export async function setPlan(userId: string, plan: PlanKey) {
  await createAdmin().from("accounts").update({ plan }).eq("user_id", userId);
}

export async function loadBilling(userId: string): Promise<BillingData> {
  const db = createAdmin();
  const [acc, sub, methods, receipts] = await Promise.all([
    db.from("accounts").select("country").eq("user_id", userId).maybeSingle(),
    db.from("subscriptions").select("*").eq("user_id", userId).maybeSingle(),
    db.from("payment_methods").select("id,kind,brand,last4,masked,exp_month,exp_year,nickname,is_default,is_backup").eq("user_id", userId).order("created_at"),
    db.from("payments").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(24),
  ]);
  return {
    // a missing migration (no country column / no tables yet) reads as "nothing here", never as an error page
    country: (acc.data as { country?: string | null } | null)?.country ?? null,
    sub: (sub.data as Sub | null) ?? null,
    methods: (methods.data as Method[] | null) ?? [],
    receipts: (receipts.data as Receipt[] | null) ?? [],
  };
}

/** A pretend charge: records a receipt. Returns false when the method can't be charged. */
export async function charge(userId: string, sub: Pick<Sub, "plan" | "period" | "currency" | "amount">, method: Method): Promise<boolean> {
  if (expiryState(method) === "expired") return false;
  await createAdmin().from("payments").insert({ user_id: userId, plan: sub.plan, period: sub.period, currency: sub.currency, amount: sub.amount, status: "paid", method_label: methodTitle(method) });
  return true;
}

/**
 * Runs when the billing page opens: ends a cancelled plan on its day, renews cards that come due (default, then
 * backup), lets mobile money lapse (it is paid by hand), and drops a plan that stayed unpaid past the grace days.
 */
export async function syncBilling(userId: string): Promise<void> {
  const db = createAdmin();
  const { data: sub } = await db.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
  if (!sub) return;
  const now = new Date();
  const end = new Date(sub.period_end);
  const drop = async () => { await db.from("subscriptions").delete().eq("user_id", userId); await setPlan(userId, "free"); };
  if (sub.status === "past_due") {
    if (sub.last_failed_at && now.getTime() - new Date(sub.last_failed_at).getTime() > GRACE_DAYS * 86400_000) await drop();
    return;
  }
  if (now < end) return;
  if (sub.cancel_at_period_end) return drop();
  const { data: ms } = await db.from("payment_methods").select("*").eq("user_id", userId);
  const order = chargeOrder((ms as Method[] | null) ?? [], now);
  const first = order[0];
  const payer = first && first.kind === "card" ? first : order.find((m) => m.kind === "card");
  if (!payer) {
    // mobile money is paid by hand: the plan ends when the period does (the page warned for 3 days)
    if (first?.kind === "momo") return drop();
    await db.from("subscriptions").update({ status: "past_due", last_failed_at: now.toISOString(), updated_at: now.toISOString() }).eq("user_id", userId);
    return;
  }
  const ok = await charge(userId, sub, payer);
  if (ok) await db.from("subscriptions").update({ period_end: addPeriod(end, sub.period as Period).toISOString(), method_id: payer.id, updated_at: now.toISOString() }).eq("user_id", userId);
  else await db.from("subscriptions").update({ status: "past_due", last_failed_at: now.toISOString(), updated_at: now.toISOString() }).eq("user_id", userId);
}

export { chargeFor, billingCurrency };
