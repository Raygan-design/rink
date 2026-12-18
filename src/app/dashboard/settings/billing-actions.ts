"use server";

import { revalidatePath } from "next/cache";
import {
  addPeriod, canPayNow, canSettle, chargeCurrencyFor, canRemove, chargeFor, CURRENCY_REFUSAL, dayLong, ghanaNumber, idemKey, isoKey, maskCard, maskMomo, momoNumberError, renewalTerms, switchQuote,
  type Brand, type Method, type Period, type Receipt, type SubRow,
} from "@/lib/billing";
import { attemptCharge, chargePeriod, loadBilling, loadReceipts, renewWith, setPlan, syncBilling, testPayments, type ChargeTry, type RpcResult } from "@/lib/billing-server";
import { money, type PaidPlan } from "@/lib/currency";
import { requirePage } from "@/lib/session";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface BillingResult {
  error?: string; message?: string;
  /** the server wants a yes first: show this and call again with confirm */ confirm?: string;
  /** the screen should offer a button that opens the Renew window (the plan ended, or its payment did not go through) */ fix?: "renew";
}
const OFF = "Payments aren't switched on yet. Nothing was charged.";
const MISSING = "Billing isn't switched on here yet. Try again soon.";
const PLANS = ["starter", "pro"] as const;
const ENDED = "Your plan has ended. Renew it first.";
const UNPAID = "Sort out the payment that didn't go through first.";
const NAME: Record<string, string> = { starter: "Starter", pro: "Pro", studio: "Pro" };

async function start() {
  const { user } = await requirePage();
  if (!hasAdmin()) return null;
  return { user, db: createAdmin() };
}
/** Bring the plan up to date first (renew, move to past due, end), then read it: so nothing is decided on an out-of-date row. */
async function loadFresh(userId: string) {
  await syncBilling(userId).catch((e) => console.error("[billing] sync before change failed", e));
  return loadBilling(userId);
}
const done = (message: string): BillingResult => { revalidatePath("/dashboard/settings"); return { message }; };
const miss = (e: { message: string } | null) => (e && /relation .* does not exist|column .* does not exist|schema cache/i.test(e.message) ? MISSING : e ? "Something went wrong. Nothing was charged. Try again." : undefined);
const declined = (t: ChargeTry & { ok: false }) =>
  t.reason === "off" ? OFF : t.reason === "expired" ? "This card has expired. Pick another way to pay." : "This payment was declined. Nothing was charged. Pick another way to pay.";
/** Turns the result of a one-transaction charge into words. */
function rpcWords(r: RpcResult & { ok: false }): string {
  if (r.reason === "duplicate" || r.reason === "conflict") return "This was already done, maybe in another tab. Nothing extra was charged. Refresh the page.";
  if (r.reason === "missing") return MISSING;
  if (r.reason === "currency") return "This way of paying doesn't match your plan. Pick another one.";
  return "Something went wrong. Nothing was charged. Try again.";
}

/** Test cards while no payment provider is connected. 0002 always declines, to try a failed payment. */
const TEST_CARDS: Record<string, { brand: "visa" | "mastercard"; last4: string; m: number; y: number }> = {
  visa4242: { brand: "visa", last4: "4242", m: 8, y: 2028 },
  mc5555: { brand: "mastercard", last4: "5555", m: 3, y: 2029 },
  visa0002: { brand: "visa", last4: "0002", m: 8, y: 2028 },
};

/** Adds a way to pay. Mobile money: network + number. Card: a test card while no payment provider is connected. */
export async function addMethod(input: { kind: "momo"; network: string; number: string; makeDefault?: boolean } | { kind: "card"; card: string; makeDefault?: boolean }): Promise<BillingResult & { id?: string }> {
  if (!testPayments()) return { error: OFF };
  const c = await start(); if (!c) return { error: MISSING };
  const { methods } = await loadBilling(c.user.id);
  if (methods.length >= 8) return { error: "You can save up to 8 payment methods. Remove one first." };
  let row: Omit<Method, "id" | "is_default" | "is_backup" | "nickname">;
  if (input.kind === "momo") {
    if (!["mtn", "telecel", "airteltigo"].includes(input.network)) return { error: "Pick a network." };
    const bad = momoNumberError(input.number, input.network); // the same check the screen runs
    const n = ghanaNumber(input.number);
    if (bad || !n) return { error: bad ?? "Type a Ghana mobile money number with its 0, like 024 123 4567." };
    const brand = input.network as Brand;
    row = { kind: "momo", brand, last4: n.slice(-4), masked: maskMomo(brand as "mtn", n), exp_month: null, exp_year: null };
  } else {
    const t = TEST_CARDS[input.card] ?? TEST_CARDS.visa4242;
    row = { kind: "card", brand: t.brand, last4: t.last4, masked: maskCard(t.brand, t.last4), exp_month: t.m, exp_year: t.y };
  }
  if (methods.some((m) => m.masked === row.masked)) return { error: row.kind === "momo" ? "This number is already saved." : "This card is already saved." };
  const first = methods.length === 0;
  const wantDefault = first || !!input.makeDefault;
  const hasBackup = methods.some((m) => m.is_backup);
  if (wantDefault && !first) {
    const { error } = await c.db.from("payment_methods").update({ is_default: false }).eq("user_id", c.user.id).eq("is_default", true);
    if (error) return { error: miss(error) };
  }
  const { data, error } = await c.db.from("payment_methods").insert({ user_id: c.user.id, ...row, is_default: wantDefault, is_backup: !wantDefault && !hasBackup && methods.length > 0, provider: "test" }).select("id").single();
  if (error) return { error: miss(error) };
  // the old default becomes the backup when there was none
  if (wantDefault && !first && !hasBackup) { const old = methods.find((m) => m.is_default); if (old) await c.db.from("payment_methods").update({ is_backup: true }).eq("id", old.id); }
  revalidatePath("/dashboard/settings");
  return { message: `${row.masked} added.`, id: data?.id as string };
}

export async function makeDefault(id: string): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { methods, sub } = await loadBilling(c.user.id);
  const m = methods.find((x) => x.id === id); if (!m) return { error: "That payment method was already removed. Refresh the page." };
  if (m.is_default) return done("Already your default.");
  const old = methods.find((x) => x.is_default);
  const steps = [
    () => c.db.from("payment_methods").update({ is_default: false }).eq("user_id", c.user.id).eq("is_default", true),
    () => c.db.from("payment_methods").update({ is_backup: false }).eq("id", id).eq("user_id", c.user.id),
    () => c.db.from("payment_methods").update({ is_default: true }).eq("id", id).eq("user_id", c.user.id),
  ];
  for (const s of steps) { const { error } = await s(); if (error) return { error: miss(error) }; }
  if (old && !methods.some((x) => x.is_backup && x.id !== id)) await c.db.from("payment_methods").update({ is_backup: true }).eq("id", old.id);
  if (sub) await c.db.from("subscriptions").update({ method_id: id }).eq("user_id", c.user.id);
  return done(`${m.nickname || m.masked} is now your default.`);
}

export async function makeBackup(id: string): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { methods } = await loadBilling(c.user.id);
  const m = methods.find((x) => x.id === id); if (!m) return { error: "That payment method was already removed. Refresh the page." };
  if (m.is_default) return { error: "Your default can't also be your backup." };
  await c.db.from("payment_methods").update({ is_backup: false }).eq("user_id", c.user.id).eq("is_backup", true);
  const { error } = await c.db.from("payment_methods").update({ is_backup: true }).eq("id", id).eq("user_id", c.user.id);
  return error ? { error: miss(error) } : done(`${m.nickname || m.masked} is now your backup.`);
}

/** "Use my card if mobile money isn't available". Off by default: a card is never charged for a mobile money plan without it. */
export async function setCardFallback(on: boolean): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { error } = await c.db.from("subscriptions").update({ card_fallback: !!on, updated_at: new Date().toISOString() }).eq("user_id", c.user.id);
  if (error) return { error: miss(error) ?? MISSING };
  return done(on ? "We'll use your card if mobile money isn't available." : "We won't charge your card for this plan. We'll remind you to pay by mobile money.");
}

export async function renameMethod(id: string, name: string): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const nick = name.trim().slice(0, 40);
  const { error } = await c.db.from("payment_methods").update({ nickname: nick || null }).eq("id", id).eq("user_id", c.user.id);
  return error ? { error: miss(error) } : done(nick ? "Renamed." : "Name removed.");
}

export async function removeMethod(id: string, newDefaultId?: string): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { methods, sub } = await loadBilling(c.user.id);
  const m = methods.find((x) => x.id === id); if (!m) return done("Removed.");
  if (newDefaultId && newDefaultId !== id && methods.some((x) => x.id === newDefaultId)) { const r = await makeDefault(newDefaultId); if (r.error) return r; }
  const fresh = newDefaultId ? (await loadBilling(c.user.id)).methods : methods;
  const check = canRemove(fresh, id, !!sub);
  if (!check.ok) return { error: check.why === "only" ? "Your plan needs a payment method. Add another one first, or cancel your plan." : "This is your default. Choose a new default first." };
  const { error } = await c.db.from("payment_methods").delete().eq("id", id).eq("user_id", c.user.id);
  if (error) return { error: miss(error) };
  if (sub?.method_id === id) { const next = fresh.find((x) => x.is_default && x.id !== id) ?? fresh.find((x) => x.id !== id); await c.db.from("subscriptions").update({ method_id: next?.id ?? null }).eq("user_id", c.user.id); }
  return done(`${m.nickname || m.masked} removed.`);
}

/** Start a paid plan, or switch when one is running (see switchPlan). Pretend payment: only with ENABLE_TEST_PAYMENTS. */
export async function startPlan(plan: string, period: Period, methodId: string): Promise<BillingResult> {
  if (!testPayments()) return { error: OFF };
  const c = await start(); if (!c) return { error: MISSING };
  if (!(PLANS as readonly string[]).includes(plan)) return { error: "Pick a plan." };
  if (period !== "monthly" && period !== "yearly") return { error: "Pick monthly or yearly." };
  const { country, methods, sub } = await loadBilling(c.user.id);
  if (sub) return switchPlan(plan, period, methodId);
  const m = methods.find((x) => x.id === methodId); if (!m) return { error: "Pick a way to pay." };
  const tried = attemptCharge(m); if (!tried.ok) return { error: declined(tried) };
  const currency = chargeCurrencyFor(m.kind);
  const amount = chargeFor(plan as PaidPlan, currency, period);
  const now = new Date(), end = addPeriod(now, period).toISOString();
  // one key per minute: a double tap or a second tab lands on the same key (and the insert of the row refuses a second plan anyway)
  const key = idemKey("start", c.user.id, plan, period, Math.floor(now.getTime() / 60_000));
  const r = await chargePeriod({
    userId: c.user.id, key, kind: "start", expect: null,
    sub: { plan: plan as PaidPlan, period, currency, amount, period_end: end, method_id: m.id, anchor_day: now.getUTCDate() },
    pay: { amount, plan: plan as PaidPlan, period, currency, method: m, period_start: now.toISOString(), period_end: end },
  });
  if (!r.ok) return { error: rpcWords(r) };
  return done(`You are on ${NAME[plan]}. Thank you.`);
}

/**
 * Switch to another paid plan. Upgrade: pay the difference for the days left now (asks first with the amount);
 * the end date stays. Downgrade: nothing charged; the paid plan stays until the end of the period, then the
 * cheaper one starts. A different period chosen here starts at the next payment.
 */
export async function switchPlan(plan: string, period: Period, methodId?: string, confirmed = false): Promise<BillingResult> {
  if (!testPayments()) return { error: OFF };
  const c = await start(); if (!c) return { error: MISSING };
  if (!(PLANS as readonly string[]).includes(plan)) return { error: "Pick a plan." };
  const { sub, methods } = await loadFresh(c.user.id); if (!sub) return { error: "You are not on a paid plan." };
  if (sub.status !== "active") return { error: UNPAID, fix: "renew" };
  if (new Date(sub.period_end).getTime() <= Date.now()) return { error: ENDED, fix: "renew" };
  const q = switchQuote(sub, plan as PaidPlan);
  if (q.kind === "ended") return { error: ENDED, fix: "renew" };
  const pendingPeriod = period !== sub.period ? period : null;
  if (q.kind === "same") {
    // choosing the plan you are on: undoes a downgrade (or a period switch) that was waiting for the end of the period
    const row = sub as SubRow;
    if (row.pending_plan || row.pending_period) {
      const { data, error } = await c.db.from("subscriptions").update({ pending_plan: null, pending_period: pendingPeriod, updated_at: new Date().toISOString() })
        .eq("user_id", c.user.id).eq("period_end", sub.period_end).eq("plan", sub.plan).select("user_id");
      if (error) return { error: miss(error) ?? MISSING };
      if (!data?.length) return { error: rpcWords({ ok: false, reason: "conflict" }) };
      return done(`You keep ${NAME[sub.plan]}.`);
    }
    if (!pendingPeriod) return { error: `You are already on ${NAME[plan]}.` };
    return switchPeriod(period);
  }
  if (q.kind === "downgrade") {
    const text = `You keep ${NAME[sub.plan]} until ${dayLong(sub.period_end)}. Then you move to ${NAME[plan]} at ${money(sub.currency, chargeFor(plan as PaidPlan, sub.currency, period))} ${period === "yearly" ? "a year" : "a month"}. Nothing is charged today.`;
    if (!confirmed) return { confirm: text };
    const { data, error } = await c.db.from("subscriptions").update({ pending_plan: plan, pending_period: pendingPeriod, cancel_at_period_end: false, updated_at: new Date().toISOString() })
      .eq("user_id", c.user.id).eq("period_end", sub.period_end).eq("plan", sub.plan).select("user_id");
    if (error) return { error: miss(error) ?? MISSING };
    if (!data?.length) return { error: rpcWords({ ok: false, reason: "conflict" }) };
    return done(`${NAME[plan]} starts on ${dayLong(sub.period_end)}. Until then you keep ${NAME[sub.plan]}.`);
  }
  const m = methods.find((x) => x.id === methodId) ?? methods.find((x) => x.id === sub.method_id) ?? methods.find((x) => x.is_default);
  if (!m) return { error: "Pick a way to pay." };
  if (!canSettle(sub, m)) return { error: CURRENCY_REFUSAL(sub) };
  const nextPeriod = pendingPeriod ?? sub.period;
  const nextLine = `From ${dayLong(sub.period_end)}, ${NAME[plan]} is ${money(sub.currency, chargeFor(plan as PaidPlan, sub.currency, nextPeriod))} ${nextPeriod === "yearly" ? "a year" : "a month"}.`;
  // a cancelled plan that is upgraded is kept going on purpose: say so before it happens
  const keeps = sub.cancel_at_period_end ? " This also keeps your plan going: it will no longer end on " + dayLong(sub.period_end) + "." : "";
  const text = (q.charge > 0
    ? `You pay ${money(sub.currency, q.charge)} now for the rest of this period (what you already paid for ${NAME[sub.plan]} is taken off). ${nextLine}`
    : `${NAME[plan]} starts now at no extra cost for this period. ${nextLine}`) + keeps;
  if (!confirmed) return { confirm: text };
  if (q.charge > 0) { const tried = attemptCharge(m); if (!tried.ok) return { error: declined(tried) }; }
  const r = await chargePeriod({
    userId: c.user.id, key: idemKey("upgrade", c.user.id, `${sub.plan}-${plan}`, isoKey(sub.period_end)), kind: "upgrade", expect: sub,
    sub: { plan: plan as PaidPlan, period: sub.period, currency: sub.currency, amount: chargeFor(plan as PaidPlan, sub.currency, sub.period), period_end: sub.period_end, method_id: m.id, pending_period: pendingPeriod },
    pay: q.charge > 0 ? { amount: q.charge, plan: plan as PaidPlan, period: sub.period, currency: sub.currency, method: m, period_start: new Date().toISOString(), period_end: sub.period_end } : null,
  });
  if (!r.ok) return { error: rpcWords(r) };
  return done(`You are on ${NAME[plan]}. Thank you.`);
}

export async function cancelPlan(): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { sub } = await loadFresh(c.user.id);
  if (!sub) return { error: "Your plan already ended. Nothing more to cancel." };
  // an active plan whose end date has passed and was not renewed: it has ended, renew it (a failed payment CAN be cancelled)
  if (sub.status === "active" && new Date(sub.period_end).getTime() <= Date.now()) return { error: ENDED, fix: "renew" };
  const { data, error } = await c.db.from("subscriptions").update({ cancel_at_period_end: true, pending_plan: null, pending_period: null, updated_at: new Date().toISOString() })
    .eq("user_id", c.user.id).eq("period_end", sub.period_end).select("user_id");
  if (error) return { error: miss(error) ?? MISSING };
  if (!data?.length) return { error: rpcWords({ ok: false, reason: "conflict" }) };
  return done(sub.status === "past_due" ? "Your plan is cancelled. It will not be charged again, and your page moves to Free." : "Your plan is cancelled. You keep it until the end of the period you paid for.");
}

/** Keep a cancelled plan. If its period already ended, keeping it means paying once: we ask first. */
export async function resumePlan(confirmed = false): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { sub, methods } = await loadFresh(c.user.id);
  if (!sub) return { error: "Your plan already ended. Choose a plan to start again." };
  if (new Date(sub.period_end).getTime() > Date.now()) {
    const { data, error } = await c.db.from("subscriptions").update({ cancel_at_period_end: false, updated_at: new Date().toISOString() }).eq("user_id", c.user.id).eq("period_end", sub.period_end).select("user_id");
    if (error) return { error: miss(error) ?? MISSING };
    if (!data?.length) return { error: rpcWords({ ok: false, reason: "conflict" }) };
    return done("Welcome back. Your plan keeps going.");
  }
  if (!testPayments()) return { error: OFF };
  const payer = methods.find((x) => x.id === sub.method_id) ?? methods.find((x) => x.is_default);
  if (!payer) return { error: "Add a way to pay first." };
  if (!canSettle(sub, payer)) return { error: CURRENCY_REFUSAL(sub) };
  const terms = renewalTerms(sub);
  if (!confirmed) return { confirm: `Your ${NAME[sub.plan]} period ended on ${dayLong(sub.period_end)}. Keeping it means paying ${money(sub.currency, terms.amount)} now with ${payer.nickname || payer.masked}.` };
  const tried = attemptCharge(payer); if (!tried.ok) return { error: declined(tried) };
  const r = await renewWith(c.user.id, { ...sub, cancel_at_period_end: false }, payer);
  if (!r.ok) return { error: rpcWords(r) };
  return done("Paid. Your plan keeps going.");
}

/** Monthly <-> yearly. It starts with the next payment (nothing changes until then). */
export async function switchPeriod(period: Period): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  if (period !== "monthly" && period !== "yearly") return { error: "Pick monthly or yearly." };
  const { sub } = await loadFresh(c.user.id); if (!sub) return { error: "You are not on a paid plan." };
  if (sub.status === "active" && new Date(sub.period_end).getTime() <= Date.now()) return { error: ENDED, fix: "renew" };
  const { data, error } = await c.db.from("subscriptions").update({ pending_period: period === sub.period ? null : period, updated_at: new Date().toISOString() }).eq("user_id", c.user.id).eq("period_end", sub.period_end).select("user_id");
  if (error) return { error: miss(error) ?? MISSING };
  if (!data?.length) return { error: rpcWords({ ok: false, reason: "conflict" }) };
  return done(period === sub.period ? `You stay on ${period}.` : `Switched to ${period}. It starts with your next payment on ${dayLong(sub.period_end)}.`);
}

/** Pay now: only for a payment that didn't go through, or to renew mobile money in its last days. */
export async function payAgain(methodId: string): Promise<BillingResult> {
  if (!testPayments()) return { error: OFF };
  const c = await start(); if (!c) return { error: MISSING };
  const { sub, methods } = await loadBilling(c.user.id); if (!sub) return { error: "You are not on a paid plan." };
  if (!canPayNow(sub as SubRow, methods)) return { error: `Nothing to pay now. Your plan is paid until ${dayLong(sub.period_end)}.` };
  const m = methods.find((x) => x.id === methodId); if (!m) return { error: "Pick a way to pay." };
  if (!canSettle(sub, m)) return { error: CURRENCY_REFUSAL(sub) };
  const tried = attemptCharge(m); if (!tried.ok) return { error: declined(tried) };
  const r = await renewWith(c.user.id, sub, m);
  if (!r.ok) return { error: rpcWords(r) };
  return done("Paid. Thank you.");
}

/** More receipts for the list ("Show more"). */
export async function moreReceipts(before: string): Promise<{ receipts: Receipt[]; more: boolean }> {
  const c = await start(); if (!c) return { receipts: [], more: false };
  if (Number.isNaN(new Date(before).getTime())) return { receipts: [], more: false };
  return loadReceipts(c.user.id, before);
}

/** Test mode only: put the page into a state so every screen can be looked at. */
export async function testState(kind: "fail" | "expire" | "near_end" | "ended" | "grace_over" | "reset"): Promise<BillingResult> {
  if (!testPayments()) return { error: "Not available here." };
  const c = await start(); if (!c) return { error: MISSING };
  const { sub, methods } = await loadBilling(c.user.id);
  if (kind === "reset") {
    await c.db.from("subscriptions").delete().eq("user_id", c.user.id);
    await c.db.from("payments").delete().eq("user_id", c.user.id);
    await c.db.from("payment_methods").delete().eq("user_id", c.user.id);
    const r = await setPlan(c.user.id, "free");
    return r.error ? { error: MISSING } : done("Test data cleared.");
  }
  if (!sub) return { error: "Start a plan first." };
  const now = Date.now();
  // the grace days are counted from period_end, so a failed or lapsed plan has an end date in the past
  if (kind === "fail") await c.db.from("subscriptions").update({ status: "past_due", past_due_reason: "failed", retry_count: 0, period_end: new Date(now - 60_000).toISOString(), last_failed_at: new Date(now).toISOString() }).eq("user_id", c.user.id);
  if (kind === "near_end") await c.db.from("subscriptions").update({ period_end: new Date(now + 2 * 86400_000).toISOString(), reminder_sent_for: null }).eq("user_id", c.user.id);
  if (kind === "ended") await c.db.from("subscriptions").update({ period_end: new Date(now - 60_000).toISOString() }).eq("user_id", c.user.id);
  if (kind === "grace_over") await c.db.from("subscriptions").update({ status: "past_due", past_due_reason: "failed", retry_count: 3, period_end: new Date(now - 8 * 86400_000).toISOString(), last_failed_at: new Date(now - 8 * 86400_000).toISOString() }).eq("user_id", c.user.id);
  if (kind === "expire") { const card = methods.find((m) => m.kind === "card"); if (!card) return { error: "Add a card first." }; await c.db.from("payment_methods").update({ exp_month: 8, exp_year: 2026 }).eq("id", card.id); }
  return done("Done.");
}

/** While paid plans are not open: saves the plan someone picked so we can tell them when they can pay. Nothing is charged. */
export async function savePlanInterest(plan: string, period: string): Promise<BillingResult> {
  if (!(PLANS as readonly string[]).includes(plan) || (period !== "monthly" && period !== "yearly")) return { error: "Pick a plan from the list." };
  await requirePage();
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { plan_interest: `${plan}:${period}` } });
  if (error) return { error: "We couldn't save your pick. Please try again." };
  return { message: `Saved: ${plan === "pro" ? "Pro" : "Starter"}, ${period}. Nothing was charged. We will email you when you can pay.` };
}
