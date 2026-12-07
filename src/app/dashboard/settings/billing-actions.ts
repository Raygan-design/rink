"use server";

import { revalidatePath } from "next/cache";
import { addPeriod, canRemove, chargeFor, ghanaNumber, isCountry, maskCard, maskMomo, type Brand, type Method, type Period } from "@/lib/billing";
import { charge, loadBilling, setPlan, testPayments } from "@/lib/billing-server";
import { billingCurrency, type PaidPlan } from "@/lib/currency";
import { requirePage } from "@/lib/session";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface BillingResult { error?: string; message?: string }
const OFF = "Paid plans open soon. Nothing was charged.";
const MISSING = "Billing isn't switched on here yet. Try again soon.";
const PLANS = ["starter", "pro"] as const;

async function start() {
  const { user } = await requirePage();
  if (!hasAdmin()) return null;
  return { user, db: createAdmin() };
}
const done = (message: string): BillingResult => { revalidatePath("/dashboard/settings"); return { message }; };
const miss = (e: { message: string } | null) => (e && /relation .* does not exist|column .* does not exist|schema cache/i.test(e.message) ? MISSING : e?.message);

export async function setCountry(code: string): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  if (!isCountry(code)) return { error: "Pick a country from the list." };
  const { error } = await c.db.from("accounts").update({ country: code }).eq("user_id", c.user.id);
  if (error) return { error: miss(error) };
  revalidatePath("/dashboard/settings");
  return { message: billingCurrency(code) === "GHS" ? "Country saved. You pay in cedis (GH₵)." : "Country saved. You pay in US dollars (US$)." };
}

/** Adds a way to pay. Mobile money: network + number. Card: a test card while no payment provider is connected. */
export async function addMethod(input: { kind: "momo"; network: string; number: string; makeDefault?: boolean } | { kind: "card"; card: string; makeDefault?: boolean }): Promise<BillingResult & { id?: string }> {
  if (!testPayments()) return { error: OFF };
  const c = await start(); if (!c) return { error: MISSING };
  const { methods } = await loadBilling(c.user.id);
  if (methods.length >= 8) return { error: "You can save up to 8 payment methods. Remove one first." };
  let row: Omit<Method, "id" | "is_default" | "is_backup" | "nickname">;
  if (input.kind === "momo") {
    const n = ghanaNumber(input.number);
    if (!["mtn", "telecel", "airteltigo"].includes(input.network)) return { error: "Pick a network." };
    if (!n) return { error: "Type a Ghana mobile money number, like 024 123 4567." };
    const brand = input.network as Brand;
    row = { kind: "momo", brand, last4: n.slice(-4), masked: maskMomo(brand as "mtn", n), exp_month: null, exp_year: null };
  } else {
    const t = input.card === "mc5555" ? { brand: "mastercard" as const, last4: "5555", m: 3, y: 2029 } : { brand: "visa" as const, last4: "4242", m: 8, y: 2028 };
    row = { kind: "card", brand: t.brand, last4: t.last4, masked: maskCard(t.brand, t.last4), exp_month: t.m, exp_year: t.y };
  }
  if (methods.some((m) => m.masked === row.masked)) return { error: row.kind === "momo" ? "This number is already saved." : "This card is already saved." };
  const first = methods.length === 0;
  const wantDefault = first || !!input.makeDefault;
  const hasBackup = methods.some((m) => m.is_backup);
  if (wantDefault && !first) await c.db.from("payment_methods").update({ is_default: false }).eq("user_id", c.user.id).eq("is_default", true);
  const { data, error } = await c.db.from("payment_methods").insert({ user_id: c.user.id, ...row, is_default: wantDefault, is_backup: !wantDefault && !hasBackup && methods.length > 0, provider: "test" }).select("id").single();
  if (error) return { error: miss(error) };
  // the old default becomes the backup when there was none
  if (wantDefault && !first && !hasBackup) { const old = methods.find((m) => m.is_default); if (old) await c.db.from("payment_methods").update({ is_backup: true }).eq("id", old.id); }
  revalidatePath("/dashboard/settings");
  return { message: `${row.masked} added.`, id: data?.id as string };
}

export async function makeDefault(id: string): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { methods } = await loadBilling(c.user.id);
  const m = methods.find((x) => x.id === id); if (!m) return { error: "That method is gone." };
  if (m.is_default) return done("Already your default.");
  const old = methods.find((x) => x.is_default);
  await c.db.from("payment_methods").update({ is_default: false }).eq("user_id", c.user.id).eq("is_default", true);
  await c.db.from("payment_methods").update({ is_backup: false }).eq("id", id);
  await c.db.from("payment_methods").update({ is_default: true }).eq("id", id);
  if (old && !methods.some((x) => x.is_backup && x.id !== id)) await c.db.from("payment_methods").update({ is_backup: true }).eq("id", old.id);
  const { sub } = await loadBilling(c.user.id);
  if (sub) await c.db.from("subscriptions").update({ method_id: id }).eq("user_id", c.user.id);
  return done(`${m.nickname || m.masked} is now your default.`);
}

export async function makeBackup(id: string): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { methods } = await loadBilling(c.user.id);
  const m = methods.find((x) => x.id === id); if (!m) return { error: "That method is gone." };
  if (m.is_default) return { error: "Your default can't also be your backup." };
  await c.db.from("payment_methods").update({ is_backup: false }).eq("user_id", c.user.id).eq("is_backup", true);
  await c.db.from("payment_methods").update({ is_backup: true }).eq("id", id);
  return done(`${m.nickname || m.masked} is now your backup.`);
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
  await c.db.from("payment_methods").delete().eq("id", id).eq("user_id", c.user.id);
  if (sub?.method_id === id) { const next = fresh.find((x) => x.is_default && x.id !== id) ?? fresh.find((x) => x.id !== id); await c.db.from("subscriptions").update({ method_id: next?.id ?? null }).eq("user_id", c.user.id); }
  return done(`${m.nickname || m.masked} removed.`);
}

/** Start or switch to a paid plan. Pretend payment: only outside the live site. */
export async function startPlan(plan: string, period: Period, methodId: string): Promise<BillingResult> {
  if (!testPayments()) return { error: OFF };
  const c = await start(); if (!c) return { error: MISSING };
  if (!(PLANS as readonly string[]).includes(plan)) return { error: "Pick a plan." };
  if (period !== "monthly" && period !== "yearly") return { error: "Pick monthly or yearly." };
  const { country, methods, sub: current } = await loadBilling(c.user.id);
  const m = methods.find((x) => x.id === methodId); if (!m) return { error: "Pick a way to pay." };
  // already on this plan and period, and it has not run out: nothing to pay (a double click or a second tab must not charge twice)
  if (current && current.plan === plan && current.period === period && current.status === "active" && new Date(current.period_end).getTime() > Date.now() && !current.cancel_at_period_end) return { error: "You are already on this plan. Nothing was charged." };
  const currency = billingCurrency(country);
  const amount = chargeFor(plan as PaidPlan, currency, period);
  const row = { plan: plan as PaidPlan, period, currency, amount };
  if (!(await charge(c.user.id, row, m))) return { error: "This card has expired. Pick another way to pay." };
  const now = new Date();
  const { error } = await c.db.from("subscriptions").upsert({ user_id: c.user.id, ...row, status: "active", period_end: addPeriod(now, period).toISOString(), cancel_at_period_end: false, method_id: m.id, last_failed_at: null, updated_at: now.toISOString() });
  if (error) return { error: miss(error) };
  await setPlan(c.user.id, plan as PaidPlan);
  return done(`You are on ${plan[0].toUpperCase()}${plan.slice(1)}. Thank you.`);
}

export async function cancelPlan(): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  await c.db.from("subscriptions").update({ cancel_at_period_end: true, updated_at: new Date().toISOString() }).eq("user_id", c.user.id);
  return done("Your plan is cancelled. You keep it until the end of the period you paid for.");
}
export async function resumePlan(): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  await c.db.from("subscriptions").update({ cancel_at_period_end: false, updated_at: new Date().toISOString() }).eq("user_id", c.user.id);
  return done("Welcome back. Your plan keeps going.");
}

export async function switchPeriod(period: Period): Promise<BillingResult> {
  const c = await start(); if (!c) return { error: MISSING };
  const { sub, country } = await loadBilling(c.user.id); if (!sub) return { error: "You are not on a paid plan." };
  const currency = billingCurrency(country);
  await c.db.from("subscriptions").update({ period, currency, amount: chargeFor(sub.plan, currency, period), updated_at: new Date().toISOString() }).eq("user_id", c.user.id);
  return done(`Switched to ${period}. It starts with your next payment.`);
}

/** Pay again with a chosen method: for a failed payment, or to renew mobile money before it ends. */
export async function payAgain(methodId: string): Promise<BillingResult> {
  if (!testPayments()) return { error: OFF };
  const c = await start(); if (!c) return { error: MISSING };
  const { sub, methods } = await loadBilling(c.user.id); if (!sub) return { error: "You are not on a paid plan." };
  const m = methods.find((x) => x.id === methodId); if (!m) return { error: "Pick a way to pay." };
  // only when there is something to pay: failed, ended, or within 7 days of the end (a second click must not add another period)
  const left = new Date(sub.period_end).getTime() - Date.now();
  if (sub.status === "active" && !sub.last_failed_at && left > 7 * 86400_000) return { error: "Your plan is paid up for now. Nothing was charged." };
  if (!(await charge(c.user.id, sub, m))) return { error: "This card has expired. Pick another way to pay." };
  const from = new Date(Math.max(Date.now(), new Date(sub.period_end).getTime()));
  await c.db.from("subscriptions").update({ status: "active", last_failed_at: null, method_id: m.id, period_end: addPeriod(from, sub.period).toISOString(), cancel_at_period_end: false, updated_at: new Date().toISOString() }).eq("user_id", c.user.id);
  await setPlan(c.user.id, sub.plan);
  return done("Paid. Thank you.");
}

/** Test mode only: put the page into a state so every screen can be looked at. */
export async function testState(kind: "fail" | "expire" | "near_end" | "reset"): Promise<BillingResult> {
  if (!testPayments()) return { error: "Not available here." };
  const c = await start(); if (!c) return { error: MISSING };
  const { sub, methods } = await loadBilling(c.user.id);
  if (kind === "reset") {
    await c.db.from("subscriptions").delete().eq("user_id", c.user.id);
    await c.db.from("payments").delete().eq("user_id", c.user.id);
    await c.db.from("payment_methods").delete().eq("user_id", c.user.id);
    await setPlan(c.user.id, "free");
    return done("Test data cleared.");
  }
  if (!sub) return { error: "Start a plan first." };
  if (kind === "fail") await c.db.from("subscriptions").update({ status: "past_due", last_failed_at: new Date().toISOString() }).eq("user_id", c.user.id);
  if (kind === "near_end") await c.db.from("subscriptions").update({ period_end: new Date(Date.now() + 2 * 86400_000).toISOString() }).eq("user_id", c.user.id);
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
