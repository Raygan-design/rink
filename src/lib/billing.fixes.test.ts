// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import {
  addPeriod, awaitMomoApproval, canSettle, chargeFor, DAY, effectivePlan, ghanaNumber, graceOver, keepUntil, momoNumberError, planStep, renewalWindow, switchQuote, testDatabaseAllowed,
  type Method, type SubRow,
} from "./billing";
import { billingEmailWords } from "./billing-email";
import { demoBilling } from "./demo-billing";

const card = (o: Partial<Method> = {}): Method => ({ id: "c", kind: "card", brand: "visa", last4: "4242", masked: "Visa ending 4242", exp_month: 8, exp_year: 2030, nickname: null, is_default: true, is_backup: false, ...o });
const sub = (o: Partial<SubRow> = {}): SubRow => ({ plan: "starter", period: "monthly", currency: "USD", amount: 4, status: "active", period_end: "2027-01-01T00:00:00.000Z", cancel_at_period_end: false, method_id: "c", last_failed_at: null, ...o });

describe("item 4: one rule for paying after the end date", () => {
  const old = new Date("2027-01-01T00:00:00Z");
  it("inside the 7 days the new period starts at the old end; after them it starts today", () => {
    expect(renewalWindow(old, "monthly", new Date(old.getTime() + 7 * DAY)).start).toEqual(old);
    const late = new Date(old.getTime() + 7 * DAY + 1000);
    expect(renewalWindow(old, "monthly", late).start).toEqual(late);
  });
  it("grace is counted from period_end, and the app drops the plan on the same day the database does", () => {
    expect(keepUntil(old).toISOString()).toBe("2027-01-08T00:00:00.000Z");
    expect(planStep(sub({ status: "past_due", past_due_reason: "failed", retry_count: 3, last_failed_at: "2027-01-02T00:00:00Z" }), [card()], new Date(old.getTime() + 7 * DAY))).toEqual({ t: "wait" });
    expect(planStep(sub({ status: "past_due", past_due_reason: "failed", retry_count: 3, last_failed_at: "2027-01-02T00:00:00Z" }), [card()], new Date(old.getTime() + 7 * DAY + 1))).toEqual({ t: "end" });
    expect(graceOver(old.toISOString(), new Date(old.getTime() + 7 * DAY))).toBe(false);
  });
});

describe("item 9: upgrade charge is rounded once and only goes down", () => {
  for (const [name, plan, amount, days] of [["monthly", "starter", 4, 31], ["yearly", "starter", 36, 365]] as const) {
    it(`${name}: never up as days pass, never negative, never above the full difference`, () => {
      const end = new Date("2027-12-31T00:00:00Z");
      const s = { plan, period: name, amount, currency: "USD" as const, period_end: end.toISOString() };
      let prev = Infinity;
      for (let d: number = days; d >= 0; d--) {
        const q = switchQuote(s, "pro", new Date(end.getTime() - d * DAY - (d === 0 ? 1000 : 0 as number)));
        if (q.kind !== "upgrade") throw new Error("not an upgrade");
        expect(q.charge).toBeGreaterThanOrEqual(0);
        expect(q.charge).toBeLessThanOrEqual(q.full - amount);
        expect(q.charge).toBeLessThanOrEqual(prev);
        prev = q.charge;
      }
    });
  }
});

describe("item 14: the billing day is kept", () => {
  it("31 Jan -> 28 Feb -> 31 Mar -> 30 Apr", () => {
    let d = new Date("2027-01-31T00:00:00Z");
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) { d = addPeriod(d, "monthly", 31); seen.push(d.toISOString().slice(0, 10)); }
    expect(seen).toEqual(["2027-02-28", "2027-03-31", "2027-04-30"]);
  });
  it("without the anchor, it would drift (why anchor_day exists)", () => {
    expect(addPeriod(addPeriod(new Date("2027-01-31T00:00:00Z"), "monthly"), "monthly").toISOString().slice(0, 10)).toBe("2027-03-28");
  });
  it("renewalWindow passes the anchor on", () => {
    const w = renewalWindow(new Date("2027-02-28T00:00:00Z"), "monthly", new Date("2027-02-28T01:00:00Z"), 31);
    expect(w.end.toISOString().slice(0, 10)).toBe("2027-03-31");
    expect(w.anchor).toBe(31);
  });
});

describe("item 6: Ghana numbers", () => {
  it("10 digits with the 0, or +233 / 233", () => {
    for (const n of ["024 123 4567", "0241234567", "+233 24 123 4567", "233241234567", "+233 024 123 4567"]) expect(ghanaNumber(n)).toBe("241234567");
  });
  it("rejects short, long, bare 9 digits and unknown prefixes", () => {
    for (const n of ["", "24 123 4567", "024123456", "02412345678", "0341234567", "0231234567", "abc"]) expect(ghanaNumber(n)).toBeNull();
  });
  it("every listed prefix belongs to its network", () => {
    const ok: Record<string, string[]> = { mtn: ["024", "025", "053", "054", "055", "059"], telecel: ["020", "050"], airteltigo: ["026", "027", "056", "057"] };
    for (const [net, ps] of Object.entries(ok)) for (const p of ps) { expect(momoNumberError(`${p}1234567`, net)).toBeNull(); }
  });
  it("says plainly when the network does not match", () => {
    expect(momoNumberError("0501234567", "mtn")).toMatch(/That number looks like Telecel, not MTN/);
    expect(momoNumberError("0261234567", "telecel")).toMatch(/AirtelTigo, not Telecel/);
    expect(momoNumberError("12345", "mtn")).toMatch(/Ghana mobile money number/);
  });
});

describe("item 13: money must match the plan", () => {
  it("a cedi plan needs mobile money (or a card with the fallback on); a dollar plan needs a card", () => {
    const momo = { kind: "momo" as const };
    expect(canSettle({ currency: "GHS" }, momo)).toBe(true);
    expect(canSettle({ currency: "GHS" }, card())).toBe(false);
    expect(canSettle({ currency: "GHS", card_fallback: true }, card())).toBe(true);
    expect(canSettle({ currency: "USD" }, card())).toBe(true);
    expect(canSettle({ currency: "USD" }, momo)).toBe(false);
  });
});

describe("items 7, 8, 17, 18, 15", () => {
  it("cancel while failing ends it", () => {
    expect(planStep(sub({ status: "past_due", cancel_at_period_end: true, past_due_reason: "failed", last_failed_at: "2027-01-02T00:00:00Z" }), [card()], new Date("2027-01-03T00:00:00Z"))).toEqual({ t: "end" });
  });
  it("no free upgrade at or after the end", () => {
    expect(switchQuote({ plan: "starter", period: "monthly", amount: 4, currency: "USD", period_end: "2027-01-01T00:00:00Z" }, "pro", new Date("2027-01-01T00:00:00Z"))).toEqual({ kind: "ended" });
  });
  it("effectivePlan mirrors the database clock", () => {
    const end = "2027-01-01T00:00:00Z";
    expect(effectivePlan("pro", { period_end: end }, new Date("2027-01-08T00:00:00Z"))).toBe("pro");
    expect(effectivePlan("pro", { period_end: end }, new Date("2027-01-08T00:00:01Z"))).toBe("free");
    expect(effectivePlan("pro", { period_end: end, cancel_at_period_end: true }, new Date("2027-01-01T00:00:00Z"))).toBe("free");
    expect(effectivePlan("starter", null)).toBe("starter");
  });
  it("test payments only against the staging project", () => {
    expect(testDatabaseAllowed("https://qqgucjnytxzuwszrgupm.supabase.co")).toBe(true);
    for (const u of [undefined, "https://qwpekudkjisuptjqwzfz.supabase.co", "https://db.rinkbio.com"]) expect(testDatabaseAllowed(u)).toBe(false);
  });
  it("the 'plan has ended' email says the page is on Free and nothing was deleted", () => {
    const w = billingEmailWords({ kind: "dropped", plan: "Pro", date: "1 Jan 2027" });
    expect(w.lead).toMatch(/on Free/); expect(w.lead).toMatch(/Nothing was deleted/);
  });
});

describe("item 5: the pretend phone approval", () => {
  it("approves, declines on 1111, and never answers on 0000 (until cancelled)", async () => {
    expect(await awaitMomoApproval({ last4: "4567" })).toBe("approved");
    expect(await awaitMomoApproval({ last4: "1111" })).toBe("declined");
    const ac = new AbortController(); const p = awaitMomoApproval({ last4: "0000", signal: ac.signal });
    ac.abort(); expect(await p).toBe("timeout");
  });
});

describe("item 21: demo", () => {
  it("?plan=starter|pro gives a USD card plan, monthly or yearly", () => {
    const now = new Date("2026-12-18T00:00:00Z");
    const a = demoBilling(undefined, now, "starter", "yearly").sub!;
    expect([a.plan, a.period, a.currency, a.amount]).toEqual(["starter", "yearly", "USD", chargeFor("starter", "USD", "yearly")]);
    const b = demoBilling(undefined, now, "pro").sub!;
    expect([b.plan, b.period, b.currency]).toEqual(["pro", "monthly", "USD"]);
    expect(demoBilling("late", now).sub!.currency).toBe("USD");
    expect(demoBilling(undefined, now).sub).toBeNull();
  });
});

/* ───────── migration 0061 on a real Postgres ───────── */
describe("migration 0061 (SQL)", () => {
  let db: PGlite;
  const U = "00000000-0000-0000-0000-0000000000c1";
  const q = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows as Record<string, unknown>[];
  const call = (fn: string, ...args: unknown[]) => db.query(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args.map((a) => (a !== null && typeof a === "object" ? JSON.stringify(a) : a)));
  const fails = async (fn: string, ...args: unknown[]) => { try { await call(fn, ...args); return ""; } catch (e) { return String((e as Error).message); } };
  const sub = (o: Record<string, unknown> = {}) => ({ plan: "starter", period: "monthly", currency: "USD", amount: 4, period_end: "2027-01-31T00:00:00Z", method_id: null, ...o });
  const pay = { plan: "starter", period: "monthly", currency: "USD", amount: 4, method_label: "Visa", method_kind: "card", method_last4: "4242", period_start: "2026-12-31T00:00:00Z", period_end: "2027-01-31T00:00:00Z" };
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create table accounts(user_id uuid primary key, plan text not null default 'free');
      create table payment_methods(id uuid primary key default gen_random_uuid(), user_id uuid);
      create table subscriptions(user_id uuid primary key, plan text not null, period text not null, currency text not null, amount numeric not null,
        status text not null default 'active', period_end timestamptz not null, cancel_at_period_end boolean not null default false,
        method_id uuid, last_failed_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now());
      create table payments(id uuid primary key default gen_random_uuid(), user_id uuid not null, plan text, period text, currency text, amount numeric, status text, method_label text, created_at timestamptz default now());
      create table pages(id uuid primary key default gen_random_uuid(), owner uuid, smart_rules jsonb not null default '[]');
      create table invoices(id uuid primary key default gen_random_uuid());
      create function limit_of(p text, what text) returns int language sql immutable as $$ select null::int $$;
    `);
    await db.exec(readFileSync("supabase/migrations/0045_billing_safety.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/0061_billing_clock.sql", "utf8"));
    await db.query("insert into accounts(user_id, plan) values ($1, 'pro')", [U]);
  });
  const setEnd = (days: number, extra = "") => db.exec(`delete from subscriptions; insert into subscriptions(user_id, plan, period, currency, amount, period_end${extra ? ", cancel_at_period_end" : ""}) values ('${U}','pro','monthly','USD',8, now() + interval '${days} days'${extra ? ", " + extra : ""})`);
  it("plan_of: kept for 7 days after the end, Free after", async () => {
    await setEnd(5); expect((await q("select plan_of($1) p", [U]))[0].p).toBe("pro");
    await setEnd(-6); expect((await q("select plan_of($1) p", [U]))[0].p).toBe("pro");
    await setEnd(-8); expect((await q("select plan_of($1) p", [U]))[0].p).toBe("free");
    expect((await q("select plan from accounts where user_id=$1", [U]))[0].plan).toBe("pro"); // accounts.plan is untouched
  });
  it("plan_of: cancelled counts as Free as soon as its period is over; not before", async () => {
    await setEnd(-1, "true"); expect((await q("select plan_of($1) p", [U]))[0].p).toBe("free");
    await setEnd(3, "true"); expect((await q("select plan_of($1) p", [U]))[0].p).toBe("pro");
  });
  it("plan_of: no subscription = accounts.plan; unknown user = free", async () => {
    await db.exec("delete from subscriptions");
    expect((await q("select plan_of($1) p", [U]))[0].p).toBe("pro");
    expect((await q("select plan_of('00000000-0000-0000-0000-00000000dead') p"))[0].p).toBe("free");
  });
  it("a renewal that started before Cancel (or a downgrade) rolls back, payment included", async () => {
    await db.exec("delete from subscriptions; delete from payments; update accounts set plan='free'");
    await call("charge_period", U, "start:1", "start", null, sub({ anchor_day: 31 }), pay);
    expect((await q("select anchor_day from subscriptions"))[0].anchor_day).toBe(31);
    await db.exec("update subscriptions set cancel_at_period_end = true"); // the person pressed Cancel after the renewal read the row
    const expectOld = { period_end: "2027-01-31T00:00:00Z", status: "active", plan: "starter", cancel_at_period_end: false, pending_plan: null, pending_period: null };
    expect(await fails("charge_period", U, "renew:1", "renew", expectOld, sub({ period_end: "2027-02-28T00:00:00Z" }), pay)).toContain("billing_conflict");
    expect((await q("select count(*)::int n from payments"))[0].n).toBe(1);
    expect((await q("select cancel_at_period_end c from subscriptions"))[0].c).toBe(true);
    await db.exec("update subscriptions set cancel_at_period_end = false, pending_plan = 'starter'");
    expect(await fails("charge_period", U, "renew:2", "renew", expectOld, sub({ period_end: "2027-02-28T00:00:00Z" }), pay)).toContain("billing_conflict");
  });
  it("an old caller that sends only period_end/status/plan still works, and the anchor day survives a renewal", async () => {
    await db.exec("update subscriptions set pending_plan = null");
    await call("charge_period", U, "renew:3", "renew", { period_end: "2027-01-31T00:00:00Z", status: "active", plan: "starter" }, sub({ period_end: "2027-02-28T00:00:00Z" }), pay);
    expect((await q("select anchor_day from subscriptions"))[0].anchor_day).toBe(31);
  });
});
