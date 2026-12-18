// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Migration 0058 (plan loopholes), run for real on an in-memory Postgres: what a signed-in person can still do by
 * calling the database directly, on each plan. `as(uid, role)` plays the browser's login; "service_role" is the server.
 */
let db: PGlite;
const U = { free: "00000000-0000-0000-0000-0000000000f1", starter: "00000000-0000-0000-0000-0000000000a1", pro: "00000000-0000-0000-0000-0000000000b1" };
const P: Record<string, string> = {};
const L: Record<string, string> = {};
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

const as = async (uid: string | null, role = "authenticated") => { await db.query("select set_config('t.uid', $1, false), set_config('t.role', $2, false)", [uid ?? "", role]); };
const fails = async (sql: string, params: unknown[] = []) => { try { await db.query(sql, params); return ""; } catch (e) { return String((e as Error).message); } };
const setFlag = async (on: boolean) => { await as(null, "service_role"); await db.query("update app_flags set on_ = $1 where key = 'plan_limits'", [on]); };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('t.role', true), ''), 'authenticated') $$;
    create table accounts(user_id uuid primary key, plan text not null default 'free');
    create table subscriptions(user_id uuid primary key, plan text); create table payments(id serial primary key, user_id uuid); create table payment_methods(id serial primary key, user_id uuid);
    create table app_flags(key text primary key, on_ boolean not null default false);
    create table invoice_usage(owner uuid, month date, n int);
    insert into app_flags values ('plan_limits', false);
    create function plans_on() returns boolean language sql stable as $$ select coalesce((select on_ from app_flags where key = 'plan_limits'), false) $$;
    create function plan_of(uid uuid) returns text language sql stable as $$ select coalesce((select plan from accounts where user_id = uid), 'free') $$;
    create table applied(user_id uuid, plan text);
    create function apply_plan(p_user uuid, p_plan text) returns void language sql as $$ insert into applied values (p_user, p_plan) $$;
    create function safe_tz(p_tz text) returns text language sql stable as $$ select coalesce(nullif(p_tz, ''), 'UTC') $$;
    create table links(id uuid primary key default gen_random_uuid(), owner uuid, slug text);
    create table pages(id uuid primary key default gen_random_uuid(), owner uuid, theme jsonb not null default '{}', billing jsonb not null default '{}', smart_rules jsonb not null default '[]');
    create table blocks(id uuid primary key default gen_random_uuid(), page_id uuid references pages(id), kind text not null, data jsonb not null default '{}', link_id uuid references links(id), position int default 0);
    create table invoices(id uuid primary key default gen_random_uuid(), owner uuid, created_at timestamptz not null default now());
    create table clicks(id bigint generated always as identity primary key, link_id uuid not null references links(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    create table page_views(id bigint generated always as identity primary key, page_id uuid not null references pages(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    grant all on accounts, subscriptions, payments, payment_methods, app_flags, invoice_usage to authenticated, anon;
  `);
  for (const f of ["0012_analytics.sql", "0013_analytics_tuning.sql", "0014_analytics_ranges.sql", "0015_analytics_hardening.sql", "0017_analytics_daily_tappers.sql"]) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  // twice: the migration is safe to run again
  for (let i = 0; i < 2; i++) { await db.exec(readFileSync("supabase/migrations/0058_plan_loopholes.sql", "utf8")); await db.exec(readFileSync("supabase/migrations/0059_tip_jar_free.sql", "utf8")); await db.exec(readFileSync("supabase/migrations/0060_whatsapp_free.sql", "utf8")); }
  for (const [k, uid] of Object.entries(U)) {
    await db.query("insert into accounts(user_id, plan) values ($1, $2)", [uid, k]);
    P[k] = ((await db.query("insert into pages(owner, theme) values ($1, '{\"font\":\"inter\",\"bgMode\":\"solid\"}') returning id", [uid])).rows[0] as { id: string }).id;
    L[k] = ((await db.query("insert into links(owner, slug) values ($1, $2) returning id", [uid, k])).rows[0] as { id: string }).id;
  }
});
afterAll(async () => { await db.close(); });

const addCard = (who: keyof typeof U, kind: string, data: object = {}) => fails("insert into blocks(page_id, kind, data) values ($1, $2, $3::jsonb)", [P[who], kind, JSON.stringify(data)]);

describe("with the plan switch off nothing new is limited", () => {
  it("lets Free add a Tip jar, a photo background and any number of fonts", async () => {
    await setFlag(false); await as(U.free);
    expect(await addCard("free", "tip")).toBe("");
    expect(await fails("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.free])).toBe("");
    expect(await addCard("free", "note", { font: "playfair" })).toBe("");
    await as(null, "service_role");
    await db.query("delete from blocks where page_id = $1", [P.free]);
    await db.query("update pages set theme = '{\"font\":\"inter\",\"bgMode\":\"solid\"}' where id = $1", [P.free]);
  });
});

describe("with the plan switch on", () => {
  beforeAll(async () => { await db.query("delete from applied"); await setFlag(true); });

  it("re-applies every account's plan the moment the switch changes", async () => {
    const n = (await db.query("select count(*)::int c from applied")).rows[0] as { c: number };
    expect(n.c).toBe(3);
  });

  it("page cards: Countdown needs Starter, Form needs Pro, Tip jar and WhatsApp are free", async () => {
    await as(U.free);
    expect(await addCard("free", "countdown")).toMatch(/plan_feature:card:countdown/);
    expect(await addCard("free", "whatsapp")).toBe("");
    expect(await addCard("free", "tip")).toBe("");
    expect(await addCard("free", "form")).toMatch(/plan_feature:card:form/);
    expect(await addCard("free", "note")).toBe("");
    await as(U.starter);
    expect(await addCard("starter", "countdown")).toBe("");
    expect(await addCard("starter", "whatsapp")).toBe("");
    expect(await addCard("starter", "tip")).toBe("");
    expect(await addCard("starter", "form")).toMatch(/plan_feature:card:form/);
    await as(U.pro);
    expect(await addCard("pro", "tip")).toBe("");
    expect(await addCard("pro", "form")).toBe("");
  });

  it("changing a card's kind is the same as adding one", async () => {
    await as(U.free);
    expect(await fails("update blocks set kind = 'form' where page_id = $1 and kind = 'note'", [P.free])).toMatch(/plan_feature:card:form/);
  });

  it("a card already on the page can be edited after a downgrade, and Duplicate (an insert) is refused", async () => {
    await as(null, "service_role");
    await db.query("insert into blocks(page_id, kind) values ($1, 'countdown')", [P.free]); // as if made on Starter
    await as(U.free);
    expect(await fails("update blocks set data = '{\"title\":\"x\"}' where page_id = $1 and kind = 'countdown'", [P.free])).toBe("");
    expect(await addCard("free", "countdown", { title: "x" })).toMatch(/plan_feature:card:countdown/);
  });

  it("fonts: Free one font on the whole page, Starter three, Pro any", async () => {
    await as(U.free);
    expect(await addCard("free", "note", { font: "playfair" })).toMatch(/plan_feature:fonts/); // page uses inter: that would be 2
    expect(await addCard("free", "note", { font: "inter" })).toBe("");                          // the same font as the page
    expect(await fails("update pages set theme = theme || '{\"font\":\"poppins\"}' where id = $1", [P.free])).toMatch(/plan_feature:fonts/); // a card still uses inter: that would be 2
    await as(U.starter);
    expect(await addCard("starter", "note", { font: "playfair" })).toBe("");   // inter + playfair = 2
    expect(await addCard("starter", "note", { font: "fraunces" })).toBe("");   // 3
    expect(await addCard("starter", "note", { font: "dm-sans" })).toMatch(/plan_feature:fonts/); // 4
    expect(await fails("update pages set theme = theme || '{\"font\":\"poppins\"}' where id = $1", [P.starter])).toBe(""); // swaps inter for poppins: still 3 different
    await as(U.pro);
    for (const f of ["playfair", "fraunces", "dm-sans", "poppins"]) expect(await addCard("pro", "note", { font: f })).toBe("");
  });

  it("a page that is already over the number can still change what it has (never more different fonts)", async () => {
    await as(null, "service_role");
    await db.query("insert into blocks(page_id, kind, data) values ($1, 'note', '{\"font\":\"fraunces\"}'), ($1, 'note', '{\"font\":\"poppins\"}')", [P.free]); // 3 different on Free
    await as(U.free);
    expect(await fails("update blocks set data = '{\"font\":\"inter\"}' where page_id = $1 and data->>'font' = 'poppins'", [P.free])).toBe("");
    expect(await addCard("free", "note", { font: "dm-sans" })).toMatch(/plan_feature:fonts/);
  });

  it("photo page background: Starter and up; a page that already has one keeps it", async () => {
    await as(U.free);
    expect(await fails("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.free])).toMatch(/plan_feature:background_photo/);
    await as(U.starter);
    expect(await fails("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.starter])).toBe("");
    await as(null, "service_role");
    await db.query("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.free]); // had it from a paid plan
    await as(U.free);
    expect(await fails("update pages set theme = theme || '{\"radius\":10}' where id = $1", [P.free])).toBe("");
  });

  it("saved invoice templates: Free 0, Starter 1, Pro any; the count can only go up on a plan with room", async () => {
    const t = (n: number) => JSON.stringify({ templates: Array.from({ length: n }, (_, i) => ({ id: "t" + i })) });
    await as(U.free);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.free, t(1)])).toMatch(/plan_limit:templates:0/);
    await as(U.starter);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.starter, t(1)])).toBe("");
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.starter, t(2)])).toMatch(/plan_limit:templates:1/);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.starter, t(0)])).toBe("");
    await as(U.pro);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.pro, t(30)])).toBe("");
  });

  it("Smart rules: counted by rules that are working, so switching one on or un-pausing it does not slip past", async () => {
    const rule = (enabled: unknown, paused?: unknown) => ({ id: "r", enabled, when: [], then: [], ...(paused === undefined ? {} : { paused_by_plan: paused }) });
    const save = (who: keyof typeof U, rules: unknown[]) => fails("update pages set smart_rules = $2::jsonb where id = $1", [P[who], JSON.stringify(rules)]);
    await as(null, "service_role");
    await db.query("update pages set smart_rules = $2::jsonb where id = $1", [P.free, JSON.stringify([rule(true, true), rule(false)])]); // two rules from before, paused
    await as(U.free);
    expect(await save("free", [rule(true, true), rule(false)])).toBe("");                   // saving what is there
    expect(await save("free", [rule(true), rule(false)])).toMatch(/plan_limit:smart_rules:0/); // taking the paused mark off
    expect(await save("free", [rule(true, false), rule(false)])).toMatch(/plan_limit:smart_rules:0/);
    expect(await save("free", [rule(true, true), rule(true, true)])).toBe("");              // paused ones may stay on
    expect(await save("free", [rule(true, true), rule(false), rule(false)])).toMatch(/plan_limit:smart_rules:0/); // a new one
    expect(await save("free", [rule(false), rule(false)])).toBe("");
    expect(await save("free", [rule("false")])).toMatch(/smart_rules/);                    // the page would read the word "false" as on
    expect(await save("free", [rule(1)])).toMatch(/smart_rules/);
    await as(U.starter);
    expect(await save("starter", [rule(true)])).toMatch(/plan_limit:smart_rules:0/);
    await as(U.pro);
    expect(await save("pro", [rule(true), rule(true), rule(true), rule(true)])).toBe("");
  });

  it("a person cannot move an invoice into last month by editing its created date", async () => {
    await as(null, "service_role");
    const id = ((await db.query("insert into invoices(owner) values ($1) returning id", [U.starter])).rows[0] as { id: string }).id;
    await as(U.starter);
    await db.query("update invoices set created_at = created_at - interval '40 days' where id = $1", [id]);
    const row = (await db.query("select created_at > now() - interval '1 day' as fresh from invoices where id = $1", [id])).rows[0] as { fresh: boolean };
    expect(row.fresh).toBe(true);
  });

  it("billing tables and the switch cannot be written from the browser", async () => {
    await db.exec("set role authenticated");
    try {
      expect(await fails("update accounts set plan = 'pro'")).toMatch(/permission denied/);
      expect(await fails("insert into subscriptions(user_id, plan) values (gen_random_uuid(), 'pro')")).toMatch(/permission denied/);
      expect(await fails("update app_flags set on_ = false")).toMatch(/permission denied/);
      expect(await fails("select * from app_flags")).toMatch(/permission denied/);
      expect(await fails("select * from invoice_usage")).toMatch(/permission denied/);
      expect(await fails("select page_stats_range_raw($1, null, null)", [P.free])).toMatch(/permission denied/);
    } finally { await db.exec("reset role"); }
  });
});

describe("Insights history and filters are checked in the database", () => {
  const range = (who: keyof typeof U, from: string | null, filters: object = {}) =>
    db.query("select page_stats_range($1, $2::date, $3::date, 'UTC', $4::jsonb) r", [P[who], from, day(0), JSON.stringify(filters)]);
  const rangeErr = (who: keyof typeof U, from: string | null, filters: object = {}) => fails("select page_stats_range($1, $2::date, $3::date, 'UTC', $4::jsonb) r", [P[who], from, day(0), JSON.stringify(filters)]);
  beforeAll(async () => { await setFlag(true); });

  it("Free: 7 days, no all-time, no filters, no 30 or 90 day shortcut", async () => {
    await as(U.free);
    expect(await rangeErr("free", day(6))).toBe("");
    expect(await rangeErr("free", day(29))).toMatch(/plan_limit:history:7/);
    expect(await rangeErr("free", null)).toMatch(/plan_limit:history:7/);
    expect(await rangeErr("free", day(6), { country: "GH" })).toMatch(/plan_feature:filters/);
    expect(await fails("select page_stats($1, 90, 'UTC')", [P.free])).toMatch(/plan_limit:history:7/);
    expect(await fails("select page_stats($1, 7, 'UTC')", [P.free])).toBe("");
    expect(await fails("select link_stats($1, 30, 'UTC')", [L.free])).toMatch(/plan_limit:history:7/);
    expect(await fails("select link_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [L.free, day(60), day(0)])).toMatch(/plan_limit:history:7/);
  });

  it("Starter: 90 days and filters, not more", async () => {
    await as(U.starter);
    expect(await rangeErr("starter", day(89), { country: "GH", device: "mobile" })).toBe("");
    expect(await rangeErr("starter", day(200))).toMatch(/plan_limit:history:90/);
    expect(await rangeErr("starter", null)).toMatch(/plan_limit:history:90/);
    expect(await fails("select page_stats($1, 90, 'UTC')", [P.starter])).toBe("");
  });

  it("Pro: all time", async () => {
    await as(U.pro);
    expect(await rangeErr("pro", null)).toBe("");
    expect(await rangeErr("pro", day(2000))).toBe("");
  });

  it("someone else's page or link gives nothing, and the server key is not limited", async () => {
    await as(U.pro);
    expect((await range("free", day(6))).rows[0]).toEqual({ r: null });
    await as(U.free);
    expect((await db.query("select link_stats($1, 7, 'UTC') r", [L.pro])).rows[0]).toEqual({ r: null });
    await as(null, "service_role");
    expect(await rangeErr("free", null)).toBe("");
  });

  it("with the switch off the older numbers apply (Free 7, Starter 30, Pro all) and filters are open", async () => {
    await setFlag(false); await as(U.free);
    expect(await rangeErr("free", day(6), { country: "GH" })).toBe("");
    expect(await rangeErr("free", day(20))).toMatch(/plan_limit:history:7/);
    await as(U.starter);
    expect(await rangeErr("starter", day(29))).toBe("");
    expect(await rangeErr("starter", day(60))).toMatch(/plan_limit:history:30/);
  });
});
