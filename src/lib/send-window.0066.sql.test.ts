/* eslint-disable @typescript-eslint/no-explicit-any */
// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, it, expect, beforeAll } from "vitest";
import { limitWindow } from "@/lib/plan-window";

/**
 * 0066: limits counted per billing window, on the REAL migrations in pg-lite, as the browser's
 * login role (real RLS + grants). Each case: what was tried and what happened. Flag is ON unless a test says otherwise.
 */
const MIG = (f: string) => readFileSync(`supabase/migrations/${f}`, "utf8").replace("create extension if not exists pgcrypto;", "");
const ALL = readdirSync("supabase/migrations").filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const STUBS = `
 create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role supabase_admin;
 create schema auth; create schema extensions; create schema storage;
 grant usage on schema public, auth, storage to anon, authenticated, service_role;
 alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
 alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
 alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
 create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now(), email_confirmed_at timestamptz, last_sign_in_at timestamptz, deleted_at timestamptz, banned_until timestamptz);
 grant all on auth.users to service_role;
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
 create function auth.role() returns text language sql stable as $$ select nullif(current_setting('t.role', true), '')::text $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
 create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb);
 alter table storage.objects enable row level security;
 create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n,'/') $$;
`;
let db: PGlite;
let seq = 0;
const q = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows as any[];

/** one statement as the browser (authenticated) or the server (service_role), autocommitted. Returns "" or the error text. */
async function as(uid: string | null, sql: string, params: unknown[] = [], role = "authenticated"): Promise<{ err: string; rows: any[] }> {
  await db.exec("begin");
  try {
    await db.query("select set_config('t.uid', $1, true), set_config('t.role', $2, true)", [uid ?? "", role]);
    await db.exec(`set local role ${role}`);
    const rows = (await db.query(sql, params)).rows as any[];
    await db.exec("commit"); await db.exec("reset role");
    return { err: "", rows };
  } catch (e) { await db.exec("rollback"); await db.exec("reset role"); return { err: String((e as Error).message), rows: [] }; }
}
const flag = async (on: boolean) => { await db.query("update public.app_flags set on_ = $1 where key = 'plan_limits'", [on]); };
async function mk(plan: string) {
  const id = crypto.randomUUID();
  await db.query("insert into auth.users(id, email) values ($1, $2)", [id, `u${++seq}@x.test`]);
  await db.query("insert into public.pages(owner, username) values ($1, $2)", [id, `user_${seq}`]);
  await db.query("update public.accounts set plan = $2 where user_id = $1", [id, plan]);
  return id;
}
const setPlan = (id: string, plan: string) => db.query("update public.accounts set plan = $2 where user_id = $1", [id, plan]);
const make = (id: string, n?: string) => as(id, "insert into public.invoices(owner, number, slug) values ($1, $2, $3) returning id", [id, n ?? "N" + ++seq, "s-" + crypto.randomUUID().slice(0, 12)]);
async function makeMany(id: string, k: number) { let last = { err: "", rows: [] as any[] }; for (let i = 0; i < k; i++) { last = await make(id); if (last.err) return last; } return last; }

const usage = async (id: string, kind = "invoice") => { const r = (await q("select public.send_usage_of($1, $2) j", [id, kind]))[0].j; return r.used as number; };
const sub = (id: string, plan: string, o: { period_end?: string; anchor?: number | null; period?: string } = {}) =>
  db.query("insert into public.subscriptions(user_id, plan, period, currency, amount, status, period_end, anchor_day) values ($1,$2,$3,'USD',4,'active',$4,$5) on conflict (user_id) do update set plan=$2, period=$3, period_end=$4, anchor_day=$5",
    [id, plan, o.period ?? "monthly", o.period_end ?? new Date(Date.now() + 15 * 86400000).toISOString(), o.anchor === undefined ? null : o.anchor]);
const draft = (id: string) => make(id);
const send = (owner: string, invId: string) => as(owner, "update public.invoices set status='sent', sent_at=now() where id=$1", [invId]);
async function sendMany(owner: string, k: number) { const ids: string[] = []; for (let i = 0; i < k; i++) { const d = await draft(owner); if (d.err) return { err: d.err, ids }; const s = await send(owner, d.rows[0].id); if (s.err) return { err: s.err, ids }; ids.push(d.rows[0].id); } return { err: "", ids }; }
const form = (owner: string, status = "draft") => as(owner, "insert into public.forms(owner, slug, status) values ($1,$2,$3) returning id", [owner, "f" + crypto.randomUUID().slice(0, 12), status]);
const setForm = (owner: string, id: string, status: string) => as(owner, "update public.forms set status=$2 where id=$1", [id, status]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  for (const f of ALL) await db.exec(MIG(f));
  await flag(true);
}, 240000);

describe("A. invoices: a slot is used the first time one is SENT", () => {
  it("drafts are free: making, deleting and abandoning cost nothing", async () => {
    const u = await mk("starter");
    const a = await draft(u); await as(u, "delete from public.invoices where id=$1", [a.rows[0].id]);
    for (let i = 0; i < 6; i++) expect((await draft(u)).err).toBe("");
    expect(await usage(u)).toBe(0);
  });
  it("sending counts once; editing and sending again never counts again", async () => {
    const u = await mk("starter"); const d = (await draft(u)).rows[0].id;
    expect((await send(u, d)).err).toBe(""); expect(await usage(u)).toBe(1);
    expect((await as(u, "update public.invoices set note='more' where id=$1", [d])).err).toBe("");
    // sending the same invoice again (a retry, a second tap) is not a new send: no new slot
    expect((await as(u, "update public.invoices set status='sent', sent_at=sent_at where id=$1", [d])).err).toBe("");
    expect(await usage(u)).toBe(1);
  });
  it("10 sends are fine, the 11th is refused, stays a draft and the count stays 10", async () => {
    const u = await mk("starter"); expect((await sendMany(u, 10)).err).toBe("");
    const d = (await draft(u)).rows[0].id;                      // a draft is still allowed at 10 of 10
    expect((await send(u, d)).err).toMatch(/plan_limit:invoices:10/);
    expect((await q("select status from public.invoices where id=$1", [d]))[0].status).toBe("draft");
    expect(await usage(u)).toBe(10);
  });
  it("deleting a sent invoice never gives its slot back", async () => {
    const u = await mk("starter"); const r = await sendMany(u, 10);
    await as(u, "delete from public.invoices where id=$1", [r.ids[0]]);
    expect(await usage(u)).toBe(10);
    const d = (await draft(u)).rows[0].id;
    expect((await send(u, d)).err).toMatch(/plan_limit:invoices:10/);
  });
  it("a payment recorded on a draft sends it, so it counts too (and is refused at 10 of 10)", async () => {
    const u = await mk("starter"); await sendMany(u, 10);
    const d = (await draft(u)).rows[0].id;
    expect((await as(u, "update public.invoices set status='sent', sent_at=now() where id=$1", [d])).err).toMatch(/plan_limit/);
  });
  it("the browser cannot reset counted_at, and an invoice inserted already sent counts", async () => {
    const u = await mk("starter"); const d = (await draft(u)).rows[0].id; await send(u, d);
    const before = (await q("select counted_at from public.invoices where id=$1", [d]))[0].counted_at;
    await as(u, "update public.invoices set counted_at=null where id=$1", [d]);
    expect((await q("select counted_at from public.invoices where id=$1", [d]))[0].counted_at).toEqual(before);
    expect((await as(u, "insert into public.invoices(owner, number, slug, status, sent_at, counted_at) values ($1,'S1','s-ins-'||$2,'sent',now(),'epoch')", [u, u.slice(-6)])).err).toBe("");
    expect(await usage(u)).toBe(2);
  });
  it("Free cannot make or send; Pro is never counted and never limited", async () => {
    const f = await mk("free"); expect((await draft(f)).err).toMatch(/plan_limit:invoices:0/);
    const p = await mk("pro"); expect((await sendMany(p, 14)).err).toBe("");
    expect(await usage(p)).toBe(0);
  });
  it("Pro -> Starter starts at zero: 15 sent on Pro never count against Starter", async () => {
    const u = await mk("pro"); await sendMany(u, 15); await setPlan(u, "starter");
    expect(await usage(u)).toBe(0);
    expect((await sendMany(u, 10)).err).toBe("");
    expect((await sendMany(u, 1)).err).toMatch(/plan_limit:invoices:10/);
  });
  it("switch OFF counts nothing; turning it ON starts from zero; invoices sent while off never count", async () => {
    const u = await mk("starter"); await flag(false);
    let ids: string[] = [];
    try { ids = (await sendMany(u, 12)).ids; } finally { await flag(true); }
    expect(await usage(u)).toBe(0);
    expect((await as(u, "update public.invoices set note='x' where id=$1", [ids[0]])).err).toBe("");
    expect(await usage(u)).toBe(0);
    expect((await sendMany(u, 10)).err).toBe("");
  });
  it("legacy: an invoice sent before limits (no counted_at) never counts when touched later", async () => {
    const u = await mk("starter"); await flag(false);
    let id = "";
    try { id = (await draft(u)).rows[0].id; await send(u, id); } finally { await flag(true); }
    await q("update public.invoices set counted_at = null where id=$1", [id]);   // as if sent before 0066 existed
    expect((await as(u, "update public.invoices set note='edit' where id=$1", [id])).err).toBe("");
    expect(await usage(u)).toBe(0);
  });
});

describe("B. the draft cap (10 open drafts at once on Starter)", () => {
  it("the 11th draft is refused with the plain code; sending one makes room", async () => {
    const u = await mk("starter"); const ids: string[] = [];
    for (let i = 0; i < 10; i++) ids.push((await draft(u)).rows[0].id);
    expect((await draft(u)).err).toMatch(/plan_limit:drafts:10/);
    await send(u, ids[0]); expect((await draft(u)).err).toBe("");
  });
  it("drafts over the cap from before stay; only a new one is refused; Pro has no cap", async () => {
    const u = await mk("starter"); await flag(false);
    try { for (let i = 0; i < 12; i++) await draft(u); } finally { await flag(true); }
    expect((await q("select count(*)::int c from public.invoices where owner=$1", [u]))[0].c).toBe(12);
    expect((await draft(u)).err).toMatch(/plan_limit:drafts/);
    const p = await mk("pro"); for (let i = 0; i < 13; i++) expect((await draft(p)).err).toBe("");
  });
  it("a bulk insert of 11 drafts is refused whole", async () => {
    const u = await mk("starter");
    expect((await as(u, "insert into public.invoices(owner, number, slug) select $1, 'B'||g, 'bulk-'||g||'-'||$2 from generate_series(1,11) g", [u, u.slice(-6)])).err).toMatch(/plan_limit:drafts:10/);
  });
});

describe("C. the window (counted from the billing day)", () => {
  it("limit_window in the database equals the TypeScript copy (billing day 7, 31, 29; yearly; no subscription)", async () => {
    const cases: [string, number | null, string][] = [
      ["2027-02-07T09:30:00Z", 7, "2027-01-20T12:00:00Z"], ["2027-02-07T09:30:00Z", 7, "2027-02-07T00:00:00Z"], ["2027-02-07T09:30:00Z", 7, "2027-02-06T23:59:00Z"],
      ["2027-03-31T00:00:00Z", 31, "2027-02-28T05:00:00Z"], ["2027-03-31T00:00:00Z", 31, "2027-02-27T05:00:00Z"], ["2028-03-31T00:00:00Z", 31, "2028-02-29T10:00:00Z"],
      ["2027-11-07T00:00:00Z", 7, "2027-03-10T00:00:00Z"], ["2027-01-20T00:00:00Z", 20, "2026-12-25T00:00:00Z"], ["2027-01-29T00:00:00Z", 29, "2027-03-01T00:00:00Z"],
      ["2027-02-07T00:00:00Z", null, "2027-01-15T00:00:00Z"],
    ];
    for (const [end, anchor, at] of cases) {
      const u = await mk("starter"); await sub(u, "starter", { period_end: end, anchor });
      const r = (await q("select public.limit_window($1, $2::timestamptz) w", [u, at]))[0].w as string[];
      const t = limitWindow({ period_end: end, anchor_day: anchor }, new Date(at));
      expect([new Date(r[0]).toISOString(), new Date(r[1]).toISOString()], `${end} ${anchor} @ ${at}`).toEqual([t.start.toISOString(), t.end.toISOString()]);
    }
    const none = await mk("starter");
    const r = (await q("select public.limit_window($1, '2027-01-20T00:00:00Z') w", [none]))[0].w as string[];
    expect(new Date(r[0]).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
  it("a yearly plan gets a fresh window every month", async () => {
    const u = await mk("starter"); await sub(u, "starter", { period: "yearly", period_end: "2027-11-07T00:00:00Z", anchor: 7 });
    const w = (at: string) => q("select public.limit_window($1, $2::timestamptz) w", [u, at]).then((r) => new Date(r[0].w[0]).toISOString());
    expect(await w("2027-03-10T00:00:00Z")).toBe("2027-03-07T00:00:00.000Z");
    expect(await w("2027-04-10T00:00:00Z")).toBe("2027-04-07T00:00:00.000Z");
  });
  it("the slots come back when the next window starts (a new window key counts from zero), and the old count is kept", async () => {
    const u = await mk("starter"); await sub(u, "starter", { anchor: 3 });
    await sendMany(u, 10);
    expect((await sendMany(u, 1)).err).toMatch(/plan_limit/);
    // the billing day moves to another day: that is a different window, so a fresh one (the same as the clock reaching the next billing day)
    const before = (await q("select public.send_usage_of($1,'invoice') j", [u]))[0].j.win_start;
    await sub(u, "starter", { anchor: 3, period_end: new Date(Date.now() + 40 * 86400000).toISOString() });
    await q("update public.subscriptions set anchor_day = $2 where user_id=$1", [u, ((new Date().getUTCDate() + 9) % 28) + 1]);
    const after = (await q("select public.send_usage_of($1,'invoice') j", [u]))[0].j.win_start;
    if (before !== after) { expect(await usage(u)).toBe(0); expect((await sendMany(u, 1)).err).toBe(""); }
    expect((await q("select count(*)::int c from public.plan_usage where owner=$1", [u]))[0].c).toBeGreaterThanOrEqual(1);
  });
  it("a late renewal (period ended a few days ago, still within the grace days) keeps counting in the same window", async () => {
    const u = await mk("starter"); const day = new Date(Date.now() - 3 * 86400000);
    await sub(u, "starter", { period_end: day.toISOString(), anchor: day.getUTCDate() });
    await sendMany(u, 4); expect(await usage(u)).toBe(4);
    await sendMany(u, 1); expect(await usage(u)).toBe(5);
  });
});

describe("D. forms: a slot is used the first time a form is PUBLISHED", () => {
  it("drafts are free; 4 publishes are fine, the 5th is refused and stays a draft", async () => {
    const u = await mk("starter"); const ids: string[] = [];
    for (let i = 0; i < 7; i++) ids.push((await form(u)).rows[0].id);        // 7 drafts, no limit
    expect(await usage(u, "form")).toBe(0);
    for (let i = 0; i < 4; i++) expect((await setForm(u, ids[i], "open")).err).toBe("");
    expect((await setForm(u, ids[4], "open")).err).toMatch(/plan_limit:forms:4/);
    expect((await q("select status from public.forms where id=$1", [ids[4]]))[0].status).toBe("draft");
    expect(await usage(u, "form")).toBe(4);
  });
  it("closing and reopening never use another slot, and editing costs nothing", async () => {
    const u = await mk("starter"); const id = (await form(u)).rows[0].id; await setForm(u, id, "open");
    for (const s of ["closed", "open", "closed", "open"]) expect((await setForm(u, id, s)).err).toBe("");
    expect((await as(u, "update public.forms set title='New name', questions='[{\"id\":\"a\"}]' where id=$1", [id])).err).toBe("");
    expect(await usage(u, "form")).toBe(1);
  });
  it("deleting a published form never gives the slot back; a duplicate is a draft and counts when published", async () => {
    const u = await mk("starter"); const ids: string[] = [];
    for (let i = 0; i < 4; i++) { const id = (await form(u)).rows[0].id; await setForm(u, id, "open"); ids.push(id); }
    await as(u, "delete from public.forms where id=$1", [ids[0]]);
    const copy = (await form(u)).rows[0].id;                                   // a copy is just a new draft
    expect((await setForm(u, copy, "open")).err).toMatch(/plan_limit:forms:4/);
    expect(await usage(u, "form")).toBe(4);
  });
  it("a form made already open counts; the browser cannot reset counted_at", async () => {
    const u = await mk("starter"); const f = (await form(u, "open")).rows[0].id;
    expect(await usage(u, "form")).toBe(1);
    await as(u, "update public.forms set counted_at = null where id=$1", [f]);
    await setForm(u, f, "closed"); await setForm(u, f, "open");
    expect(await usage(u, "form")).toBe(1);
  });
  it("Free cannot make forms; its old open forms keep working (close and reopen) but an old draft cannot be published", async () => {
    const f = await mk("free"); expect((await form(f)).err).toMatch(/plan_limit:forms:0/);
    const g = await mk("starter"); await flag(false); let open = "", dr = "";
    try { open = (await form(g, "open")).rows[0].id; dr = (await form(g)).rows[0].id; } finally { await flag(true); }
    await setPlan(g, "free");
    expect((await setForm(g, open, "closed")).err).toBe(""); expect((await setForm(g, open, "open")).err).toBe("");
    expect((await setForm(g, dr, "open")).err).toMatch(/plan_limit:forms:0/);
  });
  it("switch OFF counts nothing; forms published before the switch never count; Pro is never counted", async () => {
    const u = await mk("starter"); await flag(false);
    try { for (let i = 0; i < 6; i++) await form(u, "open"); } finally { await flag(true); }
    expect(await usage(u, "form")).toBe(0);
    for (let i = 0; i < 4; i++) expect((await form(u, "open")).err).toBe("");
    expect((await form(u, "open")).err).toMatch(/plan_limit:forms:4/);
    const p = await mk("pro"); for (let i = 0; i < 7; i++) expect((await form(p, "open")).err).toBe("");
    expect(await usage(p, "form")).toBe(0);
  });
});

describe("E. what the screens read", () => {
  it("my_send_usage gives the signed-in person's own number, the table is closed to the browser", async () => {
    const u = await mk("starter"); await sendMany(u, 3);
    const r = await as(u, "select public.my_send_usage('invoice') j");
    expect(r.rows[0].j.used).toBe(3);
    for (const sql of ["select * from public.plan_usage", "update public.plan_usage set n = 0", "delete from public.plan_usage"]) expect((await as(u, sql)).err, sql).toMatch(/permission denied/);
    expect((await as(u, "select public.count_first_send($1,'invoice')", [u])).err).toMatch(/permission denied/);
  });
});
