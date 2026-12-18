// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  addPeriod, autoPayer, canPayNow, chargeFor, chargeOrder, expiryState, graceEndsOn, graceOver, planStep, renewalTerms, renewalWindow, retryDue,
  subView, switchQuote, DAY, type Method, type SubRow,
} from "./billing";
import { formerPlan as formerPlanDummy } from "./plan-gate";

/* QA round 3, flow "things going wrong and leaving". Pure rules first, then the real SQL (migrations 0045, 0056-0060) on an in-memory Postgres. */

const card = (o: Partial<Method> = {}): Method => ({ id: "c1", kind: "card", brand: "visa", last4: "4242", masked: "Visa ending 4242", exp_month: 8, exp_year: 2030, nickname: null, is_default: true, is_backup: false, ...o });
const sub = (o: Partial<SubRow> = {}): SubRow => ({ plan: "pro", period: "monthly", currency: "USD", amount: 8, status: "active", period_end: "2026-12-20T00:00:00.000Z", cancel_at_period_end: false, method_id: "c1", last_failed_at: null, retry_count: 0, ...o });
const NOW = new Date("2026-12-18T12:00:00Z");

describe("S1 expired / expiring cards", () => {
  it("expiry month is valid through its last day; 'soon' covers about a month before", () => {
    expect(expiryState(card({ exp_month: 12, exp_year: 2026 }), NOW)).toBe("soon");      // this month
    expect(expiryState(card({ exp_month: 1, exp_year: 2027 }), NOW)).toBe("soon");       // next month
    expect(expiryState(card({ exp_month: 2, exp_year: 2027 }), NOW)).toBe("ok");         // two months out
    expect(expiryState(card({ exp_month: 11, exp_year: 2026 }), NOW)).toBe("expired");   // last month
    expect(expiryState(card({ exp_month: 12, exp_year: 2026 }), new Date("2026-12-31T23:59:59Z"))).toBe("soon");
    expect(expiryState(card({ exp_month: 12, exp_year: 2026 }), new Date("2027-01-01T00:00:00Z"))).toBe("expired");
  });
  it("an expired default card falls to a valid backup, and to nothing when there is no backup", () => {
    const dead = card({ id: "d", exp_month: 8, exp_year: 2026 }), good = card({ id: "g", is_default: false, is_backup: true, last4: "5555", brand: "mastercard" });
    expect(chargeOrder([dead, good], NOW).map((m) => m.id)).toEqual(["g"]);
    const s = sub({ period_end: "2026-12-18T00:00:00.000Z" });
    expect(planStep(s, [dead, good], NOW)).toMatchObject({ t: "charge", retry: false, payer: { id: "g" } });
    expect(planStep(s, [dead], NOW)).toEqual({ t: "fail", retry: false });
  });
  it("renewal with a card that is declined (0002) is NOT visible to the pure rules: planStep picks it, attemptCharge declines it", () => {
    const bad = card({ id: "z", last4: "0002" });
    expect(planStep(sub({ period_end: "2026-12-18T00:00:00.000Z" }), [bad], NOW)).toMatchObject({ t: "charge", payer: { id: "z" } });
  });
  it("timeline after the first failed payment: wait, retry day 1, 3, 6, then end after 7 days", () => {
    const t0 = new Date("2026-12-10T00:00:00Z");
    const at = (days: number, retry: number) => planStep(sub({ status: "past_due", past_due_reason: "failed", last_failed_at: t0.toISOString(), retry_count: retry, period_end: t0.toISOString() }), [card()], new Date(t0.getTime() + days * DAY + 1000));
    expect(at(0.5, 0)).toEqual({ t: "wait" });
    expect(at(1, 0)).toMatchObject({ t: "charge", retry: true });
    expect(at(2, 1)).toEqual({ t: "wait" });
    expect(at(3, 1)).toMatchObject({ t: "charge", retry: true });
    expect(at(5, 2)).toEqual({ t: "wait" });
    expect(at(6, 2)).toMatchObject({ t: "charge", retry: true });
    expect(at(6.9, 3)).toEqual({ t: "wait" });
    expect(at(7, 3)).toEqual({ t: "end" });
    expect(graceOver(t0.toISOString(), new Date(t0.getTime() + 7 * DAY))).toBe(false); // exactly 7 days is still inside
    expect(graceEndsOn(t0.toISOString()).toISOString()).toBe("2026-12-17T00:00:00.000Z");
  });
  it("a retry that succeeds on day 6 keeps the billing day", () => {
    const old = new Date("2026-12-10T00:00:00Z");
    const w = renewalWindow(old, "monthly", new Date(old.getTime() + 6 * DAY));
    expect(w.start.toISOString()).toBe(old.toISOString());
    expect(w.end.toISOString()).toBe("2027-01-10T00:00:00.000Z");
  });
  it("subView: past_due card = failed; Pay now allowed", () => {
    const s = sub({ status: "past_due", past_due_reason: "failed", last_failed_at: NOW.toISOString() });
    expect(subView(s, [card()], NOW)).toBe("failed");
    expect(canPayNow(s, [card()], NOW)).toBe(true);
  });
});

describe("S2 cancel, resume, let it end", () => {
  it("cancelled: nothing until the end, then end", () => {
    const s = sub({ cancel_at_period_end: true });
    expect(planStep(s, [card()], NOW)).toEqual({ t: "none" });
    expect(planStep(s, [card()], new Date("2026-12-20T00:00:01Z"))).toEqual({ t: "end" });
    expect(subView(s, [card()], NOW)).toBe("ending");
    expect(canPayNow(s, [card()], NOW)).toBe(false);
  });
  it("FIXED: a plan cancelled while the payment is failing is not retried", () => {
    const t0 = new Date("2026-12-10T00:00:00Z");
    const s = sub({ status: "past_due", past_due_reason: "failed", cancel_at_period_end: true, last_failed_at: t0.toISOString(), retry_count: 0, period_end: t0.toISOString() });
    const step = planStep(s, [card()], new Date(t0.getTime() + DAY + 1000));
    // FIXED: the person asked for "cancel", so it ends; it is never charged again
    expect(step.t).toBe("end");
  });
  it("resume after the end date with a card: renewal window starts at the old end (inside grace) else now", () => {
    const old = new Date("2026-12-10T00:00:00Z");
    expect(renewalWindow(old, "monthly", new Date("2026-12-12T00:00:00Z")).start).toEqual(old);
    expect(renewalWindow(old, "monthly", new Date("2026-12-20T00:00:00Z")).start).toEqual(new Date("2026-12-20T00:00:00Z"));
  });
});

describe("S3 switching: numbers", () => {
  const monthStart = new Date("2026-12-01T00:00:00Z"), end = "2027-01-01T00:00:00.000Z";
  it("Pro -> Starter is a downgrade: nothing charged, on the end date", () => {
    expect(switchQuote(sub({ plan: "pro", period_end: end }), "starter", monthStart)).toEqual({ kind: "downgrade", on: end });
  });
  it("Starter -> Pro half way through a month charges the difference for the days left", () => {
    const now = new Date("2026-12-16T12:00:00Z"); // 15.5 of 31 days left = 0.5
    const q = switchQuote(sub({ plan: "starter", amount: 4, period_end: end }), "pro", now);
    expect(q).toMatchObject({ kind: "upgrade", full: 8, credit: 2, charge: 2 });
  });
  it("yearly Starter -> Pro a quarter of the year left", () => {
    const e = new Date("2027-07-01T00:00:00Z"); const start = new Date("2026-07-01T00:00:00Z");
    const now = new Date(e.getTime() - (e.getTime() - start.getTime()) / 4);
    const q = switchQuote(sub({ plan: "starter", period: "yearly", amount: 36, period_end: e.toISOString() }), "pro", now);
    expect(q).toMatchObject({ kind: "upgrade", full: 72, credit: 9, charge: 9 });
  });
  it("whole-dollar rounding: tiny shares round to a free or over-charged upgrade (documented)", () => {
    const e = "2027-01-01T00:00:00.000Z";
    const near = (share: number) => new Date(new Date(e).getTime() - share * 31 * DAY);
    const q = (share: number) => switchQuote(sub({ plan: "starter", amount: 4, period_end: e }), "pro", near(share));
    // FIXED: rounded once, (8 - 4) x share, so the charge only ever goes down as the days pass
    expect(q(0.04)).toMatchObject({ charge: 0 });     // true difference 0.16
    expect(q(0.12)).toMatchObject({ charge: 0 });     // true difference 0.48
    expect(q(0.13)).toMatchObject({ charge: 1 });     // true difference 0.52
  });
  it("monthly -> yearly waits for the next payment: next charge is 12 x the yearly rate, new end is a year on", () => {
    const s = sub({ pending_period: "yearly", period_end: "2027-01-01T00:00:00.000Z" });
    expect(renewalTerms(s)).toEqual({ plan: "pro", period: "yearly", amount: 72 });
    expect(renewalWindow(new Date(s.period_end), "yearly", new Date("2027-01-01T00:10:00Z")).end.toISOString()).toBe("2028-01-01T00:00:00.000Z");
  });
  it("yearly -> monthly: next charge US$8 for Pro, US$4 for Starter", () => {
    expect(renewalTerms(sub({ period: "yearly", amount: 72, pending_period: "monthly" }))).toEqual({ plan: "pro", period: "monthly", amount: 8 });
    expect(renewalTerms(sub({ plan: "starter", period: "yearly", amount: 36, pending_period: "monthly" })).amount).toBe(4);
  });
  it("Pro monthly -> Starter pending: next bill is Starter monthly US$4; Pro yearly -> Starter keeps yearly US$36", () => {
    expect(renewalTerms(sub({ pending_plan: "starter" }))).toEqual({ plan: "starter", period: "monthly", amount: 4 });
    expect(renewalTerms(sub({ period: "yearly", amount: 72, pending_plan: "starter" }))).toEqual({ plan: "starter", period: "yearly", amount: 36 });
  });
  it("Pro -> Starter AND yearly -> monthly together", () => {
    expect(renewalTerms(sub({ period: "yearly", amount: 72, pending_plan: "starter", pending_period: "monthly" }))).toEqual({ plan: "starter", period: "monthly", amount: 4 });
  });
  it("Pay-now dialog shows sub.amount but the charge is renewalTerms().amount (BUG when a downgrade/period switch is pending and the payment failed)", () => {
    const s = sub({ status: "past_due", past_due_reason: "failed", pending_plan: "starter", last_failed_at: NOW.toISOString() });
    expect(Number(s.amount)).toBe(8);
    expect(renewalTerms(s).amount).toBe(4); // BillingScreen.tsx "another" dialog prints sub.amount (US$8); renewWith charges US$4
  });
  it("addPeriod end of month", () => { expect(addPeriod(new Date("2027-01-31T00:00:00Z"), "monthly").toISOString()).toBe("2027-02-28T00:00:00.000Z"); });
  it("chargeFor", () => { expect([chargeFor("starter", "USD", "monthly"), chargeFor("starter", "USD", "yearly"), chargeFor("pro", "USD", "monthly"), chargeFor("pro", "USD", "yearly")]).toEqual([4, 36, 8, 72]); });
  it("autoPayer unaffected", () => { expect(autoPayer([card()], false, NOW).payer?.id).toBe("c1"); });
  it("retryDue", () => { expect(retryDue(null, 0, NOW)).toBe(false); });
});

describe("former paid person (formerPlan)", () => {
  const r = (plan: string, status: string, at: string, end?: string) => ({ plan, status, created_at: at, period_end: end ?? null });
  it("ended by cancel: last paid receipt tells plan and date, not ran out", () => {
    expect(formerPlanDummy([r("starter", "paid", "2026-11-05T00:00:00Z", "2026-12-05T00:00:00Z")])).toEqual({ plan: "starter", endedOn: "5 December", ranOut: false });
  });
  it("payment failed after the last paid receipt = ran out", () => {
    expect(formerPlanDummy([r("pro", "paid", "2026-11-05T00:00:00Z", "2026-12-05T00:00:00Z"), r("pro", "failed", "2026-12-05T01:00:00Z")])).toMatchObject({ plan: "pro", ranOut: true });
  });
  it("a paid receipt after the failure clears 'ran out'", () => {
    expect(formerPlanDummy([r("pro", "failed", "2026-12-05T01:00:00Z"), r("pro", "paid", "2026-12-07T00:00:00Z", "2027-01-05T00:00:00Z")])?.ranOut).toBe(false);
  });
  it("never paid = undefined", () => { expect(formerPlanDummy([r("pro", "failed", "2026-12-05T01:00:00Z")])).toBeUndefined(); expect(formerPlanDummy([])).toBeUndefined(); });
  it("'ran out on' shows the end of the PAID period, not the end of the 7 grace days the person really kept (cosmetic)", () => {
    expect(formerPlanDummy([r("pro", "paid", "2026-11-05T00:00:00Z", "2026-12-05T00:00:00Z"), r("pro", "failed", "2026-12-05T01:00:00Z")])?.endedOn).toBe("5 December");
  });
});

/* ───────────── the real SQL ───────────── */
let db: PGlite;
const U = "00000000-0000-0000-0000-0000000000c1";
const as = async (role: string) => { await db.query("select set_config('t.uid', $1, false), set_config('t.role', $2, false)", [role === "service_role" ? "" : U, role]); };
const fails = async (sql: string, params: unknown[] = []) => { try { await db.query(sql, params); return ""; } catch (e) { return String((e as Error).message); } };
const one = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows[0] as T;
const rows = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows as T[];
let PAGE = "";
const J = (o: unknown) => JSON.stringify(o);
const end = (d: number) => new Date(Date.now() + d * DAY).toISOString();

async function charge(kind: string, key: string, expect: object | null, sb: object, pay: object | null) {
  await as("service_role");
  return db.query("select charge_period($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb) r", [U, key, kind, expect ? J(expect) : null, J({ pending_plan: null, pending_period: null, method_id: "", ...sb }), pay ? J(pay) : null]);
}
const pay = (plan: string, amount: number, period_end: string) => ({ plan, period: "monthly", currency: "USD", amount, method_label: "Visa ending 4242", method_kind: "card", method_last4: "4242", period_start: end(-30), period_end });
const plan = async () => (await one<{ plan: string }>("select plan from accounts where user_id = $1", [U])).plan;
const rules = async () => (await one<{ smart_rules: { id: string; enabled: boolean; paused_by_plan?: boolean }[] }>("select smart_rules from pages where id = $1", [PAGE])).smart_rules;
const count = async (t: string, col = "owner") => (await one<{ c: number }>(`select count(*)::int c from ${t} where ${col} = $1`, [U])).c;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('t.role', true), ''), 'authenticated') $$;
    create table accounts(user_id uuid primary key, plan text not null default 'free');
    create table payment_methods(id uuid primary key default gen_random_uuid(), user_id uuid);
    create table subscriptions(user_id uuid primary key, plan text, period text, currency text, amount numeric, status text, period_end timestamptz, cancel_at_period_end boolean default false, method_id uuid, last_failed_at timestamptz, updated_at timestamptz default now());
    create table payments(id uuid primary key default gen_random_uuid(), user_id uuid, plan text, period text, currency text, amount numeric, status text, method_label text, created_at timestamptz default now());
    create table payments_dummy(x int);
    create table app_flags(key text primary key, on_ boolean not null default false);
    insert into app_flags values ('plan_limits', false);
    create function plan_of(uid uuid) returns text language sql stable as $$ select coalesce((select plan from accounts where user_id = uid), 'free') $$;
    create function safe_tz(p_tz text) returns text language sql stable as $$ select coalesce(nullif(p_tz, ''), 'UTC') $$;
    create table links(id uuid primary key default gen_random_uuid(), owner uuid, slug text);
    create table pages(id uuid primary key default gen_random_uuid(), owner uuid, theme jsonb not null default '{}', billing jsonb not null default '{}', smart_rules jsonb not null default '[]');
    create table blocks(id uuid primary key default gen_random_uuid(), page_id uuid references pages(id), kind text not null, data jsonb not null default '{}', link_id uuid references links(id), position int default 0);
    create table invoices(id uuid primary key default gen_random_uuid(), owner uuid, status text default 'draft', note text default '', created_at timestamptz not null default now());
    create table invoice_clients(id uuid primary key default gen_random_uuid(), owner uuid, name text);
    create table forms(id uuid primary key default gen_random_uuid(), owner uuid, title text, status text default 'open');
    create table form_responses(id uuid primary key default gen_random_uuid(), form_id uuid references forms(id), created_at timestamptz default now());
    create table clicks(id bigint generated always as identity primary key, link_id uuid not null references links(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    create table page_views(id bigint generated always as identity primary key, page_id uuid not null references pages(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    grant all on all tables in schema public to authenticated, anon; grant all on all tables in schema auth to authenticated, anon;
  `);
  // the analytics functions 0058 renames need the analytics migrations first (same as plan-loopholes.sql.test.ts)
  for (const f of ["0012_analytics.sql", "0013_analytics_tuning.sql", "0014_analytics_ranges.sql", "0015_analytics_hardening.sql", "0017_analytics_daily_tappers.sql"]) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  for (const f of ["0045_billing_safety.sql", "0056_plan_limits.sql", "0057_plan_limits_fixes.sql", "0058_plan_loopholes.sql", "0059_tip_jar_free.sql", "0060_whatsapp_free.sql"]) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.query("insert into auth.users values ($1)", [U]);
  await db.query("insert into accounts(user_id, plan) values ($1, 'free')", [U]);
  PAGE = (await one<{ id: string }>("insert into pages(owner, theme) values ($1, $2::jsonb) returning id", [U, J({ font: "inter", bgMode: "solid" })])).id;
  await as("service_role");
  await db.query("update app_flags set on_ = true where key = 'plan_limits'");
});
afterAll(async () => { await db.close(); });

describe("S4/S5 real SQL: start Pro, fill it, drop to Starter, end, come back", () => {
  const e1 = end(20);
  it("start Pro (charge_period) sets the plan", async () => {
    await charge("start", "start:1", null, { plan: "pro", period: "monthly", currency: "USD", amount: 8, period_end: e1 }, pay("pro", 8, e1));
    expect(await plan()).toBe("pro");
  });

  it("fill the account as a Pro person", async () => {
    await as("service_role");
    for (let i = 0; i < 12; i++) await db.query("insert into invoices(owner) values ($1)", [U]);
    for (let i = 0; i < 6; i++) { const f = await one<{ id: string }>("insert into forms(owner, title) values ($1, $2) returning id", [U, `f${i}`]); await db.query("insert into form_responses(form_id) values ($1), ($1)", [f.id]); }
    for (let i = 0; i < 15; i++) await db.query("insert into invoice_clients(owner, name) values ($1, $2)", [U, `c${i}`]);
    await db.query("update pages set theme = $2::jsonb, billing = $3::jsonb, smart_rules = $4::jsonb where id = $1", [PAGE, J({ font: "inter", bgMode: "image", bgImage: "x.jpg" }),
      J({ templates: [1, 2, 3, 4, 5].map((n) => ({ id: `t${n}`, name: `T${n}` })) }),
      J([{ id: "a", enabled: true }, { id: "b", enabled: true }, { id: "c", enabled: false }, { id: "d", enabled: true }])]);
    for (const [k, d] of [["tip", {}], ["form", {}], ["countdown", {}], ["note", { font: "playfair" }], ["note", { font: "lora" }]] as const) await db.query("insert into blocks(page_id, kind, data) values ($1,$2,$3::jsonb)", [PAGE, k, J(d)]);
    expect((await rules()).some((r) => r.paused_by_plan)).toBe(false);
  });

  const snapshot = async () => ({
    invoices: await count("invoices"), forms: await count("forms"), clients: await count("invoice_clients"),
    responses: (await one<{ c: number }>("select count(*)::int c from form_responses")).c,
    blocks: (await one<{ c: number }>("select count(*)::int c from blocks where page_id = $1", [PAGE])).c,
    theme: (await one<{ theme: { bgMode: string; bgImage: string; font: string } }>("select theme from pages where id = $1", [PAGE])).theme,
    templates: (await one<{ n: number }>("select jsonb_array_length(billing->'templates') n from pages where id = $1", [PAGE])).n,
    fonts: (await rows<{ f: string }>("select data->>'font' f from blocks where page_id = $1 and data ? 'font' order by 1", [PAGE])).map((x) => x.f),
  });
  const full = { invoices: 12, forms: 6, clients: 15, responses: 12, blocks: 5, templates: 5, fonts: ["lora", "playfair"] };

  it("Pro -> Starter at renewal (pending plan): nothing is deleted; every Smart rule that was ON is paused; the OFF one is untouched", async () => {
    const e2 = end(50);
    await charge("renew", "renew:2", { period_end: e1, status: "active", plan: "pro" }, { plan: "starter", period: "monthly", currency: "USD", amount: 4, period_end: e2 }, pay("starter", 4, e2));
    expect(await plan()).toBe("starter");
    const s = await snapshot();
    expect(s).toMatchObject({ ...full, theme: { bgMode: "image", bgImage: "x.jpg", font: "inter" } });
    const r = await rules();
    expect(r.map((x) => [x.id, !!x.paused_by_plan])).toEqual([["a", true], ["b", true], ["c", false], ["d", true]]);
    expect(r.find((x) => x.id === "c")!.enabled).toBe(false);
    expect(r.filter((x) => x.enabled).length).toBe(3); // still switched on in the data: only "paused_by_plan" stops them showing (smart.ts ruleMatches)
  });

  it("as a Starter person (browser role): can open/edit/delete old things, cannot ADD past the plan", async () => {
    await as("authenticated");
    expect(await fails("update invoices set note = 'edited' where owner = $1", [U])).toBe("");
    expect(await fails("update forms set status = 'closed' where owner = $1", [U])).toBe("");
    expect(await fails("insert into forms(owner, title) values ($1, 'new')", [U])).toMatch(/plan_limit:forms:4/);          // 6 forms, cap 4
    expect(await fails("insert into invoice_clients(owner, name) values ($1, 'new')", [U])).toMatch(/plan_limit:clients:10/); // 15 clients, cap 10
    expect(await fails("insert into invoices(owner) values ($1)", [U])).toMatch(/plan_limit:invoices:10/);                    // 12 made this month already
    expect(await fails("update pages set billing = jsonb_set(billing, '{templates}', (billing->'templates') || '[{\"id\":\"t6\"}]') where id = $1", [PAGE])).toMatch(/plan_limit:templates:1/);
    expect(await fails("update pages set billing = jsonb_set(billing, '{templates}', (billing->'templates') - 0) where id = $1", [PAGE])).toBe(""); // deleting one is fine
    expect(await fails("insert into blocks(page_id, kind) values ($1, 'tip')", [PAGE])).toBe(""); // Tip jar is free since 0059 (HANDOFF/PLAN-GATES text still says Pro)
    expect(await fails("insert into blocks(page_id, kind) values ($1, 'form')", [PAGE])).toMatch(/plan_feature:card:form/);
    expect(await fails("update blocks set data = '{\"x\":1}' where page_id = $1 and kind = 'tip'", [PAGE])).toBe("");            // the Tip jar already there stays editable
    expect(await fails("update pages set theme = theme || '{\"accent\":\"#f00\"}' where id = $1", [PAGE])).toBe("");              // keeps the photo background while editing colours
    expect((await snapshot()).theme.bgMode).toBe("image");
  });

  it("Starter -> ends (cancel then end_subscription): back to Free, nothing deleted", async () => {
    await as("service_role");
    await db.query("update subscriptions set cancel_at_period_end = true where user_id = $1", [U]);
    const s = await one<{ period_end: string; status: string }>("select period_end, status from subscriptions where user_id = $1", [U]);
    const r = await one<{ end_subscription: boolean }>("select end_subscription($1, $2::jsonb)", [U, J({ period_end: s.period_end, status: s.status })]);
    expect(r.end_subscription).toBe(true);
    expect(await plan()).toBe("free");
    expect((await rows("select 1 from subscriptions where user_id = $1", [U])).length).toBe(0);
    const snap = await snapshot();
    expect(snap).toMatchObject({ invoices: 12, forms: 6, clients: 15, responses: 12, blocks: 6, theme: { bgMode: "image" } });
    expect((await rules()).length).toBe(4);
  });

  it("as a Free former person: can still open and edit everything old, cannot add; invoice count does not reset", async () => {
    await as("authenticated");
    expect(await fails("update invoices set note = 'edited again' where owner = $1", [U])).toBe("");
    expect(await fails("update form_responses set form_id = form_id")).toBe("");
    expect(await fails("insert into invoices(owner) values ($1)", [U])).toMatch(/plan_limit:invoices:0/);
    expect(await fails("insert into forms(owner, title) values ($1, 'x')", [U])).toMatch(/plan_limit:forms:0/);
    expect(await fails("insert into invoice_clients(owner, name) values ($1, 'x')", [U])).toMatch(/plan_limit:clients:0/);
    expect(await fails("insert into blocks(page_id, kind) values ($1, 'countdown')", [PAGE])).toMatch(/plan_feature:card:countdown/);
    expect(await fails("delete from invoices where id = (select id from invoices where owner = $1 limit 1)", [U])).toBe(""); // the person may still delete their own
  });

  it("past RLS note: no policy in 0006/0018 mentions a plan, so open/export of old rows is not blocked by the database", () => {
    const sql = readFileSync("supabase/migrations/0006_invoicing.sql", "utf8") + readFileSync("supabase/migrations/0018_forms.sql", "utf8");
    for (const m of sql.matchAll(/create policy[\s\S]*?;/gi)) expect(m[0]).not.toMatch(/plan_of|plans_on|limit_of/);
  });

  it("S5 come back (new start): the plan returns and every paused Smart rule is switched on again (the OFF rule stays off)", async () => {
    const e3 = end(30);
    await charge("start", "start:3", null, { plan: "pro", period: "monthly", currency: "USD", amount: 8, period_end: e3 }, pay("pro", 8, e3));
    expect(await plan()).toBe("pro");
    const r = await rules();
    expect(r.some((x) => x.paused_by_plan !== undefined)).toBe(false);
    expect(r.map((x) => x.enabled)).toEqual([true, true, false, true]);
  });

  it("S5 come back as Starter instead: rules stay paused (Starter has 0 smart rules)", async () => {
    await as("service_role");
    await db.query("select end_subscription($1, $2::jsonb)", [U, J({ period_end: (await one<{ period_end: string }>("select period_end from subscriptions where user_id = $1", [U])).period_end, status: "active" })]);
    const e4 = end(30);
    await charge("start", "start:4", null, { plan: "starter", period: "monthly", currency: "USD", amount: 4, period_end: e4 }, pay("starter", 4, e4));
    expect((await rules()).filter((x) => x.paused_by_plan).length).toBe(3);
  });
});

describe("real SQL: failing payments and stale writes", () => {
  it("fail_period keeps the paid plan during the grace days; retries count up; a second 'fail' with the same key is refused", async () => {
    await as("service_role");
    await db.query("delete from subscriptions where user_id = $1", [U]);
    const e = end(-0.1);
    await charge("start", "start:5", null, { plan: "pro", period: "monthly", currency: "USD", amount: 8, period_end: e }, pay("pro", 8, e));
    const f = (key: string, st: string) => db.query("select fail_period($1,$2,$3::jsonb,'failed',$4::jsonb) r", [U, key, J({ period_end: e, status: st }), J({ plan: "pro", period: "monthly", currency: "USD", amount: 8, method_label: "Visa ending 0002", method_kind: "card", method_last4: "0002" })]);
    await f("fail:0", "active");
    let s = await one<{ status: string; retry_count: number; last_failed_at: string | null }>("select status, retry_count, last_failed_at from subscriptions where user_id = $1", [U]);
    expect(s).toMatchObject({ status: "past_due", retry_count: 0 });
    expect(s.last_failed_at).not.toBeNull();
    expect(await plan()).toBe("pro"); // still Pro in the grace days
    await f("fail:1", "past_due");
    s = await one("select status, retry_count, last_failed_at from subscriptions where user_id = $1", [U]);
    expect(s.retry_count).toBe(1);
    const dup = await one<{ r: { ok: boolean; reason?: string } }>("select fail_period($1,$2,$3::jsonb,'failed',$4::jsonb) r", [U, "fail:1", J({ period_end: e, status: "past_due" }), J({ plan: "pro", period: "monthly", currency: "USD", amount: 8, method_label: "x", method_kind: "card", method_last4: "0002" })]);
    expect(dup.r).toMatchObject({ ok: false, reason: "duplicate" });
    expect((await rows("select 1 from payments where user_id = $1 and status = 'failed'", [U])).length).toBe(2);
  });
  it("a retry that succeeds clears the failure, and (BUG surface) clears a cancel the person asked for", async () => {
    await as("service_role");
    const s0 = await one<{ period_end: string }>("select period_end from subscriptions where user_id = $1", [U]);
    await db.query("update subscriptions set cancel_at_period_end = true where user_id = $1", [U]); // person pressed Cancel while it was failing
    const e2 = end(30);
    await charge("renew", "renew:6", { period_end: s0.period_end, status: "past_due", plan: "pro" }, { plan: "pro", period: "monthly", currency: "USD", amount: 8, period_end: e2 }, pay("pro", 8, e2));
    const s = await one<{ status: string; cancel_at_period_end: boolean; retry_count: number }>("select status, cancel_at_period_end, retry_count from subscriptions where user_id = $1", [U]);
    expect(s).toMatchObject({ status: "active", retry_count: 0 });
    expect(s.cancel_at_period_end).toBe(false); // the cancel is gone and a payment was taken
  });
  it("end_subscription with a stale expectation does nothing (so a late cron cannot drop a plan that just renewed)", async () => {
    await as("service_role");
    const r = await one<{ end_subscription: boolean }>("select end_subscription($1, $2::jsonb)", [U, J({ period_end: "2020-01-01T00:00:00Z", status: "past_due" })]);
    expect(r.end_subscription).toBe(false);
    expect(await plan()).toBe("pro");
  });
  it("charge_period with a stale expectation raises billing_conflict and keeps no payment", async () => {
    const before = (await rows("select 1 from payments where user_id = $1", [U])).length;
    const msg = await fails("select charge_period($1,'renew:stale','renew',$2::jsonb,$3::jsonb,$4::jsonb)", [U, J({ period_end: "2020-01-01T00:00:00Z", status: "active", plan: "pro" }), J({ plan: "pro", period: "monthly", currency: "USD", amount: 8, period_end: end(30), method_id: "" }), J(pay("pro", 8, end(30)))]);
    expect(msg).toMatch(/billing_conflict/);
    expect((await rows("select 1 from payments where user_id = $1", [U])).length).toBe(before);
  });
});
