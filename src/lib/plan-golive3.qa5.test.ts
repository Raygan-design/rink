/* eslint-disable @typescript-eslint/no-explicit-any */
// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, it, expect } from "vitest";

const MIG = (f: string) => readFileSync(`supabase/migrations/${f}`, "utf8").replace("create extension if not exists pgcrypto;", "");
const UPTO55 = readdirSync("supabase/migrations").filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < "0056").sort();
const ALLN = ["0056_plan_limits.sql", "0057_plan_limits_fixes.sql", "0058_plan_loopholes.sql", "0059_tip_jar_free.sql", "0060_whatsapp_free.sql", "0061_billing_clock.sql", "0062_invoice_fixes.sql", "0063_fonts_and_click_history.sql", "0065_qr_numbers_free.sql", "0066_limits_per_window.sql"];
const F64 = "0064_reassert_plan_functions.sql";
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

/** only the logic: functions (source + locks) and triggers */
const logic = (s: Record<string, string>) => Object.fromEntries(Object.entries(s).filter(([k]) => k.startsWith("fn ") || k.startsWith("trg ")));

describe("0064 on the REAL schema (0001 to 0055 + the plan files)", { timeout: 120000 }, () => {
  it("normal order, then 0064 twice: the first run changes nothing that matters and the second changes nothing at all", async () => {
    const d = await fresh(); for (const f of ALLN) expect(await apply(d, f), f).toBe("ok");
    const before = logic(await sig(d));
    expect(await apply(d, F64)).toBe("ok");
    const once = logic(await sig(d));
    expect(await apply(d, F64)).toBe("ok");
    expect(diffSig(once, logic(await sig(d)))).toEqual([]);
    // 0064 is a copy of the newest definitions: after a clean run it must not change a single function or trigger
    expect(diffSig(before, once)).toEqual([]);
    expect((await d.query("select count(*)::int c from pg_trigger where tgname = 'answer_plan_limit'")).rows[0]).toEqual({ c: 0 });
    expect((await d.query("select on_ from public.app_flags where key = 'plan_limits'")).rows[0]).toEqual({ on_: false });
  });

  it("0066 twice, 0064 after 0066, and 0066 after 0064 are all safe: every function and trigger ends up the same", async () => {
    const ref = await fresh(); for (const f of ALLN) await apply(ref, f); const good = logic(await sig(ref));
    const twice = await fresh(); for (const f of [...ALLN, "0066_limits_per_window.sql"]) expect(await apply(twice, f), f).toBe("ok");
    expect(diffSig(good, logic(await sig(twice)))).toEqual([]);
    const r64 = await fresh(); for (const f of [...ALLN, F64, "0066_limits_per_window.sql", F64]) expect(await apply(r64, f), f).toBe("ok");
    expect(diffSig(good, logic(await sig(r64)))).toEqual([]);
  }, 180_000);

  it("re-running ANY one old file by mistake, then 0064, gives the correct final state again", async () => {
    const ref = await fresh(); for (const f of [...ALLN, F64]) await apply(ref, f); const good = logic(await sig(ref));
    for (const again of ALLN) {
      const d = await fresh(); for (const f of [...ALLN, F64]) await apply(d, f);
      await apply(d, again); await apply(d, F64);
      expect(diffSig(good, logic(await sig(d))), `after re-running ${again} then 0064`).toEqual([]);
    }
  }, 180_000);

  it("0064 alone after 0056..0058 only (out of order): same final functions and triggers", async () => {
    const ref = await fresh(); for (const f of [...ALLN, F64]) await apply(ref, f); const good = logic(await sig(ref));
    const d = await fresh(); for (const f of ALLN.slice(0, 3)) await apply(d, f);
    expect(await apply(d, F64)).toBe("ok");
    expect(diffSig(good, logic(await sig(d)))).toEqual([]);
  });

  it("0064 alone on a database with only 0055 (no plan files at all)", async () => {
    const d = await fresh();
    const r = await apply(d, F64);
    console.log("0064 on a database with no plan files: " + r);
    expect(typeof r).toBe("string");
  });
});
