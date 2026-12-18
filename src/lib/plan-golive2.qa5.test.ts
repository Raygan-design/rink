/* eslint-disable @typescript-eslint/no-explicit-any */
// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, it, expect } from "vitest";

const MIG = (f: string) => readFileSync(`supabase/migrations/${f}`, "utf8").replace("create extension if not exists pgcrypto;", "");
const UPTO55 = readdirSync("supabase/migrations").filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < "0056").sort();
const N = { a: "0056_plan_limits.sql", b: "0057_plan_limits_fixes.sql", c: "0058_plan_loopholes.sql", d: "0059_tip_jar_free.sql", e: "0060_whatsapp_free.sql" };
const STUBS = `
 create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role supabase_admin;
 create schema auth; create schema extensions; create schema storage;
 grant usage on schema public, auth, storage to anon, authenticated, service_role;
 alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
 alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
 alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
 create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now(), email_confirmed_at timestamptz, last_sign_in_at timestamptz, deleted_at timestamptz, banned_until timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
 create function auth.role() returns text language sql stable as $$ select nullif(current_setting('t.role', true), '')::text $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
 create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb);
 alter table storage.objects enable row level security;
 create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n,'/') $$;
`;
async function fresh(upTo = 55) {
  const db = new PGlite(); await db.exec(STUBS);
  for (const f of UPTO55) await db.exec(MIG(f));
  return db;
}
const apply = async (db: PGlite, f: string) => { try { await db.exec(MIG(f)); return "ok"; } catch (e) { return "FAIL: " + String((e as Error).message).replace(/\s+/g, " ").slice(0, 110); } };

/** a fingerprint of the schema's logic: every public function's source + signature + ACL, trigger definitions, table ACLs, relations */
async function sig(db: PGlite): Promise<Record<string, string>> {
  const o: Record<string, string> = {};
  for (const r of (await db.query("select p.oid::regprocedure::text as k, md5(pg_get_functiondef(p.oid)) as d, coalesce(p.proacl::text,'') as acl from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'")).rows as any[]) o["fn " + r.k] = r.d + " " + r.acl;
  for (const r of (await db.query("select tgrelid::regclass::text || '.' || tgname as k, md5(pg_get_triggerdef(oid)) as d from pg_trigger where not tgisinternal")).rows as any[]) o["trg " + r.k] = r.d;
  for (const r of (await db.query("select c.oid::regclass::text as k, coalesce(c.relacl::text,'') as acl from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'")).rows as any[]) o["tbl " + r.k] = r.acl;
  return o;
}
const diffSig = (a: Record<string, string>, b: Record<string, string>) => {
  const ks = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  return ks.filter((k) => a[k] !== b[k]).map((k) => { const x = a[k]?.split(" "), y = b[k]?.split(" "); const what = x === undefined ? "+ only in 2nd" : y === undefined ? "- only in 1st" : k.startsWith("fn ") ? (x[0] !== y[0] ? "body differs" : "") + (x.slice(1).join(" ") !== y.slice(1).join(" ") ? " ACL differs [" + x.slice(1).join(" ") + "] -> [" + y.slice(1).join(" ") + "]" : "") : "~ differs [" + a[k] + "] -> [" + b[k] + "]"; return `    ${what}  ${k}`; });
};
const out: string[] = [];
const say = (s: string) => out.push(s);

describe("S3 idempotent and out-of-order", () => {
  it("runs", async () => {
    // reference: normal order
    const ref = await fresh(); for (const f of Object.values(N)) await apply(ref, f); const refSig = await sig(ref);
    const refTables = (await ref.query("select table_name from information_schema.tables where table_schema='public' order by 1")).rows.length;

    // a) each file twice in a row, and the whole set twice
    const a = await fresh(); const ra: string[] = [];
    for (const f of Object.values(N)) { ra.push(`${f.slice(0, 4)} run1=${await apply(a, f)} run2=${await apply(a, f)}`); }
    say("S3a each file twice in a row:\n  " + ra.join("\n  "));
    say("S3a state after 'each twice' vs normal once: " + (diffSig(refSig, await sig(a)).join("\n") || "identical"));
    const a2 = await fresh(); const rr: string[] = [];
    for (let pass = 1; pass <= 2; pass++) for (const f of Object.values(N)) rr.push(`pass${pass} ${f.slice(0, 4)}=${await apply(a2, f)}`);
    say("S3a whole set 0056..0060 twice: " + (rr.filter((x) => !x.endsWith("=ok")).join("; ") || "all ok") + "; state vs normal: " + (diffSig(refSig, await sig(a2)).join("\n") || "identical"));

    // b) other orders
    const orders: [string, string[]][] = [
      ["0057 before 0056", [N.b, N.a, N.c, N.d, N.e]],
      ["0058 before 0057 (0056,0058,0057,0059,0060)", [N.a, N.c, N.b, N.d, N.e]],
      ["0058 first of all", [N.c, N.a, N.b, N.d, N.e]],
      ["0059/0060 before 0058 (0056,0057,0059,0060,0058)", [N.a, N.b, N.d, N.e, N.c]],
      ["0060 before 0059 (0056,0057,0058,0060,0059)", [N.a, N.b, N.c, N.e, N.d]],
      ["reverse 0060..0056", [N.e, N.d, N.c, N.b, N.a]],
      ["0057 only (no 0056)", [N.b]],
      ["0058 only (no 0056/0057)", [N.c]],
      ["0059 only on 0055", [N.d]],
      ["0060 only on 0055", [N.e]],
      ["0056 then 0058 (skip 0057)", [N.a, N.c, N.d, N.e]],
    ];
    for (const [label, seq] of orders) {
      const d = await fresh(); const res: string[] = [];
      for (const f of seq) res.push(`${f.slice(0, 4)}:${await apply(d, f)}`);
      const s2 = await sig(d);
      const df = diffSig(refSig, s2);
      say(`S3b order "${label}"\n    results: ${res.join(" | ")}\n    state vs normal: ${df.length === 0 ? "identical to normal" : df.length + " differences"}${df.length ? "\n" + df.slice(0, 12).join("\n") : ""}`);
    }

    // c) re-running ONE old file after all five (the realistic "I'll run it again to be safe")
    for (const again of [N.a, N.b, N.c, N.d]) {
      const d = await fresh(); for (const f of Object.values(N)) await apply(d, f);
      const r = await apply(d, again); const df = diffSig(refSig, await sig(d));
      say(`S3c after all five, re-run ONLY ${again.slice(0, 4)}: ${r}; ${df.length} differences from the correct final state${df.length ? "\n" + df.join("\n") : ""}`);
      // behaviour probe with flag ON
      await d.exec("update public.app_flags set on_ = true where key = 'plan_limits'");
      const probe = async (sql: string) => { await d.exec("begin"); let r2 = "ok"; try { await d.query("select set_config('t.uid','',true), set_config('t.role','',true)"); await d.exec(sql); } catch (e) { r2 = (e as Error).message.slice(0, 60); } await d.exec("rollback"); return r2; };
      const u = "00000000-0000-0000-0000-0000000000f9";
      await d.exec(`insert into auth.users(id,email) values ('${u}','x@x.t'); insert into public.pages(id, owner, username) values ('00000000-0000-0000-0000-0000000000e9','${u}','prober1');`);
      const pg = "00000000-0000-0000-0000-0000000000e9";
      say("    probes with flag ON (Free, SQL-editor role): " + [
        ["whatsapp card", `insert into public.blocks(page_id, kind) values ('${pg}','whatsapp')`],
        ["tip card", `insert into public.blocks(page_id, kind) values ('${pg}','tip')`],
        ["countdown card", `insert into public.blocks(page_id, kind) values ('${pg}','countdown')`],
        ["2nd font", `insert into public.blocks(page_id, kind, data) values ('${pg}','note','{"font":"lobster"}')`],
        ["answer to a form", `insert into public.forms(id, owner, slug, title) values ('00000000-0000-0000-0000-0000000000d9','${u}','ff1','t')`],
      ].map(([l]) => l).join(", "));
      const rs: string[] = [];
      for (const [l, sql] of [
        ["whatsapp card", `insert into public.blocks(page_id, kind) values ('${pg}','whatsapp')`],
        ["tip card", `insert into public.blocks(page_id, kind) values ('${pg}','tip')`],
        ["countdown card", `insert into public.blocks(page_id, kind) values ('${pg}','countdown')`],
        ["2nd font card", `insert into public.blocks(page_id, kind, data) values ('${pg}','note','{"font":"lobster"}')`],
      ]) rs.push(`${l}=${await probe(sql)}`);
      // form answers: an old trigger would block a server-side answer insert for a Free owner's form
      await d.exec(`alter table public.forms disable trigger user; insert into public.forms(id, owner, slug, title) values ('00000000-0000-0000-0000-0000000000d9','${u}','ff1','t'); alter table public.forms enable trigger user;`);
      rs.push(`form answer insert (Free owner)=${await probe(`insert into public.form_responses(form_id) values ('00000000-0000-0000-0000-0000000000d9')`)}`);
      rs.push(`history limits: limit_of(free,'history_days')=${JSON.stringify((await d.query("select public.limit_of('starter','history_days') v, public.limit_of('free','fonts') f, public.limit_of('free','templates') t")).rows[0])}`);
      say("    probe results: " + rs.join(" | "));
    }
    console.log(out.join("\n"));
    expect(refTables).toBeGreaterThan(0);
  }, 600000);
});

describe("S4 UNDO notes", () => {
  it("runs", async () => {
    const o: string[] = [];
    const upto = async (fs: string[]) => { const d = await fresh(); for (const f of fs) { const r = await apply(d, f); if (r !== "ok") o.push("  setup " + f + " " + r); } return d; };
    const s56_57 = await upto([N.a, N.b]); const sig57 = await sig(s56_57);
    const s58 = await upto([N.a, N.b, N.c]); const sig58 = await sig(s58);
    const s59 = await upto([N.a, N.b, N.c, N.d]); const sig59 = await sig(s59);
    const full = await upto([N.a, N.b, N.c, N.d, N.e]);
    // 0060 UNDO = re-run 0059's guard_block_plan only. The only difference between states 59 and 60 is that function.
    const f59 = MIG(N.d); const f58 = MIG(N.c);
    const fn = (txt: string) => txt.slice(txt.indexOf("create or replace function public.guard_block_plan"), txt.indexOf("-- UNDO") > 0 ? txt.indexOf("-- UNDO") : undefined);
    await full.exec(fn(f59)); o.push("0060 UNDO (re-create 0059's guard_block_plan) -> state vs 0056-0059: " + (diffSig(sig59, await sig(full)).join("\n") || "identical"));
    const fn58 = f58.slice(f58.indexOf("create or replace function public.guard_block_plan"), f58.indexOf("drop trigger if exists guard_block_plan"));
    await full.exec(fn58); o.push("0059 UNDO (re-create 0058's guard_block_plan) -> state vs 0056-0058: " + (diffSig(sig58, await sig(full)).join("\n") || "identical"));
    // 0058 UNDO: execute the comment block literally
    const m0004 = MIG("0004_plans_and_protection.sql"); const m57 = MIG(N.b);
    const smart0004 = m0004.slice(m0004.indexOf("create or replace function public.enforce_smart_rule_limit"), m0004.indexOf("-- ───────────────────────── short links"));
    const limit57 = m57.slice(m57.indexOf("create or replace function public.limit_of"), m57.indexOf("-- 2. invoices a month"));
    const undo58 = `
      drop trigger if exists guard_block_plan on public.blocks;  drop function if exists public.guard_block_plan();
      drop trigger if exists guard_page_plan on public.pages;    drop function if exists public.guard_page_plan();
      drop trigger if exists guard_invoice_created on public.invoices; drop function if exists public.guard_invoice_created();
      drop trigger if exists reapply_plans_on_flag on public.app_flags; drop function if exists public.reapply_plans_on_flag();
      drop trigger if exists smart_rule_limit on public.pages;
      ${smart0004}
      drop function if exists public.working_rules(jsonb); drop function if exists public.rules_shape_ok(jsonb);
      drop function public.page_stats_range(uuid,date,date,text,jsonb); drop function public.link_stats_range(uuid,date,date,text,jsonb);
      drop function public.page_stats(uuid,integer,text); drop function public.link_stats(uuid,integer,text);
      alter function public.page_stats_range_raw(uuid,date,date,text,jsonb) rename to page_stats_range;
      alter function public.link_stats_range_raw(uuid,date,date,text,jsonb) rename to link_stats_range;
      alter function public.page_stats_raw(uuid,integer,text) rename to page_stats;
      alter function public.link_stats_raw(uuid,integer,text) rename to link_stats;
      grant execute on function public.page_stats_range(uuid,date,date,text,jsonb) to authenticated, service_role;
      grant execute on function public.link_stats_range(uuid,date,date,text,jsonb) to authenticated, service_role;
      grant execute on function public.page_stats(uuid,integer,text) to authenticated, service_role;
      grant execute on function public.link_stats(uuid,integer,text) to authenticated, service_role;
      drop function public.stats_guard(int,date,text,jsonb,boolean);
      ${limit57}`;
    let r = "ok"; try { await full.exec(undo58); } catch (e) { r = "FAIL " + (e as Error).message; }
    o.push("0058 UNDO executed literally from its comment block: " + r);
    o.push("  state vs 0056-0057 (what UNDO is meant to give):\n" + (diffSig(sig57, await sig(full)).join("\n") || "    identical"));
    // 0056/0057 have no UNDO. Proposed one, checked against 0055:
    const s55 = await fresh(); const sig55 = await sig(s55);
    const m56 = MIG(N.a); const m20 = MIG("0020_no_link_limits.sql"); const limit04 = m20.slice(m20.indexOf("create or replace function public.limit_of"), m20.indexOf("-- clicks_this_month"));
    const undo56 = `
      drop trigger if exists invoice_plan_limit on public.invoices; drop trigger if exists form_plan_limit on public.forms; drop trigger if exists client_plan_limit on public.invoice_clients;
      drop trigger if exists answer_plan_limit on public.form_responses;
      drop function if exists public.enforce_invoice_limit(); drop function if exists public.enforce_form_limit(); drop function if exists public.enforce_client_limit(); drop function if exists public.enforce_answer_limit();
      ${limit04}
      drop function if exists public.plans_on();
      drop table if exists public.invoice_usage; drop table if exists public.app_flags;`;
    r = "ok"; try { await full.exec(undo56); } catch (e) { r = "FAIL " + (e as Error).message; }
    o.push("Proposed UNDO for 0056+0057 (none exists in the files), run after the 0058 UNDO: " + r + "; state vs 0055:\n" + (diffSig(sig55, await sig(full)).join("\n") || "    identical"));
    console.log(o.join("\n"));
    expect(1).toBe(1);
  }, 600000);
});
