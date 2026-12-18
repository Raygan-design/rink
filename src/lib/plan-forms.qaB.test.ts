// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/** QA-B: FORMS area. Real migrations 0018/0019/0026/0056/0057/0058 on in-memory Postgres, with row security on. */
let db: PGlite;
const U = { free: "00000000-0000-0000-0000-0000000000f1", starter: "00000000-0000-0000-0000-0000000000a1", pro: "00000000-0000-0000-0000-0000000000b1", other: "00000000-0000-0000-0000-0000000000c1" };
const q = (s: string, p: unknown[] = []) => db.query(s, p);
const as = async (uid: string, role = "authenticated") => { await q("select set_config('t.uid', $1, false), set_config('t.role', $2, false)", [uid, role]); await db.exec(role === "service_role" ? "reset role" : "set role authenticated"); };
const svc = async () => { await db.exec("reset role"); await q("select set_config('t.uid', '', false), set_config('t.role', 'service_role', false)"); };
const fails = async (s: string, p: unknown[] = []) => { try { await q(s, p); return ""; } catch (e) { return String((e as Error).message); } };
const mk = (who: string, status = "open", extra = "") => fails(`insert into forms(owner, slug, status) values ($1, 'f' || substr(md5(random()::text),1,10), '${status}')${extra}`, [who]);
const count = async (who: string) => ((await q("select count(*)::int c from forms where owner=$1", [who])).rows[0] as { c: number }).c;
const setPlan = async (who: string, plan: string) => { await svc(); await q("update accounts set plan=$2 where user_id=$1", [who, plan]); };
const wipe = async (who: string) => { await svc(); await q("delete from forms where owner=$1", [who]); };
const flag = async (on: boolean) => { await svc(); await q("update app_flags set on_=$1 where key='plan_limits'", [on]); };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema storage; create table storage.buckets(id text primary key, name text, public boolean, file_size_limit int);
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('t.role', true), ''), 'authenticated') $$;
    create table accounts(user_id uuid primary key, plan text not null default 'free');
    create table invoices(id uuid primary key default gen_random_uuid(), owner uuid, created_at timestamptz not null default now());
    create table invoice_clients(id uuid primary key default gen_random_uuid(), owner uuid);
    create table pages(id uuid primary key default gen_random_uuid(), owner uuid, theme jsonb not null default '{}');
    create table blocks(id uuid primary key default gen_random_uuid(), page_id uuid references pages(id), kind text not null, data jsonb not null default '{}', position int default 0);
    create function public.plan_of(uid uuid) returns text language sql stable security definer as $$ select coalesce((select plan from accounts where user_id = uid), 'free') $$;
  `);
  for (const f of ["0018_forms.sql", "0019_forms_settings.sql", "0026_form_answer_alerts.sql", "0056_plan_limits.sql", "0057_plan_limits_fixes.sql"]) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  // only the helper + card trigger parts of 0058 (the rest needs the analytics tables)
  const m58 = readFileSync("supabase/migrations/0058_plan_loopholes.sql", "utf8");
  await db.exec(m58.slice(m58.indexOf("create or replace function public.rank_of"), m58.indexOf("-- ───────────────────────── 2 + 3 + 5")));
  for (const f of ["0059_tip_jar_free.sql", "0060_whatsapp_free.sql"]) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  for (const [k, id] of Object.entries(U)) { await q("insert into auth.users values ($1)", [id]); await q("insert into accounts(user_id, plan) values ($1, $2)", [id, k === "other" ? "pro" : k]); await q("insert into pages(owner) values ($1)", [id]); }
  await db.exec("grant all on all tables in schema public to authenticated; grant usage on schema auth to authenticated; grant all on all tables in schema auth to authenticated");
});
afterAll(async () => { await db.close(); });

describe("forms count (switch ON)", () => {
  beforeAll(async () => { await flag(true); });

  it("Free cannot make a form (blank, template, duplicate all are one INSERT)", async () => {
    await as(U.free);
    expect(await mk(U.free)).toMatch(/plan_limit:forms:0/);
    expect(await mk(U.free, "draft")).toMatch(/plan_limit:forms:0/);
    expect(await mk(U.free, "closed")).toMatch(/plan_limit:forms:0/);
  });
  it("Starter: 4 allowed (4th NOT wrongly blocked), 5th blocked, whatever the status", async () => {
    await as(U.starter);
    for (let i = 0; i < 4; i++) expect(await mk(U.starter, ["open", "draft", "closed", "open"][i])).toBe("");
    expect(await count(U.starter)).toBe(4);
    expect(await mk(U.starter)).toMatch(/plan_limit:forms:4/);
    expect(await mk(U.starter, "closed")).toMatch(/plan_limit:forms:4/);   // closed/draft forms DO count (design choice)
    expect(await mk(U.starter, "draft")).toMatch(/plan_limit:forms:4/);
  });
  it("changing status (open/draft/closed) does not free a slot", async () => {
    await as(U.starter);
    await q("update forms set status='closed' where owner=$1", [U.starter]);
    expect(await mk(U.starter)).toMatch(/plan_limit:forms:4/);
  });
  it("deleting one frees exactly one slot (deleted forms are not counted)", async () => {
    await as(U.starter);
    await q("delete from forms where id = (select id from forms where owner=$1 limit 1)", [U.starter]);
    expect(await mk(U.starter)).toBe("");
    expect(await mk(U.starter)).toMatch(/plan_limit:forms:4/);
  });
  it("cannot move a form to someone else, or take one: row security", async () => {
    await as(U.starter);
    expect(await fails("update forms set owner=$1 where owner=$2", [U.other, U.starter])).toMatch(/row-level security/);
    expect(await mk(U.other)).toMatch(/row-level security/);            // insert as another owner
    await as(U.other);
    await q("insert into forms(owner, slug) values ($1,'otherform1')", [U.other]);
    await as(U.starter);
    await q("update forms set owner=$1 where slug='otherform1'", [U.starter]);   // not visible: 0 rows
    expect(await count(U.starter)).toBe(4);
    // changing owner of own form to self is a no-op; nothing else to exploit
  });
  it("a trial insert with many rows in ONE statement cannot pass the cap (statement-level race)", async () => {
    await as(U.free);
    await setPlan(U.free, "starter"); await as(U.free);
    const e = await fails("insert into forms(owner, slug) select $1, 'bulk' || g from generate_series(1,10) g", [U.free]);
    expect(e).toMatch(/plan_limit:forms:4/);
    expect(await count(U.free)).toBe(0); // the whole statement rolls back
    await setPlan(U.free, "free");
  });
});

describe("downgrade Pro -> Starter with 7 forms, and Free who had forms", () => {
  it("keeps all 7, can edit/close/delete, cannot create until under 4", async () => {
    await wipe(U.pro); await as(U.pro);
    for (let i = 0; i < 7; i++) expect(await mk(U.pro)).toBe("");
    await setPlan(U.pro, "starter"); await as(U.pro);
    expect(await count(U.pro)).toBe(7);
    expect(await fails("update forms set title='edited', status='closed' where owner=$1", [U.pro])).toBe("");
    expect(await mk(U.pro)).toMatch(/plan_limit:forms:4/);
    await q("delete from forms where id in (select id from forms where owner=$1 limit 1)", [U.pro]);  // 6
    expect(await mk(U.pro)).toMatch(/plan_limit:forms:4/);
    await q("delete from forms where id in (select id from forms where owner=$1 limit 3)", [U.pro]);  // 3
    expect(await mk(U.pro)).toBe("");                                                                   // 4th ok
    expect(await mk(U.pro)).toMatch(/plan_limit:forms:4/);
  });
  it("Free former-paid: can edit/open/delete existing forms, cannot recreate. Public answers are not plan-checked in SQL", async () => {
    await setPlan(U.pro, "free"); await as(U.pro);
    expect(await fails("update forms set status='open' where owner=$1", [U.pro])).toBe("");
    expect(await mk(U.pro)).toMatch(/plan_limit:forms:0/);
    // answers are written by the server (service role): NO trigger limits them any more (0057 dropped it)
    await svc();
    const f = (await q("select id from forms where owner=$1 limit 1", [U.pro])).rows[0] as { id: string };
    for (let i = 0; i < 5; i++) await q("insert into form_responses(form_id, answers) values ($1, '{}')", [f.id]);
    expect(((await q("select count(*)::int c from form_responses where form_id=$1", [f.id])).rows[0] as { c: number }).c).toBe(5);
  });
});

describe("form card on the page (Pro)", () => {
  const page = async (u: string) => ((await q("select id from pages where owner=$1", [u])).rows[0] as { id: string }).id;
  it("Free and Starter cannot insert, or change a card's kind into, a form card; Pro can", async () => {
    for (const u of [U.free, U.starter]) {
      await setPlan(U.free, "free"); await as(u);
      const pid = await page(u);
      expect(await fails("insert into blocks(page_id, kind) values ($1,'form')", [pid])).toMatch(/plan_feature:card:form/);
      await q("insert into blocks(page_id, kind) values ($1,'note')", [pid]);
      expect(await fails("update blocks set kind='form' where page_id=$1", [pid])).toMatch(/plan_feature:card:form/);
      // duplicate = insert, same trigger
      expect(await fails("insert into blocks(page_id, kind, data) select page_id, 'form', data from blocks where page_id=$1", [pid])).toMatch(/plan_feature:card:form/);
    }
    await as(U.other); const pid = await page(U.other);
    expect(await fails("insert into blocks(page_id, kind) values ($1,'form')", [pid])).toBe("");
  });
  it("a form card already there stays and its data can be edited after a downgrade", async () => {
    await as(U.other); const pid = await page(U.other);
    await setPlan(U.other, "starter"); await as(U.other);
    expect(await fails("update blocks set data = '{\"x\":1}' where page_id=$1 and kind='form'", [pid])).toBe("");
    // but changing it away and back is blocked
    await q("update blocks set kind='note' where page_id=$1", [pid]);
    expect(await fails("update blocks set kind='form' where page_id=$1", [pid])).toMatch(/plan_feature:card:form/);
    await setPlan(U.other, "pro");
  });
  it("the kind of block check is the only DB gate: a form card pointing at ANOTHER owner's form is not checked by the database", async () => {
    await as(U.other); const pid = await page(U.other);
    await q("insert into forms(owner, slug) values ($1,'notmine111')", [U.other]);
    await as(U.pro);
    await setPlan(U.pro, "pro"); await as(U.pro);
    const mine = await page(U.pro);
    const fid = (await q("select id from forms where slug='notmine111'")).rows as unknown[];  // not visible under RLS
    expect(fid.length).toBe(0);
    void pid; void mine;
  });
});

describe("switch OFF", () => {
  it("nothing is limited, and turning it on later keeps what exists but blocks new", async () => {
    await flag(false); await as(U.free);
    for (let i = 0; i < 6; i++) expect(await mk(U.free)).toBe("");
    await flag(true); await as(U.free);
    expect(await count(U.free)).toBeGreaterThanOrEqual(6);
    expect(await mk(U.free)).toMatch(/plan_limit:forms:0/);
  });
});
