import "server-only";
import { headers } from "next/headers";
import { hasAdmin } from "@/lib/supabase/admin";
import {
  canSettle, isCountry, chargeFor, dayLong, expiryState, idemKey, keepUntil, testDatabaseAllowed, isoKey, methodTitle, planStep, renewalTerms, renewalWindow,
  type Method, type Period, type Receipt, type Sub, type SubRow,
} from "@/lib/billing";
import { sendBillingEmail } from "@/lib/billing-email";
import { ownerWantsEmail } from "@/lib/email-prefs-server";
import { billingCurrency, money, type PaidPlan } from "@/lib/currency";
import { testPaymentsAllowed, type PlanKey } from "@/lib/plan-limits";
import { createAdmin } from "@/lib/supabase/admin";

/**
 * Subscriptions on the server. NO real payment provider is connected yet: a "payment" here is pretend (the method
 * is marked provider 'test'). Pretend payments are OFF unless ENABLE_TEST_PAYMENTS=1 is set (and never on the
 * live site), so a forgotten setting can't hand out free paid plans. Everything that changes money state goes
 * through the service role and the SQL functions in migration 0045 (charge_period, fail_period, end_subscription,
 * apply_plan), so a charge, the subscription and the plan change together or not at all.
 *
 * When a real provider (Paystack) is plugged in: attemptCharge() becomes "start a charge with reference = the
 * idempotency key", and the webhook (see src/lib/webhook-verify.ts) calls charge_period / fail_period with the
 * same key after checking the signature, amount, currency and that the reference belongs to that user.
 */
// Pretend payments need BOTH the usual switches AND the database to be the staging project (an allow-list of one: see TEST_DB_REF).
// Not set, a custom domain or the live project all mean off, so a forgotten setting can never hand out free paid plans.
export const testPayments = () =>
  testPaymentsAllowed({ flag: process.env.ENABLE_TEST_PAYMENTS, vercelEnv: process.env.VERCEL_ENV, nodeEnv: process.env.NODE_ENV, supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL })
  && testDatabaseAllowed(process.env.NEXT_PUBLIC_SUPABASE_URL);


export const RECEIPTS_PAGE = 24;
export interface BillingData { country: string | null; sub: SubRow | null; methods: Method[]; receipts: Receipt[]; moreReceipts?: boolean }

/** A database that doesn't have migration 0045 yet. Billing then refuses to change anything (fail closed). */
export const missingMigration = (e: { message?: string } | null | undefined) =>
  !!e?.message && /function .* does not exist|could not find the function|relation .* does not exist|column .* does not exist|schema cache/i.test(e.message);

/**
 * The country of the account. Set once, the first time we see it, from where the person is connecting (Vercel's header),
 * so there is nothing to choose at sign-up. They can change it in Settings. "" or an unknown code leaves it empty.
 */
export async function ensureCountry(userId: string): Promise<string | null> {
  if (!hasAdmin()) return null;
  const db = createAdmin();
  const { data } = await db.from("accounts").select("country").eq("user_id", userId).maybeSingle();
  const have = (data as { country?: string | null } | null)?.country ?? null;
  if (have) return have;
  const seen = ((await headers()).get("x-vercel-ip-country") ?? "").toUpperCase();
  if (!isCountry(seen)) return null;
  await db.from("accounts").update({ country: seen }).eq("user_id", userId).is("country", null);
  return seen;
}

export async function loadBilling(userId: string): Promise<BillingData> {
  const db = createAdmin();
  const [acc, sub, methods, receipts] = await Promise.all([
    db.from("accounts").select("country").eq("user_id", userId).maybeSingle(),
    db.from("subscriptions").select("*").eq("user_id", userId).maybeSingle(),
    db.from("payment_methods").select("id,kind,brand,last4,masked,exp_month,exp_year,nickname,is_default,is_backup").eq("user_id", userId).order("created_at"),
    db.from("payments").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(RECEIPTS_PAGE + 1),
  ]);
  const rs = (receipts.data as Receipt[] | null) ?? [];
  return {
    // a missing migration (no country column / no tables yet) reads as "nothing here", never as an error page
    country: (acc.data as { country?: string | null } | null)?.country ?? null,
    sub: (sub.data as SubRow | null) ?? null,
    methods: (methods.data as Method[] | null) ?? [],
    receipts: rs.slice(0, RECEIPTS_PAGE),
    moreReceipts: rs.length > RECEIPTS_PAGE,
  };
}

/** The next page of receipts, older than `before` (a created_at). */
export async function loadReceipts(userId: string, before: string): Promise<{ receipts: Receipt[]; more: boolean }> {
  const { data } = await createAdmin().from("payments").select("*").eq("user_id", userId).lt("created_at", before)
    .order("created_at", { ascending: false }).limit(RECEIPTS_PAGE + 1);
  const rs = (data as Receipt[] | null) ?? [];
  return { receipts: rs.slice(0, RECEIPTS_PAGE), more: rs.length > RECEIPTS_PAGE };
}

/** Sets the plan (and pauses Smart rules over its limit) in the database. Errors are returned, never ignored. */
export async function setPlan(userId: string, plan: PlanKey): Promise<{ error?: string }> {
  const { error } = await createAdmin().rpc("apply_plan", { p_user: userId, p_plan: plan });
  if (error) { console.error("[billing] apply_plan failed", error.message); return { error: error.message }; }
  return {};
}

export type ChargeTry = { ok: true } | { ok: false; reason: "expired" | "declined" | "off" };
/**
 * A pretend charge. Expired cards fail; the test card ending 0002 is always declined (to try failures);
 * nothing is charged at all while pretend payments are off.
 */
export function attemptCharge(method: Method & { provider?: string | null }): ChargeTry {
  if ((method.provider ?? "test") === "test" && !testPayments()) return { ok: false, reason: "off" };
  if (expiryState(method) === "expired") return { ok: false, reason: "expired" };
  if (method.kind === "card" && method.last4 === "0002") return { ok: false, reason: "declined" };
  return { ok: true };
}

const payFacts = (m: Method) => ({ method_label: methodTitle(m), method_kind: m.kind, method_last4: m.last4 });
/** What the row must still look like for a change to go through. Includes cancel and a waiting plan switch, so a renewal that started before the person pressed Cancel or switched can never undo it. */
const expectOf = (s: Pick<Sub, "period_end" | "status" | "plan"> & Partial<Pick<SubRow, "pending_plan" | "pending_period">> & { cancel_at_period_end?: boolean }) => ({
  period_end: s.period_end, status: s.status, plan: s.plan,
  ...(s.cancel_at_period_end !== undefined ? { cancel_at_period_end: !!s.cancel_at_period_end } : {}),
  ...("pending_plan" in s ? { pending_plan: s.pending_plan ?? null, pending_period: s.pending_period ?? null } : {}),
});

export type RpcResult = { ok: true; receipt_no?: number | null } | { ok: false; reason: "duplicate" | "conflict" | "missing" | "currency" | "error"; message?: string };
async function rpc(name: string, args: Record<string, unknown>): Promise<RpcResult> {
  const { data, error } = await createAdmin().rpc(name, args);
  if (error) {
    if (/billing_conflict/.test(error.message)) return { ok: false, reason: "conflict" };
    if (missingMigration(error)) return { ok: false, reason: "missing" };
    console.error(`[billing] ${name} failed`, error.message);
    return { ok: false, reason: "error", message: error.message };
  }
  if (data === false) return { ok: false, reason: "conflict" };
  const d = data as { ok?: boolean; reason?: string; receipt_no?: number } | boolean | null;
  if (d && typeof d === "object" && d.ok === false) return { ok: false, reason: d.reason === "duplicate" ? "duplicate" : "conflict" };
  return { ok: true, receipt_no: d && typeof d === "object" ? d.receipt_no ?? null : null };
}

/** Charge + subscription + plan in one transaction (SQL charge_period). `expect` null = a new subscription. */
export function chargePeriod(a: {
  userId: string; key: string; kind: "start" | "renew" | "upgrade"; expect: (Pick<Sub, "period_end" | "status" | "plan"> & Partial<Pick<SubRow, "pending_plan" | "pending_period">> & { cancel_at_period_end?: boolean }) | null;
  sub: { plan: PaidPlan; period: Period; currency: string; amount: number; period_end: string; method_id: string | null; pending_plan?: PaidPlan | null; pending_period?: Period | null; anchor_day?: number | null };
  pay: { amount: number; plan: PaidPlan; period: Period; currency: string; method: Method; period_start: string; period_end: string } | null;
}) {
  return rpc("charge_period", {
    p_user: a.userId, p_key: a.key, p_kind: a.kind, p_expect: a.expect ? expectOf(a.expect) : null,
    p_sub: { ...a.sub, pending_plan: a.sub.pending_plan ?? null, pending_period: a.sub.pending_period ?? null, anchor_day: a.sub.anchor_day ?? null },
    p_pay: a.pay ? { plan: a.pay.plan, period: a.pay.period, currency: a.pay.currency, amount: a.pay.amount, period_start: a.pay.period_start, period_end: a.pay.period_end, ...payFacts(a.pay.method) } : null,
  });
}

/** A failed charge (recorded as a Failed receipt) or mobile money that ran out: the plan goes past due. */
export function failPeriod(a: { userId: string; key: string; sub: SubRow; reason: "failed" | "momo"; method: Method | null }) {
  const { plan, period, amount } = renewalTerms(a.sub as SubRow);
  return rpc("fail_period", {
    p_user: a.userId, p_key: a.key, p_expect: expectOf(a.sub), p_reason: a.reason,
    p_pay: a.reason === "failed" ? { plan, period, currency: a.sub.currency, amount, ...(a.method ? payFacts(a.method) : { method_label: null, method_kind: null, method_last4: null }) } : null,
  });
}

export const endSubscription = (userId: string, sub: Sub) => rpc("end_subscription", { p_user: userId, p_expect: { period_end: sub.period_end, status: sub.status } });

async function ownerEmail(userId: string): Promise<string | null> {
  const { data } = await createAdmin().auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}
const PLAN_WORD: Record<string, string> = { starter: "Starter", pro: "Pro", studio: "Pro" };

/** Renew one subscription now (used by the daily run, opening Settings, and "Pay now"). */
export async function renewWith(userId: string, sub: SubRow, payer: Method, now = new Date()): Promise<RpcResult> {
  // a cedi plan is paid by mobile money, a dollar plan by card (see canSettle): never the other way round by accident
  if (!canSettle(sub, payer)) return { ok: false, reason: "currency" };
  const terms = renewalTerms(sub);
  const win = renewalWindow(new Date(sub.period_end), terms.period, now, sub.anchor_day);
  return chargePeriod({
    userId, key: idemKey("renew", userId, isoKey(sub.period_end)), kind: "renew", expect: sub,
    sub: { ...terms, currency: sub.currency, period_end: win.end.toISOString(), method_id: payer.id, anchor_day: win.anchor },
    pay: { ...terms, currency: sub.currency, method: payer, period_start: win.start.toISOString(), period_end: win.end.toISOString() },
  });
}

const optedIn = async (userId: string) => (await ownerWantsEmail(userId, "billing_receipts")) ? await ownerEmail(userId) : null;

/**
 * Brings one subscription up to date. Runs from the daily cron (src/app/api/cron/billing-sync), when Settings
 * opens and (at most once an hour) when the dashboard loads. Safe to run twice at the same moment: every change is
 * compare-and-set on the row, and a payment has a unique key. One step per run:
 *   - a cancelled plan, or one unpaid after the grace days (7 days from period_end), ends (page moves to Free; extra Smart rules pause; we email once)
 *   - a card renews (default card, then a backup card; a backup card for a mobile money plan only with card_fallback)
 *   - mobile money: an email 3 days before; at the end the plan goes past due for the grace days and we email
 *   - a declined card is recorded as Failed, emailed once, and tried again on day 1, 3 and 6
 */
export async function syncBilling(userId: string, now = new Date()): Promise<string> {
  try { return await syncOne(userId, now); }
  finally { await createAdmin().from("subscriptions").update({ last_checked_at: now.toISOString() }).eq("user_id", userId).then(() => {}, () => {}); }
}

/** For page loads: do nothing unless this person's plan was not checked in the last hour. One small query. */
export async function syncBillingIfStale(userId: string, now = new Date()): Promise<string> {
  const { data } = await createAdmin().from("subscriptions").select("last_checked_at").eq("user_id", userId).maybeSingle();
  if (!data) return "none";
  const last = (data as { last_checked_at?: string | null }).last_checked_at;
  if (last && now.getTime() - new Date(last).getTime() < 3600_000) return "fresh";
  return syncBilling(userId, now);
}

async function syncOne(userId: string, now: Date): Promise<string> {
  const db = createAdmin();
  const { data: row } = await db.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
  if (!row) return "none";
  const sub = row as SubRow;
  const { data: ms } = await db.from("payment_methods").select("*").eq("user_id", userId);
  const methods = (ms as (Method & { provider?: string })[] | null) ?? [];
  const step = planStep(sub, methods, now);
  const planName = PLAN_WORD[sub.plan] ?? "paid";

  if (step.t === "none" || step.t === "wait") return step.t;
  if (step.t === "end") {
    const r = await endSubscription(userId, sub);
    if (!r.ok) return `end:${r.reason}`;
    // once: the row is gone now, so the next run finds nothing to end
    const to = await optedIn(userId);
    if (to) await sendBillingEmail(to, { kind: "dropped", plan: planName, date: dayLong(sub.period_end) });
    return "ended";
  }
  if (step.t === "remind") {
    const { data: claimed } = await db.from("subscriptions").update({ reminder_sent_for: sub.period_end })
      .eq("user_id", userId).eq("period_end", sub.period_end).is("reminder_sent_for", null).select("user_id");
    if (!claimed?.length) return "reminded";
    // the claim stands only if the email really went out; otherwise take it back so tomorrow's run tries again
    let sent = true;
    try {
      const to = await optedIn(userId);
      if (to) sent = await sendBillingEmail(to, { kind: "ends_soon", plan: planName, date: dayLong(sub.period_end) });
    } catch (e) { console.error("[billing] reminder email threw", e); sent = false; }
    if (!sent) await db.from("subscriptions").update({ reminder_sent_for: null }).eq("user_id", userId).eq("period_end", sub.period_end);
    return sent ? "reminded" : "remind:unsent";
  }
  if (step.t === "lapse") {
    const r = await failPeriod({ userId, key: idemKey("fail", userId, isoKey(sub.period_end), "momo"), sub, reason: "momo", method: null });
    if (!r.ok) return `lapse:${r.reason}`;
    const to = await optedIn(userId);
    if (to) await sendBillingEmail(to, { kind: "ended", plan: planName, date: dayLong(sub.period_end), keepUntil: dayLong(keepUntil(sub.period_end)) });
    return "lapsed";
  }
  const tryNo = step.retry ? (sub.retry_count ?? 0) + 1 : 0;
  const mayCharge = step.t === "charge" && canSettle(sub, step.payer);
  if (step.t === "charge" && mayCharge) {
    const tried = attemptCharge(step.payer);
    if (!tried.ok && tried.reason === "off") return "skipped"; // no payment provider here: leave the plan as it is
    if (tried.ok) { const r = await renewWith(userId, sub, step.payer, now); return r.ok ? "renewed" : `renew:${r.reason}`; }
  }
  // the charge was declined, or there is nothing that may be charged
  const payer = step.t === "charge" ? step.payer : methods.find((m) => m.is_default) ?? null;
  const r = await failPeriod({ userId, key: idemKey("fail", userId, isoKey(sub.period_end), tryNo), sub, reason: "failed", method: payer });
  if (!r.ok) return `fail:${r.reason}`;
  if (sub.status !== "past_due") {
    const to = await ownerEmail(userId);
    const terms = renewalTerms(sub);
    if (to) await sendBillingEmail(to, { kind: "failed", plan: planName, date: dayLong(now), keepUntil: dayLong(keepUntil(sub.period_end)), amount: money(sub.currency, terms.amount) });
  }
  return "failed";
}

export { chargeFor, billingCurrency };
