// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addPeriod, canPayNow, chargeCurrencyFor, chargeFor, graceOver, idemKey, isoKey, planStep, renewalTerms, renewalWindow, switchQuote, DAY, GRACE_DAYS, testDatabaseAllowed,
  type Method, type SubRow,
} from "./billing";
import { testPaymentsAllowed, LIVE_DB_REF } from "./plan-limits";

/** QA-E: loopholes in the subscription state machine (pure rules). Each test says BLOCKED / BYPASSED / WRONG. */
const card = (o: Partial<Method> = {}): Method => ({ id: "c", kind: "card", brand: "visa", last4: "4242", masked: "Visa ending 4242", exp_month: 8, exp_year: 2030, nickname: null, is_default: true, is_backup: false, ...o });
const momo = (o: Partial<Method> = {}): Method => ({ id: "k", kind: "momo", brand: "mtn", last4: "4567", masked: "MTN MoMo 024 *** 4567", exp_month: null, exp_year: null, nickname: null, is_default: true, is_backup: false, ...o });
const sub = (o: Partial<SubRow> = {}): SubRow => ({ plan: "starter", period: "monthly", currency: "USD", amount: 4, status: "active", period_end: "2027-01-01T00:00:00.000Z", cancel_at_period_end: false, method_id: "c", last_failed_at: null, ...o });

describe("free days from cycling / upgrades", () => {
  it("BYPASSED: an upgrade AFTER period_end (cron/Settings has not synced yet) is quoted at 0 -> Pro for nothing, and the server action does not check the date", () => {
    const q = switchQuote(sub(), "pro", new Date("2027-01-01T06:00:00Z")); // 6 h after the period ended
    // FIXED (0061 round): after the end date there is no upgrade to quote ("Your plan has ended. Renew it first."), never a free Pro
    expect(q).toEqual({ kind: "ended" });
  });

  it("BYPASSED: after that free upgrade a MOBILE MONEY plan gets 'lapse' -> past_due -> up to 7 more days of Pro, never charged", () => {
    const upgraded = sub({ plan: "pro", amount: 96, currency: "GHS", method_id: "k", cancel_at_period_end: false });
    const step = planStep(upgraded, [momo()], new Date("2027-01-01T07:30:00Z"));
    expect(step).toEqual({ t: "lapse" });
  });

  it("BLOCKED: upgrade proration cannot go below what was paid (monthly Starter -> Pro, any day)", () => {
    for (let d = 0; d <= 30; d++) {
      const now = new Date(Date.UTC(2026, 11, 1 + d, 12));
      const q = switchQuote(sub({ amount: 4, period_end: "2027-01-01T00:00:00Z" }), "pro", now);
      if (q.kind !== "upgrade") throw new Error("x");
      // Pro-for-the-rest minus Starter-credit-for-the-rest: never negative, never more than the full difference
      expect(q.charge).toBeGreaterThanOrEqual(0);
      expect(q.charge).toBeLessThanOrEqual(4);
    }
  });

  it("BLOCKED: downgrade is never refunded or credited (Pro -> Starter quote has no charge or credit fields)", () => {
    expect(switchQuote(sub({ plan: "pro", amount: 8 }), "starter", new Date("2026-12-10T00:00:00Z"))).toEqual({ kind: "downgrade", on: "2027-01-01T00:00:00.000Z" });
  });

  it("BLOCKED: monthly->yearly->monthly credits: a period switch is only a pending flag, the quote for the next renewal uses the table price", () => {
    const s = sub({ pending_period: "yearly" });
    expect(renewalTerms(s)).toEqual({ plan: "starter", period: "yearly", amount: chargeFor("starter", "USD", "yearly") });
    const back = sub({ pending_period: null });
    expect(renewalTerms(back).amount).toBe(4);
  });

  it("BLOCKED: upgrade key is per from-plan/to-plan/period_end, so a second tab cannot upgrade twice; two plans only -> no ping-pong inside a period", () => {
    const k1 = idemKey("upgrade", "u", "starter-pro", isoKey("2027-01-01T00:00:00+00:00"));
    const k2 = idemKey("upgrade", "u", "starter-pro", isoKey("2027-01-01T00:00:00.000Z"));
    expect(k1).toBe(k2);
  });

  it("BLOCKED: a late-renewed period never gives free months (one charge, period starts now)", () => {
    const now = new Date("2027-06-01T00:00:00Z");
    const w = renewalWindow(new Date("2027-01-01T00:00:00Z"), "monthly", now);
    expect(w.start.getTime()).toBe(now.getTime());
    expect(w.end.getTime()).toBe(addPeriod(now, "monthly").getTime());
  });
});

describe("grace", () => {
  it("BLOCKED: grace is exactly 7 days in the app (GRACE_DAYS, graceOver, terms page agree)", () => {
    expect(GRACE_DAYS).toBe(7);
    const f = "2026-12-01T00:00:00Z";
    expect(graceOver(f, new Date(Date.parse(f) + 7 * DAY))).toBe(false);
    expect(graceOver(f, new Date(Date.parse(f) + 7 * DAY + 1))).toBe(true);
  });

  it("WRONG (design): grace is counted from the FAILURE time, not from period_end. If the first sync is a day late the person keeps the paid plan ~8 days after period_end", () => {
    const periodEnd = Date.parse("2027-01-01T00:00:00Z");
    const failedAt = periodEnd + 1 * DAY - 1000; // cron ran ~24 h later (it runs once a day at 07:30)
    expect(graceOver(new Date(failedAt).toISOString(), new Date(periodEnd + 7.9 * DAY))).toBe(false);
  });

  it("BYPASSED (small): paying inside the grace but more than 7 days after period_end restarts the period NOW, so the person got ~8 free days and pays a full period", () => {
    const oldEnd = new Date("2027-01-01T00:00:00Z");
    const payAt = new Date(oldEnd.getTime() + 7 * DAY + 3600_000); // 7 d 1 h later, still inside grace (failure was recorded a day late)
    const w = renewalWindow(oldEnd, "monthly", payAt);
    expect(w.start.getTime()).toBe(payAt.getTime());
    expect(w.end.getTime() - payAt.getTime()).toBeGreaterThan(28 * DAY); // a whole month starting now: the 7 d 1 h in between were free
    expect(graceOver(new Date(oldEnd.getTime() + DAY - 1000).toISOString(), payAt)).toBe(false);
  });

  it("FIXED: a past_due plan that the owner CANCELLED is not retried or charged: it ends (and a renewal that started before Cancel can no longer clear it: see 0061)", () => {
    const s = sub({ status: "past_due", cancel_at_period_end: true, last_failed_at: "2026-12-30T00:00:00Z", retry_count: 0, past_due_reason: "failed" });
    const step = planStep(s, [card()], new Date("2026-12-31T01:00:00Z"));
    expect(step).toEqual({ t: "end" });
  });
});

describe("what 'Pay' shows vs what it charges", () => {
  it("WRONG CHARGE: the Pay-now button prints sub.amount (BillingScreen.tsx:293) but payAgain charges renewalTerms(sub).amount; with a pending yearly switch it shows US$4 and charges US$36", () => {
    const s = sub({ status: "past_due", pending_period: "yearly", past_due_reason: "failed", last_failed_at: "2027-01-02T00:00:00Z" });
    expect(s.amount).toBe(4);
    expect(renewalTerms(s).amount).toBe(36);
  });

  it("WRONG CHARGE: same with a pending downgrade (shows the Pro price, charges the Starter price: over-states) and a pending upgrade-period on Pro", () => {
    const s = sub({ plan: "pro", amount: 8, status: "past_due", pending_plan: "starter", past_due_reason: "failed", last_failed_at: "2027-01-02T00:00:00Z" });
    expect(renewalTerms(s).amount).toBe(4);
  });
});

describe("currency vs method (server trusts sub.currency, any of the user's methods may pay)", () => {
  it("WRONG CHARGE (latent, matters when Paystack is wired): a GHS mobile-money plan paid with a card charges the GHS amount on a USD card; switchPlan/payAgain/renewWith never re-derive currency from the method", () => {
    const s = sub({ currency: "GHS", amount: 48, method_id: "k" });
    expect(chargeCurrencyFor("card")).toBe("USD");
    // renewalTerms keeps sub.currency; renewWith() -> pay: { ...terms, currency: sub.currency, method: payer }
    expect(renewalTerms(s).amount).toBe(48);
    // payer chosen by the user in payAgain(methodId): any own method, here a card
    expect(canPayNow(s, [momo(), card({ is_default: false })], new Date("2026-12-30T00:00:00Z"))).toBe(true);
  });
});

describe("mobile money 'Pay now' window", () => {
  const ms = [momo()];
  const s = sub({ method_id: "k", currency: "GHS", amount: 48 });
  it("BLOCKED: opens exactly 3 days before the end, not earlier", () => {
    expect(canPayNow(s, ms, new Date(Date.parse(s.period_end) - 3 * DAY - 1))).toBe(false);
    expect(canPayNow(s, ms, new Date(Date.parse(s.period_end) - 3 * DAY))).toBe(true);
  });
  it("BLOCKED: a cancelled plan cannot be paid early", () => {
    expect(canPayNow({ ...s, cancel_at_period_end: true }, ms, new Date(Date.parse(s.period_end) - DAY))).toBe(false);
  });
  it("BLOCKED: after paying (end moved a month on) the window is closed again, so no double pay-ahead", () => {
    const paid = { ...s, period_end: addPeriod(new Date(s.period_end), "monthly").toISOString() };
    expect(canPayNow(paid, ms, new Date(s.period_end))).toBe(false);
  });
  it("note: window stays open forever after period_end if nobody synced (active + overdue): paying then is legit and renewalWindow restarts from now", () => {
    expect(canPayNow(s, ms, new Date(Date.parse(s.period_end) + 40 * DAY))).toBe(true);
  });
});

describe("test-payments guard (pure part)", () => {
  const ok = { flag: "1", vercelEnv: "preview", nodeEnv: "production", supabaseUrl: "https://qqgucjnytxzuwszrgupm.supabase.co" };
  it("BLOCKED: production, live DB ref, missing flag, flag != '1'", () => {
    expect(testPaymentsAllowed(ok)).toBe(true);
    expect(testPaymentsAllowed({ ...ok, vercelEnv: "production" })).toBe(false);
    expect(testPaymentsAllowed({ ...ok, supabaseUrl: `https://${LIVE_DB_REF}.supabase.co` })).toBe(false);
    expect(testPaymentsAllowed({ ...ok, flag: "true" })).toBe(false);
    expect(testPaymentsAllowed({ ...ok, flag: undefined })).toBe(false);
    expect(testPaymentsAllowed({ flag: "1", nodeEnv: "production" })).toBe(false);
  });
  it("testPaymentsAllowed alone is still loose (substring check) ...", () => {
    expect(testPaymentsAllowed({ flag: "1", vercelEnv: "preview", nodeEnv: "production", supabaseUrl: "https://db.rinkbio.com" })).toBe(true);
    expect(testPaymentsAllowed({ flag: "1", vercelEnv: "preview", nodeEnv: "production" })).toBe(true);
  });
  it("FIXED: ... but billing's testPayments() also needs the database to be exactly the staging project (an allow-list of one)", () => {
    expect(testDatabaseAllowed("https://qqgucjnytxzuwszrgupm.supabase.co")).toBe(true);
    for (const u of [undefined, "", "https://db.rinkbio.com", `https://${LIVE_DB_REF}.supabase.co`, "https://qqgucjnytxzuwszrgupm.supabase.co.evil.com", "http://x", "not a url"]) expect(testDatabaseAllowed(u as never)).toBe(false);
  });
});

/* ───────── the real server actions, with the database mocked so any call is visible ───────── */
const calls: string[] = [];
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/session", () => ({ requirePage: async () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { updateUser: async () => ({ error: null }) } }) }));
vi.mock("@/lib/supabase/admin", () => {
  const chain = (name: string): unknown => new Proxy(() => {}, {
    get: (_t, p) => { if (p === "then") return (res: (v: unknown) => void) => res({ data: null, error: null }); calls.push(`${name}.${String(p)}`); return chain(`${name}.${String(p)}`); },
    apply: () => chain(name),
  });
  return { hasAdmin: () => true, createAdmin: () => chain("db") };
});

describe("test-only server actions in production (server-side guard)", () => {
  beforeEach(() => { calls.length = 0; vi.unstubAllEnvs(); });
  const prod = () => { vi.stubEnv("ENABLE_TEST_PAYMENTS", "1"); vi.stubEnv("VERCEL_ENV", "production"); };

  it("BLOCKED: testState (fail / expire / near_end / ended / grace_over / reset), addMethod, startPlan, switchPlan, payAgain refuse on production and never touch the database", async () => {
    prod();
    const a = await import("../app/dashboard/settings/billing-actions");
    for (const k of ["fail", "expire", "near_end", "ended", "grace_over", "reset"] as const) expect(await a.testState(k)).toEqual({ error: "Not available here." });
    expect((await a.addMethod({ kind: "card", card: "visa4242" })).error).toMatch(/aren't switched on/);
    expect((await a.startPlan("pro", "yearly", "x")).error).toMatch(/aren't switched on/);
    expect((await a.switchPlan("pro", "monthly", "x", true)).error).toMatch(/aren't switched on/);
    expect((await a.payAgain("x")).error).toMatch(/aren't switched on/);
    expect(calls).toEqual([]);
  });

  it("BLOCKED: without the flag the same is true even on a preview", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const a = await import("../app/dashboard/settings/billing-actions");
    expect(await a.testState("reset")).toEqual({ error: "Not available here." });
    expect(calls).toEqual([]);
  });

  it("BLOCKED (no charge): the actions that stay open in production (cancel, setCardFallback, switchPeriod, resumePlan inside the paid period) never create a payment or change plan/period_end", async () => {
    prod();
    const a = await import("../app/dashboard/settings/billing-actions");
    await a.cancelPlan(); await a.setCardFallback(true); await a.switchPeriod("yearly");
    expect(calls.some((c) => /rpc/.test(c))).toBe(false);
    expect(calls.some((c) => /payments\./.test(c))).toBe(false);
  });
});

