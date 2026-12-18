// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";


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
    create schema auth; create table auth.users(id uuid primary key);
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
  await db.exec(`create table invoice_clients(id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users(id), name text not null, email text not null default '', phone text not null default '', note text not null default '', created_at timestamptz default now()); create table inv2(id uuid primary key default gen_random_uuid(), owner uuid, client_id uuid references invoice_clients(id) on delete set null, items jsonb default '[]');`);
  for (const f of ["0012_analytics.sql", "0013_analytics_tuning.sql", "0014_analytics_ranges.sql", "0015_analytics_hardening.sql", "0017_analytics_daily_tappers.sql"]) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  // twice: the migration is safe to run again
  for (let i = 0; i < 2; i++) { await db.exec(readFileSync("supabase/migrations/0058_plan_loopholes.sql", "utf8")); await db.exec(readFileSync("supabase/migrations/0059_tip_jar_free.sql", "utf8")); await db.exec(readFileSync("supabase/migrations/0060_whatsapp_free.sql", "utf8")); }
  const s57 = readFileSync("supabase/migrations/0057_plan_limits_fixes.sql", "utf8");
  const fn = /create or replace function public\.enforce_client_limit\(\)[\s\S]*?end \$\$;/.exec(s57)![0];
  await db.exec(fn);
  await db.exec("create trigger client_plan_limit before insert on public.invoice_clients for each row execute function public.enforce_client_limit();");
  for (const [k, uid] of Object.entries(U)) {
    await db.query("insert into auth.users values ($1)", [uid]);
    await db.query("insert into accounts(user_id, plan) values ($1, $2)", [uid, k]);
    P[k] = ((await db.query("insert into pages(owner, theme) values ($1, '{\"font\":\"inter\",\"bgMode\":\"solid\"}') returning id", [uid])).rows[0] as { id: string }).id;
    L[k] = ((await db.query("insert into links(owner, slug) values ($1, $2) returning id", [uid, k])).rows[0] as { id: string }).id;
  }
});
afterAll(async () => { await db.close(); });


const addClient = (who: keyof typeof U, name = "c") => fails("insert into invoice_clients(owner, name, email) values ($1, $2, 'same@x.com')", [U[who], name]);
const nClients = async (who: keyof typeof U) => ((await db.query("select count(*)::int c from invoice_clients where owner = $1", [U[who]])).rows[0] as { c: number }).c;
const setTemplates = (who: keyof typeof U, n: number, tag = "t") => fails("update pages set billing = $2::jsonb where id = $1", [P[who], JSON.stringify({ templates: Array.from({ length: n }, (_, i) => ({ id: tag + i, name: tag + i })) })]);

beforeAll(async () => { await setFlag(true); });

describe("QA-C saved clients (database)", () => {
  it("Starter: exactly 10 allowed, the 11th (same email, tiny name variations) is refused; no off-by-one", async () => {
    await as(U.starter);
    for (let i = 1; i <= 10; i++) expect(await addClient("starter", "Kwame " + "x".repeat(i))).toBe("");
    expect(await nClients("starter")).toBe(10);
    expect(await addClient("starter", "Kwame  ")).toMatch(/plan_limit:clients:10/);
    expect(await addClient("starter", "KWAME x")).toMatch(/plan_limit:clients:10/);
  });
  it("Starter: ONE multi-row INSERT of 20 rows cannot slip past (row trigger sees earlier rows of the same statement)", async () => {
    await as(U.starter);
    await db.query("delete from invoice_clients where owner = $1", [U.starter]);
    const msg = await fails("insert into invoice_clients(owner, name) select $1, 'n' || g from generate_series(1, 20) g", [U.starter]);
    expect(msg).toMatch(/plan_limit:clients:10/);
    expect(await nClients("starter")).toBe(0); // whole statement rolled back
  });
  it("Starter: a client who has invoices: delete frees a slot (count is live rows, not ever-made); invoice keeps client_id NULL", async () => {
    await as(U.starter);
    for (let i = 1; i <= 10; i++) await addClient("starter", "d" + i);
    const c = (await db.query("select id from invoice_clients where owner = $1 limit 1", [U.starter])).rows[0] as { id: string };
    await db.query("insert into inv2(owner, client_id) values ($1, $2)", [U.starter, c.id]);
    expect(await addClient("starter", "eleven")).toMatch(/plan_limit:clients/);
    await db.query("delete from invoice_clients where id = $1", [c.id]);
    expect(await nClients("starter")).toBe(9);
    expect(await addClient("starter", "eleven")).toBe(""); // delete-and-remake cycle works: BY DESIGN
    expect(await addClient("starter", "twelve")).toMatch(/plan_limit:clients/);
    const inv = (await db.query("select client_id from inv2 where owner = $1", [U.starter])).rows[0] as { client_id: string | null };
    expect(inv.client_id).toBeNull(); // the invoice LOSES its client (name/email gone from the invoice) -> data-loss finding
  });
  it("Free: 0 allowed", async () => {
    await as(U.free);
    expect(await addClient("free")).toMatch(/plan_limit:clients:0/);
  });
  it("editing fields never changes the count (no dedupe anywhere), and owner cannot be moved to dodge the count by a trigger-less UPDATE only if RLS is missing (not modelled here)", async () => {
    await as(U.starter);
    expect(await fails("update invoice_clients set name = 'renamed', email = 'other@x.com' where owner = $1", [U.starter])).toBe("");
    expect(await nClients("starter")).toBe(10);
  });
  it("downgrade Pro -> Starter with 30 clients: all kept, can't add the 11th, delete down to 9 then add 1 works, 11th refused", async () => {
    await setFlag(false); await as(U.pro);
    for (let i = 1; i <= 30; i++) await addClient("pro", "p" + i);
    expect(await nClients("pro")).toBe(30);
    await as(null, "service_role"); await db.query("update accounts set plan = 'starter' where user_id = $1", [U.pro]); await setFlag(true); await as(U.pro);
    expect(await nClients("pro")).toBe(30);
    expect(await addClient("pro", "new")).toMatch(/plan_limit:clients:10/);
    await db.query("delete from invoice_clients where id in (select id from invoice_clients where owner = $1 limit 20)", [U.pro]);
    expect(await nClients("pro")).toBe(10);
    expect(await addClient("pro", "new")).toMatch(/plan_limit/); // at 10 -> refused (correct)
    await db.query("delete from invoice_clients where id in (select id from invoice_clients where owner = $1 limit 1)", [U.pro]);
    expect(await addClient("pro", "new")).toBe("");
    expect(await addClient("pro", "new2")).toMatch(/plan_limit/);
  });
  it("PLAN SWITCH MISMATCH: with the database flag OFF a direct insert is unlimited (only the app check remains)", async () => {
    await setFlag(false); await as(U.free);
    expect(await addClient("free", "x")).toBe("");
    await db.query("delete from invoice_clients where owner = $1", [U.free]);
    await setFlag(true);
  });
});

describe("QA-C saved templates (database, pages.billing.templates)", () => {
  it("Free 0, Starter 1; overwrite-in-place (same count) is allowed; 2 refused", async () => {
    await as(U.free);
    expect(await setTemplates("free", 1)).toMatch(/plan_limit:templates:0/);
    await as(U.starter);
    expect(await setTemplates("starter", 1, "a")).toBe("");
    expect(await setTemplates("starter", 1, "b")).toBe(""); // replacing the one template: not counted as new
    expect(await setTemplates("starter", 2, "c")).toMatch(/plan_limit:templates:1/);
  });
  it("Starter: a non-array / object 'templates' value is not a way to store more (app reads only arrays)", async () => {
    await as(U.starter);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.starter, JSON.stringify({ templates: { a: {}, b: {} } })])).toBe("");
  });
  it("Pro: database has NO cap (app caps at 50) -> a direct write of 200 is accepted", async () => {
    await as(U.pro); await as(null, "service_role"); await db.query("update accounts set plan='pro' where user_id=$1", [U.pro]); await as(U.pro);
    expect(await setTemplates("pro", 200)).toBe("");
  });
  it("downgrade Pro -> Starter with 5 templates: kept; can edit in place (5->5), can delete down, cannot add above current count", async () => {
    await as(null, "service_role"); await db.query("update accounts set plan='starter' where user_id=$1", [U.pro]); await as(U.pro);
    expect(await setTemplates("pro", 5, "k")).toBe("");        // 200 -> 5 allowed (shrinking)
    expect(await setTemplates("pro", 5, "z")).toBe("");        // swap all five: allowed (direct DB only; app has no such path)
    expect(await setTemplates("pro", 6, "z")).toMatch(/plan_limit:templates:1/);
    expect(await setTemplates("pro", 2, "z")).toBe("");
    expect(await setTemplates("pro", 3, "z")).toMatch(/plan_limit:templates:1/); // 2->3 refused
  });
});
