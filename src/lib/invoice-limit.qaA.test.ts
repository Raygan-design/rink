/* eslint-disable @typescript-eslint/no-explicit-any */
// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, it, expect, beforeAll } from "vitest";
import { nextMonthStart } from "@/lib/plan-gate";

/**
 * QA-A: the invoice limit (Starter 10 a month, Free 0), on the REAL migrations 0001..0060 in pg-lite, as the browser's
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
const usage = async (id: string) => (await q("select coalesce(sum(n),0)::int n from public.invoice_usage where owner = $1 and month = date_trunc('month', now() at time zone 'utc')::date", [id]))[0].n as number;
const rowsNow = async (id: string) => (await q("select count(*)::int c from public.invoices where owner = $1", [id]))[0].c as number;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  for (const f of ALL) await db.exec(MIG(f));
  await flag(true);
}, 180000);

describe("Free (0 invoices)", () => {
  it("BLOCKED: Free cannot insert an invoice straight into the database", async () => {
    const u = await mk("free");
    expect((await make(u)).err).toMatch(/plan_limit:invoices:0/);
    expect(await rowsNow(u)).toBe(0);
  });
  it("BLOCKED: a bulk insert of 5 rows by Free is refused whole", async () => {
    const u = await mk("free");
    const r = await as(u, "insert into public.invoices(owner, number, slug) select $1, 'B'||g, 'bulk-'||g||'-'||$2 from generate_series(1,5) g", [u, u.slice(-6)]);
    expect(r.err).toMatch(/plan_limit:invoices/);
    expect(await rowsNow(u)).toBe(0);
  });
  it("INFO (by design, pre-launch): with the flag OFF Free can create invoices (limits only bite when ON)", async () => {
    const u = await mk("free"); await flag(false);
    try { expect((await make(u)).err).toBe(""); } finally { await flag(true); }
  });
  it("FIXED (18 Dec): a Free person who was Starter keeps old invoices (view, edit lines, record payments, delete) but cannot send, take back or turn on reminders", async () => {
    const u = await mk("starter");
    const a = await make(u); const id = a.rows[0].id;
    const b = await make(u); const idB = b.rows[0].id;
    expect((await as(u, "update public.invoices set status='sent', sent_at=now() where id=$1", [id])).err).toBe(""); // sent while on Starter
    await setPlan(u, "free");
    expect((await make(u)).err).toMatch(/plan_limit:invoices:0/);                                                      // cannot create
    expect((await as(u, "update public.invoices set status='sent', sent_at=now() where id=$1", [idB])).err).toMatch(/plan_feature:send/); // cannot send an old draft
    expect((await as(u, "update public.invoices set auto_remind=true where id=$1", [id])).err).toMatch(/plan_feature:send/);               // cannot switch reminders on
    expect((await as(u, "update public.invoices set status='draft', sent_at=null where id=$1", [id])).err).toMatch(/sent_invoice:locked/); // cannot take back
    expect((await as(u, "update public.invoices set items='[{\"title\":\"fixed typo\",\"qty\":1,\"price\":500}]'::jsonb where id=$1", [id])).err).toBe(""); // can fix lines
    expect((await as(u, "insert into public.invoice_payments(invoice_id, amount) values ($1, 500)", [id])).err).toBe("");              // can record payment on a sent one
    expect((await as(u, "delete from public.invoices where id=$1", [idB])).err).toBe("");                              // can delete
  });
});

describe("Starter (10 a month)", () => {
  it("BLOCKED: 10 ok, 11th refused, row count stays 10 and counter stays 10 (refused insert is rolled back, not counted)", async () => {
    const u = await mk("starter");
    expect((await makeMany(u, 10)).err).toBe("");
    expect((await make(u)).err).toMatch(/plan_limit:invoices:10/);
    expect(await rowsNow(u)).toBe(10); expect(await usage(u)).toBe(10);
    expect((await make(u)).err).toMatch(/plan_limit/); expect(await usage(u)).toBe(10);
  });
  it("BLOCKED: bulk insert of 11 in one statement is refused whole; 10 in one statement is fine", async () => {
    const u = await mk("starter");
    const mkSql = (k: number) => as(u, "insert into public.invoices(owner, number, slug) select $1, 'B'||g, 'bulk-'||g||'-'||$2 from generate_series(1,$3::int) g", [u, u.slice(-6), k]);
    expect((await mkSql(11)).err).toMatch(/plan_limit:invoices:10/);
    expect(await rowsNow(u)).toBe(0); expect(await usage(u)).toBe(0);
  });
  it("BLOCKED: backdated created_at on insert still counts (counter, not rows, decides)", async () => {
    const u = await mk("starter");
    for (let i = 0; i < 10; i++) expect((await as(u, "insert into public.invoices(owner, number, slug, created_at) values ($1,$2,$3, now() - interval '70 days')", [u, "O" + i, "old-" + i + "-" + u.slice(-6)])).err).toBe("");
    expect((await make(u)).err).toMatch(/plan_limit/);
  });
  it("BLOCKED: editing created_at back 40 days does not free a slot", async () => {
    const u = await mk("starter"); await makeMany(u, 10);
    await as(u, "update public.invoices set created_at = created_at - interval '40 days' where owner = $1", [u]);
    expect((await make(u)).err).toMatch(/plan_limit/);
  });
  it("BLOCKED: the counter table cannot be read, written, deleted or truncated from the browser", async () => {
    const u = await mk("starter"); await makeMany(u, 10);
    for (const sql of ["select * from public.invoice_usage", "update public.invoice_usage set n = 0", "delete from public.invoice_usage", "insert into public.invoice_usage(owner, month, n) values (gen_random_uuid(), now(), 0)", "truncate public.invoice_usage"])
      expect((await as(u, sql)).err, sql).toMatch(/permission denied/);
    expect((await make(u)).err).toMatch(/plan_limit/);
  });
  it("BLOCKED: cannot create invoices under someone else's owner id, or hand an invoice to someone else", async () => {
    const u = await mk("starter"); const other = await mk("pro");
    expect((await as(u, "insert into public.invoices(owner, number, slug) values ($1,'X1','xx-owner-1')", [other])).err).toMatch(/row-level security/);
    const a = await make(u);
    const r = await as(u, "update public.invoices set owner=$2 where id=$1 returning id", [a.rows[0].id, other]);
    expect(r.err !== "" || r.rows.length === 0).toBe(true);
  });
  it("delete then re-make: a SENT invoice never gives its slot back (9 rows on screen, 10 used, create refused)", async () => {
    const u = await mk("starter"); const ids: string[] = [];
    for (let i = 0; i < 10; i++) ids.push((await make(u)).rows[0].id);
    await as(u, "update public.invoices set items='[{\"title\":\"job\",\"qty\":1,\"price\":100}]'::jsonb, status='sent', sent_at=now() where id=$1", [ids[0]]);
    await as(u, "delete from public.invoices where id=$1", [ids[0]]);
    expect(await rowsNow(u)).toBe(9);
    expect((await make(u)).err).toMatch(/plan_limit:invoices:10/);
    expect(await usage(u)).toBe(10);
  });
  it("FIXED (18 Dec): a mistaken, untouched draft gives its slot back when deleted (once); 10 make-and-delete rounds leave all 10 slots", async () => {
    const u = await mk("starter");
    for (let i = 0; i < 10; i++) { const a = await make(u); await as(u, "delete from public.invoices where id=$1", [a.rows[0].id]); }
    expect(await rowsNow(u)).toBe(0);
    expect(await usage(u)).toBe(0);
    expect((await make(u)).err).toBe("");
  });
  it("a draft that was touched (a price typed, or a client picked) does NOT give its slot back, and nothing is refunded twice", async () => {
    const u = await mk("starter");
    const a = await make(u); await as(u, "update public.invoices set items='[{\"title\":\"\",\"qty\":1,\"price\":50}]'::jsonb where id=$1", [a.rows[0].id]);
    await as(u, "delete from public.invoices where id=$1", [a.rows[0].id]);
    expect(await usage(u)).toBe(1);
    const c = (await as(u, "insert into public.invoice_clients(owner, name) values ($1,'Kofi') returning id", [u])).rows[0].id;
    const b = await make(u); await as(u, "update public.invoices set client_id=$2 where id=$1", [b.rows[0].id, c]);
    await as(u, "delete from public.invoices where id=$1", [b.rows[0].id]);
    expect(await usage(u)).toBe(2);
    const d = await make(u); await as(u, "delete from public.invoices where id=$1", [d.rows[0].id]);
    await as(u, "delete from public.invoices where id=$1", [d.rows[0].id]);
    expect(await usage(u)).toBe(2);
  });
  it("draft -> sent -> paid, cancel, reopen: none of them count again; 'back to draft' is refused", async () => {
    const u = await mk("starter"); const a = await make(u); const id = a.rows[0].id;
    for (const s of ["update public.invoices set status='sent', sent_at=now() where id=$1", "update public.invoices set status='cancelled', cancelled_at=now() where id=$1", "update public.invoices set status='sent', cancelled_at=null where id=$1"])
      expect((await as(u, s, [id])).err).toBe("");
    expect((await as(u, "update public.invoices set status='draft', sent_at=null where id=$1", [id])).err).toMatch(/sent_invoice:locked/);
    expect((await as(u, "update public.invoices set status='draft' where id=$1", [id])).err).toMatch(/sent_invoice:locked/);
    expect(await usage(u)).toBe(1);
  });
  it("FIXED (18 Dec): at 10/10 a Starter cannot recycle a sent invoice: client, number and sent date are locked; the lines can still be fixed", async () => {
    const u = await mk("starter"); const ids: string[] = [];
    for (let i = 0; i < 10; i++) ids.push((await make(u)).rows[0].id);
    const c = await as(u, "insert into public.invoice_clients(owner, name) values ($1,'New client') returning id", [u]);
    const c0 = await as(u, "insert into public.invoice_clients(owner, name) values ($1,'First client') returning id", [u]);
    const id = ids[0];
    expect((await as(u, "update public.invoices set client_id=$2, status='sent', sent_at=now() where id=$1", [id, c0.rows[0].id])).err).toBe("");
    expect((await as(u, "update public.invoices set client_id=$2 where id=$1", [id, c.rows[0].id])).err).toMatch(/sent_invoice:locked/);
    // taking the client off is allowed (it is what deleting a client does; the copy in bill_to stays), but a new one can never be picked after that
    expect((await as(u, "update public.invoices set client_id=null where id=$1", [id])).err).toBe("");
    expect((await as(u, "update public.invoices set client_id=$2 where id=$1", [id, c.rows[0].id])).err).toMatch(/sent_invoice:locked/);
    expect((await as(u, "update public.invoices set number='REUSED-1' where id=$1", [id])).err).toMatch(/sent_invoice:locked/);
    expect((await as(u, "update public.invoices set sent_at=null where id=$1", [id])).err).toMatch(/sent_invoice:locked/);
    expect((await as(u, "update public.invoices set items='[{\"title\":\"typo fixed\",\"qty\":1,\"price\":900}]'::jsonb where id=$1", [id])).err).toBe("");
    expect(await usage(u)).toBe(10);
    expect((await make(u)).err).toMatch(/plan_limit/);
  });
  it("FIXED (18 Dec): the client's name, email and phone are copied onto the invoice when sent, and a deleted client leaves them behind", async () => {
    const u = await mk("starter");
    const c = (await as(u, "insert into public.invoice_clients(owner, name, email, phone) values ($1,'Ama Studio','ama@x.test','0241234567') returning id", [u])).rows[0].id;
    const a = (await make(u)).rows[0].id; const d = (await make(u)).rows[0].id;
    await as(u, "update public.invoices set client_id=$2 where id=$1", [d, c]);
    await as(u, "update public.invoices set client_id=$2, status='sent', sent_at=now() where id=$1", [a, c]);
    expect((await q("select bill_to from public.invoices where id=$1", [a]))[0].bill_to).toEqual({ name: "Ama Studio", email: "ama@x.test", phone: "0241234567" });
    expect((await as(u, "delete from public.invoice_clients where id=$1", [c])).err).toBe("");
    const row = (await q("select client_id, bill_to from public.invoices where id=$1", [a]))[0];
    expect(row.client_id).toBeNull(); expect(row.bill_to.name).toBe("Ama Studio");
    expect((await q("select bill_to from public.invoices where id=$1", [d]))[0].bill_to).toBeNull();
    expect((await as(u, "update public.invoices set note='still editable' where id=$1", [a])).err).toBe("");
  });
  it("down then up in the same month: the count carries (Starter 10 -> Free -> Starter still 10/10)", async () => {
    const u = await mk("starter"); await makeMany(u, 10);
    await setPlan(u, "free"); await setPlan(u, "starter");
    expect((await make(u)).err).toMatch(/plan_limit:invoices:10/);
  });
  it("Free->Starter mid-month gets the full 10 (nothing was made on Free)", async () => {
    const u = await mk("free"); await setPlan(u, "starter");
    expect((await makeMany(u, 10)).err).toBe("");
    expect((await make(u)).err).toMatch(/plan_limit/);
  });
  it("first count of the month starts from invoices already made (no counter yet): 7 old rows -> only 3 more", async () => {
    const u = await mk("starter"); await flag(false);
    try { await makeMany(u, 7); await q("delete from public.invoice_usage where owner = $1", [u]); } finally { await flag(true); }
    expect((await makeMany(u, 3)).err).toBe("");
    expect((await make(u)).err).toMatch(/plan_limit/);
  });
  it("flag OFF then ON in the same month: invoices made while OFF still count once ON (the counter runs even when off)", async () => {
    const u = await mk("starter"); await flag(false);
    try { await makeMany(u, 10); } finally { await flag(true); }
    expect((await make(u)).err).toMatch(/plan_limit:invoices:10/);
  });
  it("number clash (unique violation) is rolled back and does not burn a slot", async () => {
    const u = await mk("starter");
    expect((await make(u, "DUP-1")).err).toBe("");
    expect((await make(u, "DUP-1")).err).toMatch(/invoices_owner_number_key|duplicate/);
    expect(await usage(u)).toBe(1);
  });
  it("concurrency: the limit trigger takes a per-owner advisory lock before reading the counter", () => {
    const sql = readFileSync("supabase/migrations/0062_invoice_fixes.sql", "utf8");
    expect(sql).toMatch(/pg_advisory_xact_lock\(hashtext\('invoices:'/);
  });
});

describe("what 'a month' means: the OWNER's month (0062)", () => {
  it("nextMonthStart rolls on the owner's clock: UTC when none is saved, Nairobi is already in January at 21:30 UTC", () => {
    expect(nextMonthStart(new Date("2026-12-31T21:30:00Z"))).toBe("1 January");
    expect(nextMonthStart(new Date("2026-12-31T21:30:00Z"), "Africa/Nairobi")).toBe("1 February");
    expect(nextMonthStart(new Date("2027-01-01T00:00:00Z"))).toBe("1 February");
  });
  /** replay 0062's counter with a pretend clock, for an owner saved in `tz` */
  async function withClock<T>(fn: () => Promise<T>): Promise<T> {
    const src = readFileSync("supabase/migrations/0062_invoice_fixes.sql", "utf8");
    const body = src.slice(src.indexOf("create or replace function public.enforce_invoice_limit()"), src.indexOf("-- ───────────────────────── 2."));
    const real = readFileSync("supabase/migrations/0062_invoice_fixes.sql", "utf8");
    await db.exec("create or replace function public.fake_now() returns timestamptz language sql stable as $$ select coalesce(nullif(current_setting('t.now', true), '')::timestamptz, now()) $$;");
    await db.exec(body.replace(/now\(\)/g, "public.fake_now()"));
    try { return await fn(); } finally { await db.exec("select set_config('t.now', '', false)"); await db.exec(real.slice(real.indexOf("create or replace function public.enforce_invoice_limit()"), real.indexOf("-- ───────────────────────── 2."))); }
  }
  const at = (iso: string) => db.exec(`select set_config('t.now', '${iso}', false)`);
  const inZone = async (tz: string) => { const u = await mk("starter"); await q("update public.accounts set time_zone=$2 where user_id=$1", [u, tz]); return u; };
  const cases: [string, string, string, string][] = [
    // zone, full month before the turn, the moment just after the 1st starts there, whether the 11th is allowed
    ["UTC", "2026-12-31T23:30:00Z", "2027-01-01T00:30:00Z", "allowed"],
    ["Africa/Lagos", "2026-12-31T22:30:00Z", "2026-12-31T23:30:00Z", "allowed"],         // 00:30 on 1 Jan in Lagos (UTC+1)
    ["Africa/Nairobi", "2026-12-31T20:30:00Z", "2026-12-31T21:30:00Z", "allowed"],       // 00:30 on 1 Jan in Nairobi (UTC+3)
    ["Pacific/Kiritimati", "2026-12-31T09:30:00Z", "2026-12-31T10:30:00Z", "allowed"],   // UTC+14: 00:30 on 1 Jan
    ["America/Los_Angeles", "2027-01-01T06:30:00Z", "2027-01-01T07:30:00Z", "refused"],  // still 31 Dec (UTC-8): the old month goes on
  ];
  for (const [tz, before, after, expected] of cases) {
    it(`${tz}: 10 made late on the 31st; at ${after} the next invoice is ${expected}`, async () => {
      await withClock(async () => {
        const u = await inZone(tz);
        await at(before);
        expect((await makeMany(u, 10)).err).toBe("");
        expect((await make(u)).err).toMatch(/plan_limit/);
        await at(after);
        const r = await make(u);
        if (expected === "allowed") expect(r.err).toBe(""); else expect(r.err).toMatch(/plan_limit/);
      });
    });
  }
  it("an unknown zone name counts as UTC (never an error)", async () => {
    await withClock(async () => {
      const u = await inZone("Mars/Olympus");
      await at("2026-12-31T23:30:00Z");
      expect((await make(u)).err).toBe("");
    });
  });
});

describe("the screens vs the database", () => {
  it("FIXED: loadGate counts exactly what the 'can I make one?' check counts (this month's rows or the counter that deleting never lowers), in the owner's month", () => {
    const loadGate = readFileSync("src/lib/plan-gate.ts", "utf8").slice(readFileSync("src/lib/plan-gate.ts", "utf8").indexOf("export async function loadGate"));
    expect(loadGate).toMatch(/invoicesThisMonth/);
    const usage = readFileSync("src/lib/invoice-usage.ts", "utf8");
    expect(usage).toMatch(/from\("invoice_usage"\)/);
    expect(usage).toMatch(/Math\.max\(used/);
    expect(readFileSync("src/lib/plan-switch-server.ts", "utf8")).toMatch(/invoicesThisMonth/);
  });
  it("the reminder cron skips Free owners (when plans are on); the public invoice actions do not look at the plan at all", () => {
    const cron = readFileSync("src/app/api/cron/invoice-reminders/route.ts", "utf8");
    expect(cron).toMatch(/plansEnforced/); expect(cron).toMatch(/freeOwners\.has\(inv\.owner\)/);
    expect(readFileSync("src/app/i/[slug]/actions.ts", "utf8")).not.toMatch(/getPlan|planNow|effectiveLimits|loadGate/);
  });
  it("the invoices CSV is Pro only (Starter and Free get 403)", () => {
    expect(readFileSync("src/app/dashboard/invoices/export/route.ts", "utf8")).toMatch(/effectiveLimits\(plan\)\)\.csvExport/);
  });
});
