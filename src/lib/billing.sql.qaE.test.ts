// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

/** QA-E: the REAL migration 0045 (charge_period / fail_period / end_subscription) on an in-memory Postgres. */
let db: PGlite;
const U = "00000000-0000-0000-0000-0000000000e1";
const q = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows as Record<string, unknown>[];
const fails = async (sql: string, p: unknown[] = []) => { try { await db.query(sql, p); return ""; } catch (e) { return String((e as Error).message); } };
const reset = async () => { await db.exec("truncate payments; truncate subscriptions; update accounts set plan='free';"); };
const call = (fn: string, ...args: unknown[]) => db.query(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args.map((a) => (a !== null && typeof a === "object" ? JSON.stringify(a) : a)));
const pay = (o: Record<string, unknown> = {}) => ({ plan: "starter", period: "monthly", currency: "USD", amount: 4, method_label: "Visa", method_kind: "card", method_last4: "4242", period_start: "2026-12-01T00:00:00Z", period_end: "2027-01-01T00:00:00Z", ...o });
const sub = (o: Record<string, unknown> = {}) => ({ plan: "starter", period: "monthly", currency: "USD", amount: 4, period_end: "2027-01-01T00:00:00Z", method_id: null, ...o });
const EXP = (o: Record<string, unknown> = {}) => ({ period_end: "2027-01-01T00:00:00Z", status: "active", plan: "starter", ...o });

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table accounts(user_id uuid primary key, plan text not null default 'free');
    create table payment_methods(id uuid primary key default gen_random_uuid(), user_id uuid);
    create table subscriptions(user_id uuid primary key, plan text not null check (plan in ('starter','pro','studio')), period text not null, currency text not null, amount numeric not null,
      status text not null default 'active' check (status in ('active','past_due')), period_end timestamptz not null, cancel_at_period_end boolean not null default false,
      method_id uuid, last_failed_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now());
    create table payments(id uuid primary key default gen_random_uuid(), user_id uuid not null, plan text, period text, currency text, amount numeric, status text, method_label text, created_at timestamptz default now());
    create table pages(id uuid primary key default gen_random_uuid(), owner uuid, smart_rules jsonb not null default '[]');
    create table invoices(id uuid primary key default gen_random_uuid());
    create function limit_of(p text, what text) returns int language sql immutable as $$ select null::int $$;
  `);
  await db.exec(readFileSync("supabase/migrations/0045_billing_safety.sql", "utf8"));
  await db.query("insert into accounts(user_id) values ($1)", [U]);
});

describe("charge_period / fail_period on the real SQL", () => {
  it("BLOCKED: two tabs start two different plans at once: the second one rolls back its payment", async () => {
    await reset();
    await call("charge_period", U, "start:u:starter:monthly:1", "start", null, sub(), pay());
    const err = await fails("select public.charge_period($1,$2,$3,null,$4,$5)", [U, "start:u:pro:yearly:1", "start", JSON.stringify(sub({ plan: "pro", period: "yearly", amount: 72 })), JSON.stringify(pay({ plan: "pro", period: "yearly", amount: 72 }))]);
    expect(err).toContain("billing_conflict");
    expect((await q("select count(*)::int n from payments"))[0].n).toBe(1);
    expect((await q("select plan from accounts where user_id=$1", [U]))[0].plan).toBe("starter");
  });

  it("BLOCKED: the same renewal key twice is a duplicate, not a second charge or a second period", async () => {
    await reset();
    await call("charge_period", U, "start:a", "start", null, sub(), pay());
    const a = (await call("charge_period", U, `renew:${U}:2027-01-01`, "renew", EXP(), sub({ period_end: "2027-02-01T00:00:00Z" }), pay()))!.rows[0] as { r: { ok: boolean } };
    expect(a.r.ok).toBe(true);
    const b = (await call("charge_period", U, `renew:${U}:2027-01-01`, "renew", EXP(), sub({ period_end: "2027-02-01T00:00:00Z" }), pay()))!.rows[0] as { r: { ok: boolean; reason: string } };
    expect(b.r).toMatchObject({ ok: false, reason: "duplicate" });
    expect((await q("select count(*)::int n from payments"))[0].n).toBe(2);
  });

  it("BLOCKED: renew with a stale period_end (other tab already renewed) raises billing_conflict and keeps no payment", async () => {
    await reset();
    await call("charge_period", U, "start:a", "start", null, sub(), pay());
    const err = await fails("select public.charge_period($1,$2,'renew',$3,$4,$5)", [U, "renew:other", JSON.stringify(EXP({ period_end: "2026-12-01T00:00:00Z" })), JSON.stringify(sub()), JSON.stringify(pay())]);
    expect(err).toContain("billing_conflict");
    expect((await q("select count(*)::int n from payments"))[0].n).toBe(1);
  });

  it("BYPASSED (race, low): the compare-and-set ignores cancel_at_period_end, so a renewal that read the row BEFORE the user cancelled charges them and silently clears the cancel", async () => {
    await reset();
    await call("charge_period", U, "start:a", "start", null, sub(), pay());
    const exp = EXP(); // the cron read this row (cancel = false)
    await db.query("update subscriptions set cancel_at_period_end = true where user_id = $1", [U]); // user presses Cancel a moment later
    await call("charge_period", U, `renew:${U}:2027-01-01`, "renew", exp, sub({ period_end: "2027-02-01T00:00:00Z" }), pay());
    expect((await q("select cancel_at_period_end c from subscriptions"))[0].c).toBe(false); // cancel lost, a payment taken
    expect((await q("select count(*)::int n from payments where kind='renew'"))[0].n).toBe(1);
  });

  it("BYPASSED (race, low): a pending downgrade set after the renewal read the row is wiped by the renewal", async () => {
    await reset();
    await call("charge_period", U, "start:a", "start", null, sub({ plan: "pro", amount: 8 }), pay({ plan: "pro", amount: 8 }));
    const exp = EXP({ plan: "pro" });
    await db.query("update subscriptions set pending_plan = 'starter' where user_id = $1", [U]);
    await call("charge_period", U, "renew:x", "renew", exp, sub({ plan: "pro", amount: 8, period_end: "2027-02-01T00:00:00Z" }), pay({ plan: "pro", amount: 8 }));
    expect((await q("select pending_plan p, plan from subscriptions"))[0]).toMatchObject({ p: null, plan: "pro" });
  });

  it("BYPASSED: a zero-charge upgrade writes no payment row and no key, and un-cancels the plan", async () => {
    await reset();
    await call("charge_period", U, "start:a", "start", null, sub(), pay());
    await db.query("update subscriptions set cancel_at_period_end = true where user_id = $1", [U]);
    await call("charge_period", U, "upgrade:free", "upgrade", EXP(), sub({ plan: "pro", amount: 8 }), null);
    expect((await q("select plan, cancel_at_period_end c from subscriptions"))[0]).toMatchObject({ plan: "pro", c: false });
    expect((await q("select plan from accounts where user_id=$1", [U]))[0].plan).toBe("pro");
    expect((await q("select count(*)::int n from payments"))[0].n).toBe(1);
  });

  it("WRONG (design): SQL has NO notion of time or grace. accounts.plan (what plan_of() reads) stays 'pro' for a past_due subscription a year overdue until the app calls end_subscription", async () => {
    await reset();
    await call("charge_period", U, "start:a", "start", null, sub({ plan: "pro", amount: 8 }), pay({ plan: "pro", amount: 8 }));
    await db.query("update subscriptions set status='past_due', period_end = now() - interval '365 days', last_failed_at = now() - interval '300 days' where user_id=$1", [U]);
    expect((await q("select plan from accounts where user_id=$1", [U]))[0].plan).toBe("pro");
  });

  it("BLOCKED: the browser roles cannot call the money functions", async () => {
    const r = await q("select has_function_privilege('authenticated','public.charge_period(uuid,text,text,jsonb,jsonb,jsonb)','execute') a, has_function_privilege('anon','public.apply_plan(uuid,text)','execute') b, has_function_privilege('authenticated','public.end_subscription(uuid,jsonb)','execute') c, has_function_privilege('service_role','public.charge_period(uuid,text,text,jsonb,jsonb,jsonb)','execute') s");
    expect(r[0]).toEqual({ a: false, b: false, c: false, s: true });
  });
});
