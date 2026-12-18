// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * NOTE (18 Dec): this file runs 0058 to 0060 ONLY and records what was still open after them. The font count, the extra day, the default font,
 * the race lock and the raw click rows are FIXED by 0063: see plan-fonts-history.0063.sql.test.ts for the new behaviour.
 * (QA-D copy) Migration 0058 (plan loopholes), run for real on an in-memory Postgres: what a signed-in person can still do by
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


const todayIn = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const addDays = (s: string, n: number) => new Date(new Date(s + "T12:00:00Z").getTime() + n * 86400000).toISOString().slice(0, 10);
const addCard = (who: keyof typeof U, kind: string, data: object = {}) => fails("insert into blocks(page_id, kind, data) values ($1, $2, $3::jsonb)", [P[who], kind, JSON.stringify(data)]);

describe("QA-D: Insights history in the database (plan switch ON)", () => {
  beforeAll(async () => { await setFlag(true); });
  const views = async (who: keyof typeof U, from: string, to: string, tz: string) => (await db.query("select (page_stats_range($1, $2::date, $3::date, $4, '{}'::jsonb)->>'views')::int n", [P[who], from, to, tz])).rows[0] as { n: number };

  it("[open after 0058, fixed by 0063] BYPASSED (LOW, 1 day): the database allows plan days + 1 (Free 8, Starter 91) because of `> hist + 1`; the app allows exactly 7 and 90", async () => {
    await as(U.free);
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.free, day(6), day(0)])).toBe("");
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.free, day(7), day(0)])).toBe("");          // 8 days: should be refused
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.free, day(8), day(0)])).toMatch(/history:7/);
    await as(U.starter);
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.starter, day(90), day(0)])).toBe("");        // 91 days
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.starter, day(91), day(0)])).toMatch(/history:90/);
  });

  it("[open after 0058, fixed by 0063] BYPASSED (LOW, +1 day): a person calling the function directly picks the time zone (p_tz); with UTC-12 'today' lags UTC for half of each day, so the 8-day window starts a day earlier in real time", async () => {
    const tz = "Etc/GMT+12";
    const from = addDays(todayIn(tz), -7); // 8 days back in that zone
    await as(null, "service_role");
    await db.query("insert into page_views(page_id, ts) values ($1, ($2::date::timestamp at time zone $3) + interval '1 hour')", [P.free, from, tz]);
    await as(U.free);
    const n = (await views("free", from, todayIn(tz), tz)).n;
    expect(n).toBe(1);
    // in the half of each day when UTC-12 is still on yesterday's date, that window starts up to 8 days + 1 hour of UTC time ago: Free gets 1 extra day at most
    expect(n).toBe(1);
  });

  it("BLOCKED: p_days other than 7, 30, 90 cannot be used to read more (the guard and the raw function both read anything else as 7)", async () => {
    await as(U.free);
    for (const d of [8, 365, 3650, 0, -1]) expect(await fails("select page_stats($1, $2, 'UTC')", [P.free, d]), String(d)).toBe("");
    const r = (await db.query("select page_stats($1, 3650, 'UTC')->>'range' r", [P.free])).rows[0] as { r: string };
    expect(Number(r.r)).toBe(7);
  });

  it("BLOCKED: every filter key the raw function understands is also seen by the guard (country, device, via, tag, referrer, direct, city, browser, os)", async () => {
    await as(U.free);
    for (const f of [{ country: "GH" }, { device: "mobile" }, { via: "qr" }, { tag: "ig" }, { referrer: "instagram.com" }, { direct: true }, { city: "Accra" }, { browser: "Chrome" }, { os: "iOS" }]) {
      expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', $4::jsonb)", [P.free, day(6), day(0), JSON.stringify(f)]), JSON.stringify(f)).toMatch(/plan_feature:filters/);
    }
  });

  it("[open after 0058, fixed by 0063] BYPASSED (known): a plain select on clicks / page_views is not limited by the plan (no policy here; real policy 'read own clicks' has no date test)", async () => {
    await as(null, "service_role");
    await db.query("insert into clicks(link_id, ts) values ($1, now() - interval '400 days')", [L.free]);
    await as(U.free);
    const all = (await db.query("select count(*)::int n from clicks where link_id = $1", [L.free])).rows[0] as { n: number };
    expect(all.n).toBeGreaterThan(0); // 400 days old, on Free
  });
});

describe("QA-D: fonts and photo background in the database (plan switch ON)", () => {
  beforeAll(async () => { await setFlag(true); });
  it("[open after 0058, fixed by 0063] BYPASSED (LOW, direct database write only): a page with NO font set (theme.font removed) counts as zero fonts but still draws the site's default font, so Free reaches 2 and Starter 4", async () => {
    await as(null, "service_role");
    await db.query("delete from blocks where page_id = $1", [P.free]);
    await as(U.free);
    expect(await fails("update pages set theme = theme - 'font' where id = $1", [P.free])).toBe("");             // nothing refused
    expect(await addCard("free", "note", { font: "playfair" })).toBe("");                                          // 1 counted, plus the page's default
    expect(await addCard("free", "note", { font: "fraunces" })).toMatch(/plan_feature:fonts/);                    // a 2nd card font is refused
    await as(null, "service_role");
    await db.query("update pages set theme = '{\"font\":\"inter\",\"bgMode\":\"solid\"}' where id = $1", [P.free]);
  });

  it("[open after 0058, fixed by 0063] BYPASSED (race, cannot show on one connection): the two font triggers have no lock, so two requests at once each see 'one less font' (the invoice and form triggers do take pg_advisory_xact_lock)", () => {
    const sql = readFileSync("supabase/migrations/0058_plan_loopholes.sql", "utf8") + readFileSync("supabase/migrations/0060_whatsapp_free.sql", "utf8");
    const fontFns = sql.slice(sql.indexOf("create or replace function public.guard_block_plan"));
    expect(fontFns).not.toMatch(/advisory/);
    expect(readFileSync("supabase/migrations/0057_plan_limits_fixes.sql", "utf8")).toMatch(/pg_advisory_xact_lock\(hashtext\('forms:'/);
  });

  it("BLOCKED: Free cannot turn the photo background on through an insert of a new page row, nor through jsonb_set; a Free page that has one can still replace the picture", async () => {
    await as(U.free);
    expect(await fails("insert into pages(owner, theme) values ($1, '{\"font\":\"inter\",\"bgMode\":\"image\"}')", [U.free])).toMatch(/background_photo/);
    expect(await fails("update pages set theme = jsonb_set(theme, '{bgMode}', '\"image\"') where id = $1", [P.free])).toMatch(/background_photo/);
    await as(null, "service_role");
    await db.query("update pages set theme = theme || '{\"bgMode\":\"image\",\"bgImage\":\"a\"}' where id = $1", [P.free]);
    await as(U.free);
    expect(await fails("update pages set theme = theme || '{\"bgImage\":\"b\"}' where id = $1", [P.free])).toBe(""); // swap forever (by design)
    await as(null, "service_role");
    await db.query("update pages set theme = '{\"font\":\"inter\",\"bgMode\":\"solid\"}' where id = $1", [P.free]);
  });
});
