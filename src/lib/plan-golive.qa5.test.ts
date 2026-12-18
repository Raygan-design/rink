/* eslint-disable @typescript-eslint/no-explicit-any */
// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, it, expect, beforeAll } from "vitest";

/**
 * QA5: going live + legacy users. Builds the database as live is today (real migrations 0001..0055, only the pgcrypto
 * line removed because pg-lite has no pgcrypto; Supabase's auth/storage replaced by small stubs), seeds legacy users, then
 * applies 0056..0060 and replays the same browser calls as each user (real roles + real RLS), flag off/on/off.
 */
const MIG = (f: string) => readFileSync(`supabase/migrations/${f}`, "utf8").replace("create extension if not exists pgcrypto;", "");
const ALL = readdirSync("supabase/migrations").filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const UPTO55 = ALL.filter((f) => f < "0056");
const NEW = ["0056_plan_limits.sql", "0057_plan_limits_fixes.sql", "0058_plan_loopholes.sql", "0059_tip_jar_free.sql", "0060_whatsapp_free.sql"];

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
const U: Record<string, string> = {
  F1: "00000000-0000-0000-0000-0000000000f1", // Free, heavy legacy data
  F3: "00000000-0000-0000-0000-0000000000f3", // Free, was Starter (downgraded) with 3 smart rules, 12 invoices, 6 forms
  F2: "00000000-0000-0000-0000-0000000000f2", // Free, brand new, empty page
  S1: "00000000-0000-0000-0000-0000000000a1", // Starter, heavy
  P1: "00000000-0000-0000-0000-0000000000b1", // Pro, heavy
  ST: "00000000-0000-0000-0000-0000000000c1", // old 'studio' plan value
};
const PG: Record<string, string> = {};
const log: string[] = [];
const say = (s: string) => { log.push(s); };

/** run one statement as a role inside a transaction; commit or roll back. Returns "ok" or the error text. */
async function run(who: string | null, sql: string, params: unknown[] = [], opt: { commit?: boolean; role?: "authenticated" | "service_role" | "editor" } = {}): Promise<{ r: string; rows: any[] }> {
  const role = opt.role ?? (who ? "authenticated" : "editor");
  await db.exec("begin");
  let r = "ok"; let rows: any[] = [];
  try {
    await db.query("select set_config('t.uid', $1, true), set_config('t.role', $2, true)", [who ? U[who] : "", role === "editor" ? "" : role]);
    if (role !== "editor") await db.exec(`set local role ${role}`);
    rows = (await db.query(sql, params)).rows as any[];
  } catch (e) { r = String((e as Error).message); }
  try { await db.exec(opt.commit && r === "ok" ? "commit" : "rollback"); } catch { await db.exec("rollback"); }
  await db.exec("reset role");
  return { r, rows };
}
const flag = async (on: boolean) => { const x = await run(null, "update public.app_flags set on_ = $1 where key = 'plan_limits'", [on], { commit: true, role: "service_role" }); if (x.r !== "ok") throw new Error(x.r); };
const q = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows as any[];

async function seed() {
  for (const [k, id] of Object.entries(U)) {
    await db.query("insert into auth.users(id, email) values ($1, $2)", [id, `${k}@x.test`]);
    PG[k] = (await q("insert into public.pages(owner, username, theme) values ($1, $2, $3::jsonb) returning id", [id, `user_${k.toLowerCase()}`, JSON.stringify({ font: k === "F2" ? "inter" : "space-grotesk", bgMode: "solid", bg: "#FFE9E3" })]))[0].id;
  }
  await db.query("update public.accounts set plan = 'starter' where user_id = $1", [U.S1]);
  await db.query("update public.accounts set plan = 'pro' where user_id = $1", [U.P1]);
  await db.query("update public.accounts set plan = 'studio' where user_id = $1", [U.ST]);
  const cards = ["link", "heading", "note", "now", "countdown", "whatsapp", "tip", "map", "video", "music", "photo", "form"];
  for (const k of ["F1", "F3", "S1", "P1", "ST"]) {
    const fonts = [null, "playfair", "fraunces", "poppins", "dm-sans"];
    let i = 0;
    for (const c of cards) await db.query("insert into public.blocks(page_id, kind, data, position) values ($1, $2, $3::jsonb, $4)", [PG[k], c, JSON.stringify(fonts[i % 5] ? { font: fonts[i % 5], title: c } : { title: c }), i++]);
    await db.query("update public.pages set theme = theme || '{\"bgMode\":\"image\",\"bgImage\":\"https://x/y.jpg\"}'::jsonb, billing = $2::jsonb where id = $1", [PG[k], JSON.stringify({ templates: Array.from({ length: 5 }, (_, n) => ({ id: "t" + n, name: "T" + n })), pay: [] })]);
    // many clients, forms, invoices (this month and earlier months)
    for (let n = 0; n < 15; n++) await db.query("insert into public.invoice_clients(owner, name) values ($1, $2)", [U[k], "Client " + n]);
    for (let n = 0; n < 8; n++) await db.query("insert into public.forms(owner, slug, title) values ($1, $2, 'F')", [U[k], `form-${k.toLowerCase()}-${n}`]);
    for (let n = 0; n < 25; n++) await db.query("insert into public.invoices(owner, number, slug, created_at) values ($1, $2, $3, $4)", [U[k], "INV" + n, `inv-${k.toLowerCase()}-${n}`, n < 14 ? new Date().toISOString() : new Date(Date.now() - (n - 10) * 20 * 86400000).toISOString()]);
  }
  await db.query("update public.pages set smart_rules = $2::jsonb where id = $1", [PG.F1, JSON.stringify([{ id: "a", enabled: true, when: [], then: [] }])]);
  await db.query("update public.pages set smart_rules = $2::jsonb where id = $1", [PG.S1, JSON.stringify([1, 2, 3].map((n) => ({ id: "r" + n, enabled: true, when: [], then: [] })))]);
  await db.query("update public.pages set smart_rules = $2::jsonb where id = $1", [PG.P1, JSON.stringify([1, 2, 3, 4, 5].map((n) => ({ id: "r" + n, enabled: true, when: [], then: [] })))]);
  // F3: made 3 rules on Starter, then dropped to Free (before the old trigger could stop it: plan changed directly)
  await db.query("update public.accounts set plan = 'starter' where user_id = $1", [U.F3]);
  await db.query("update public.pages set smart_rules = $2::jsonb where id = $1", [PG.F3, JSON.stringify([1, 2, 3].map((n) => ({ id: "r" + n, enabled: true, when: [], then: [] })))]);
  await db.query("update public.accounts set plan = 'free' where user_id = $1", [U.F3]);
  // a link and some clicks/views for stats
  for (const k of Object.keys(U)) {
    const l = (await q("insert into public.links(owner, slug, destination) values ($1, $2, 'https://a.test') returning id", [U[k], "l" + k.toLowerCase()]))[0].id;
    await db.query("insert into public.clicks(link_id, ts) values ($1, now() - interval '3 days'), ($1, now() - interval '40 days')", [l]);
    await db.query("insert into public.page_views(page_id, ts) values ($1, now() - interval '3 days'), ($1, now() - interval '40 days')", [PG[k]]);
  }
}

const today = () => new Date().toISOString().slice(0, 10);
const dAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

/** every browser/editor call a legacy user makes today. Each is rolled back, so they never affect one another. */
type Op = { name: string; who: string[]; sql: (u: string) => [string, unknown[]] };
const ops: Op[] = [];
const op = (name: string, who: string[], sql: (u: string) => [string, unknown[]]) => ops.push({ name, who, sql });
const ALLU = Object.keys(U);
for (const kind of ["link", "heading", "note", "now", "countdown", "whatsapp", "tip", "map", "video", "music", "photo", "form"])
  op(`add card ${kind}`, ALLU, (u) => ["insert into public.blocks(page_id, kind, data) values ($1, $2, '{}')", [PG[u], kind]]);
op("add card note with NEW font lobster", ALLU, (u) => ["insert into public.blocks(page_id, kind, data) values ($1, 'note', '{\"font\":\"lobster\"}')", [PG[u]]]);
op("edit existing countdown card text (kind same)", ALLU, (u) => ["update public.blocks set data = data || '{\"title\":\"edited\"}' where page_id = $1 and kind = 'countdown'", [PG[u]]]);
op("edit existing form card", ALLU, (u) => ["update public.blocks set data = data || '{\"title\":\"edited\"}' where page_id = $1 and kind = 'form'", [PG[u]]]);
op("edit existing tip + whatsapp cards", ALLU, (u) => ["update public.blocks set data = data || '{\"title\":\"edited\"}' where page_id = $1 and kind in ('tip','whatsapp')", [PG[u]]]);
op("EDIT every card at once (reorder/visible toggle, like a save)", ALLU, (u) => ["update public.blocks set position = position + 1, data = data || '{\"x\":1}' where page_id = $1", [PG[u]]]);
op("re-save every card with its own data unchanged (editor 'save all')", ALLU, (u) => ["update public.blocks set data = data where page_id = $1", [PG[u]]]);
op("change an existing card's data font to a 5th font", ALLU, (u) => ["update public.blocks set data = data || '{\"font\":\"lobster\"}' where id = (select id from public.blocks where page_id = $1 and kind = 'note' limit 1)", [PG[u]]]);
op("change an existing card font to a font already on the page", ALLU, (u) => ["update public.blocks set data = data || '{\"font\":\"playfair\"}' where id = (select id from public.blocks where page_id = $1 and kind = 'note' limit 1)", [PG[u]]]);
op("page design save: change colours only", ALLU, (u) => ["update public.pages set theme = theme || '{\"bg\":\"#000000\",\"radius\":8}' where id = $1", [PG[u]]]);
op("page design save: re-send the same theme", ALLU, (u) => ["update public.pages set theme = theme where id = $1", [PG[u]]]);
op("page design save: keep font, set bgMode image again", ALLU, (u) => ["update public.pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [PG[u]]]);
op("page design save: set font to inter (a NEW font to the page)", ALLU, (u) => ["update public.pages set theme = theme || '{\"font\":\"inter\"}' where id = $1", [PG[u]]]);
op("page design save: switch bg solid then image (two steps)", ALLU, (u) => ["update public.pages set theme = theme || '{\"bgMode\":\"solid\"}' where id = $1; update public.pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [PG[u]]]);
op("page: update display_name/bio (not theme)", ALLU, (u) => ["update public.pages set display_name = 'Hi', bio = 'x' where id = $1", [PG[u]]]);
op("add 1 more smart rule (enabled)", ALLU, (u) => ["update public.pages set smart_rules = smart_rules || '[{\"id\":\"new\",\"enabled\":true,\"when\":[],\"then\":[]}]'::jsonb where id = $1", [PG[u]]]);
op("edit an existing smart rule (same count)", ALLU, (u) => ["update public.pages set smart_rules = (select coalesce(jsonb_agg(e || '{\"label\":\"z\"}'::jsonb), '[]') from jsonb_array_elements(smart_rules) e) where id = $1", [PG[u]]]);
op("switch an existing smart rule OFF", ALLU, (u) => ["update public.pages set smart_rules = (select coalesce(jsonb_agg(e || '{\"enabled\":false}'::jsonb), '[]') from jsonb_array_elements(smart_rules) e) where id = $1", [PG[u]]]);
op("delete all smart rules", ALLU, (u) => ["update public.pages set smart_rules = '[]' where id = $1", [PG[u]]]);
op("save smart rules with a rule lacking 'enabled' (old shape)", ALLU, (u) => ["update public.pages set smart_rules = '[{\"id\":\"o\",\"when\":[],\"then\":[]}]' where id = $1", [PG[u]]]);
op("add invoice", ALLU, (u) => ["insert into public.invoices(owner, number, slug) values ($1, 'NEW1', $2)", [U[u], "new-inv-" + u.toLowerCase()]]);
op("edit existing invoice (status/note)", ALLU, (u) => ["update public.invoices set status = 'sent', note = 'x', sent_at = now() where id = (select id from public.invoices where owner = $1 order by created_at desc limit 1)", [U[u]]]);
op("edit existing invoice (bump views, like public open)", ALLU, (u) => ["update public.invoices set views = views + 1 where owner = $1", [U[u]]]);
op("change invoice created_at (backdating)", ALLU, (u) => ["update public.invoices set created_at = created_at - interval '40 days' where id = (select id from public.invoices where owner = $1 order by created_at desc limit 1)", [U[u]]]);
op("delete an invoice", ALLU, (u) => ["delete from public.invoices where id = (select id from public.invoices where owner = $1 limit 1)", [U[u]]]);
op("add client", ALLU, (u) => ["insert into public.invoice_clients(owner, name) values ($1, 'New')", [U[u]]]);
op("edit existing client", ALLU, (u) => ["update public.invoice_clients set name = 'Renamed' where owner = $1", [U[u]]]);
op("add form", ALLU, (u) => ["insert into public.forms(owner, slug, title) values ($1, $2, 'N')", [U[u], "new-form-" + u.toLowerCase()]]);
op("edit existing form", ALLU, (u) => ["update public.forms set title = 'Edited', status = 'closed' where owner = $1", [U[u]]]);
op("billing: save with 5 templates unchanged + pay edit", ALLU, (u) => ["update public.pages set billing = billing || '{\"pay\":[{\"id\":\"p\"}]}' where id = $1", [PG[u]]]);
op("billing: add a 6th template", ALLU, (u) => ["update public.pages set billing = jsonb_set(billing, '{templates}', billing->'templates' || '[{\"id\":\"n\"}]'::jsonb) where id = $1", [PG[u]]]);
op("billing: delete a template (5 -> 4)", ALLU, (u) => ["update public.pages set billing = jsonb_set(billing, '{templates}', (billing->'templates') - 0) where id = $1", [PG[u]]]);
op("short link: create (tagged, no password)", ALLU, (u) => ["insert into public.links(owner, slug, destination) values ($1, $2, 'https://b.test')", [U[u], "x" + u.toLowerCase() + "1"]]);
op("stats: page_stats 7 days", ALLU, (u) => ["select public.page_stats($1, 7, 'UTC')", [PG[u]]]);
op("stats: page_stats 30 days", ALLU, (u) => ["select public.page_stats($1, 30, 'UTC')", [PG[u]]]);
op("stats: page_stats 90 days", ALLU, (u) => ["select public.page_stats($1, 90, 'UTC')", [PG[u]]]);
op("stats: page_stats_range last 7 days", ALLU, (u) => ["select public.page_stats_range($1, $2::date, $3::date, 'UTC', '{}'::jsonb)", [PG[u], dAgo(6), today()]]);
op("stats: page_stats_range last 30 days", ALLU, (u) => ["select public.page_stats_range($1, $2::date, $3::date, 'UTC', '{}'::jsonb)", [PG[u], dAgo(29), today()]]);
op("stats: page_stats_range last 365 days", ALLU, (u) => ["select public.page_stats_range($1, $2::date, $3::date, 'UTC', '{}'::jsonb)", [PG[u], dAgo(364), today()]]);
op("stats: page_stats_range 7d WITH a filter (country)", ALLU, (u) => ["select public.page_stats_range($1, $2::date, $3::date, 'UTC', '{\"country\":\"GH\"}'::jsonb)", [PG[u], dAgo(6), today()]]);
op("stats: link_stats 30 days", ALLU, (u) => ["select public.link_stats((select id from public.links where owner = $1 limit 1), 30, 'UTC')", [U[u]]]);
op("read: raw clicks of own links (all time)", ALLU, (u) => ["select count(*) from public.clicks", []]);
op("read: accounts.plan", ALLU, () => ["select plan from public.accounts", []]);

async function snapshot(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const o of ops) for (const u of o.who) { const [s, p] = o.sql(u); const x = await run(u, s, p); out[`${o.name} :: ${u}`] = x.r === "ok" ? "ok" : x.r.replace(/\s+/g, " ").slice(0, 70); }
  return out;
}
const diff = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).filter((k) => a[k] !== b[k]).map((k) => `  ${k}\n      was: ${a[k]}\n      now: ${b[k]}`);

let snapLive: Record<string, string>, snapOff: Record<string, string>, snapOn: Record<string, string>, snapOff2: Record<string, string>;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  for (const f of UPTO55) await db.exec(MIG(f));
  await seed();
}, 120000);

describe("S1 as live today, then 0056..0060 flag OFF", () => {
  it("snapshot before", async () => {
    snapLive = await snapshot();
    const bad = Object.entries(snapLive).filter(([, v]) => v !== "ok");
    say("=== S1 BEFORE (live today, 0001..0055): ops that already fail on live today ===\n" + bad.map(([k, v]) => `  ${k} -> ${v}`).join("\n"));
    say("flag table present before? " + (await q("select to_regclass('public.app_flags') is not null as t"))[0].t);
  }, 300000);
  it("apply 0056..0060 with flag off and replay", async () => {
    const before = {
      invoices: (await q("select count(*)::int c from public.invoices"))[0].c, blocks: (await q("select count(*)::int c from public.blocks"))[0].c,
      forms: (await q("select count(*)::int c from public.forms"))[0].c, clients: (await q("select count(*)::int c from public.invoice_clients"))[0].c,
      pages: JSON.stringify(await q("select id, theme, billing, smart_rules from public.pages order by id")), plans: JSON.stringify(await q("select user_id, plan from public.accounts order by user_id")),
    };
    for (const f of NEW) { try { await db.exec(MIG(f)); say("applied " + f); } catch (e) { say("FAILED " + f + ": " + (e as Error).message); throw e; } }
    const after = {
      invoices: (await q("select count(*)::int c from public.invoices"))[0].c, blocks: (await q("select count(*)::int c from public.blocks"))[0].c,
      forms: (await q("select count(*)::int c from public.forms"))[0].c, clients: (await q("select count(*)::int c from public.invoice_clients"))[0].c,
      pages: JSON.stringify(await q("select id, theme, billing, smart_rules from public.pages order by id")), plans: JSON.stringify(await q("select user_id, plan from public.accounts order by user_id")),
    };
    say("S1 data unchanged by migrations (counts, pages jsonb, plans): " + (JSON.stringify(before) === JSON.stringify(after)));
    say("flag value after migrations: " + JSON.stringify(await q("select * from public.app_flags")));
    say("invoice_usage rows after migrations (should be 0 until someone makes an invoice): " + (await q("select count(*)::int c from public.invoice_usage"))[0].c);
    snapOff = await snapshot();
    const d = diff(snapLive, snapOff);
    say("=== S1 DIFF live-today vs after 0056-0060 flag OFF (" + d.length + " differences) ===\n" + (d.join("\n") || "  none"));
  }, 300000);
});

describe("S2 flag ON", () => {
  it("flip on and replay", async () => {
    const pre = JSON.stringify(await q("select id, smart_rules from public.pages order by id"));
    await flag(true);
    const post = await q("select p.id, p.smart_rules, a.plan from public.pages p join public.accounts a on a.user_id = p.owner order by p.id");
    say("smart rules after flag ON (paused_by_plan applied by reapply trigger): " + post.map((r) => `${r.plan}:${(r.smart_rules as any[]).map((x) => (x.paused_by_plan ? "P" : x.enabled ? "on" : "off")).join(",")}`).join(" | "));
    snapOn = await snapshot();
    const d = diff(snapOff, snapOn);
    say("=== S2 DIFF flag OFF vs flag ON (" + d.length + ") ===\n" + d.join("\n"));
    expect(pre).toBeTruthy();
  }, 300000);
});

describe("S4 flag back OFF", () => {
  it("flip off and replay", async () => {
    await flag(false);
    const post = await q("select p.id, p.smart_rules, a.plan from public.pages p join public.accounts a on a.user_id = p.owner order by p.id");
    say("smart rules after flag back OFF: " + post.map((r) => `${r.plan}:${(r.smart_rules as any[]).map((x) => (x.paused_by_plan ? "P" : x.enabled ? "on" : "off")).join(",")}`).join(" | "));
    snapOff2 = await snapshot();
    const d = diff(snapOff, snapOff2);
    say("=== S4 DIFF first-OFF vs OFF-after-ON (" + d.length + ") ===\n" + (d.join("\n") || "  none"));
    const orig = JSON.stringify(await q("select p.id, p.smart_rules from public.pages p order by p.id"));
    say("(smart rules JSON text after the on/off round trip is in the line above)");
    expect(orig).toBeTruthy();
    const names = [...new Set(Object.keys(snapOn).map((k) => k.split(" :: ")[0]))];
    const cell = (v: string | undefined) => (v === "ok" ? "ok" : v ? "XX" : "--");
    say("=== MATRIX  live | off | ON | off2  per user (" + ALLU.join(",") + ") ===");
    for (const n of names) say(n.padEnd(66) + ALLU.map((u) => [snapLive, snapOff, snapOn, snapOff2].map((m) => cell(m[`${n} :: ${u}`])).join("/")).join("  "));
    console.log(log.join("\n"));
  }, 300000);
});

// ───────────────────────── S2b: stuck states for legacy users with the flag ON (changes are committed here, one after another)
describe("S2b legacy stuck states, flag ON", () => {
  const out: string[] = [];
  const t = async (label: string, who: string | null, sql: string, params: unknown[] = [], commit = false, role?: "authenticated" | "service_role" | "editor") => {
    const x = await run(who, sql, params, { commit, role }); out.push(`${label.padEnd(100)} -> ${x.r}`); return x;
  };
  it("runs", async () => {
    await flag(true);
    const p = PG.F1;
    // photo background: F1 is Free with bgMode image (legacy)
    await t("F1 keep photo, change colour", "F1", "update pages set theme = theme || '{\"bg\":\"#111111\"}' where id = $1", [p], true);
    await t("F1 replace the photo file (bgImage changes, bgMode stays image)", "F1", "update pages set theme = theme || '{\"bgImage\":\"https://x/new.jpg\"}' where id = $1", [p], true);
    await t("F1 switch to gradient (committed)", "F1", "update pages set theme = theme || '{\"bgMode\":\"gradient\"}' where id = $1", [p], true);
    await t("F1 switch BACK to its own photo (bgImage still stored)", "F1", "update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [p], true);
    // invoices counter: legacy counts
    const usage = async () => JSON.stringify(await q("select owner, to_char(month,'YYYY-MM') m, n from public.invoice_usage order by owner"));
    out.push("invoice_usage now (flag was ON since reapply; no inserts committed yet): " + await usage());
    await flag(false);
    await t("S1 (Starter, 14 invoices this month) makes an invoice while flag OFF, committed", "S1", "insert into public.invoices(owner, number, slug) values ($1, 'C1', 'c1-s1')", [U.S1], true);
    out.push("invoice_usage after that: " + await usage() + "  (S1 had 14 this month before => counter should be 15)");
    await t("P1 (Pro) makes an invoice while flag OFF, committed", "P1", "insert into public.invoices(owner, number, slug) values ($1, 'C1', 'c1-p1')", [U.P1], true);
    await flag(true);
    await t("S1 makes another (flag ON, counter 15 > 10)", "S1", "insert into public.invoices(owner, number, slug) values ($1, 'C2', 'c2-s1')", [U.S1], false);
    await t("S1 deletes 6 invoices then edits one", "S1", "delete from public.invoices where id in (select id from public.invoices where owner = $1 and number like 'INV%' limit 6)", [U.S1], true);
    await t("S1 makes one after deleting (this month count=9 but counter 15)", "S1", "insert into public.invoices(owner, number, slug) values ($1, 'C3', 'c3-s1')", [U.S1], false);
    await t("S1 edits existing invoice, marks paid", "S1", "update public.invoices set status = 'paid', paid_at = now() where owner = $1 and number = 'INV0'", [U.S1], false);
    await t("F1 (Free, 25 invoices) edits an invoice", "F1", "update public.invoices set note = 'n' where owner = $1", [U.F1], false);
    await t("F1 (Free) public 'I have paid' / views bump by server (service_role)", null, "update public.invoices set views = views + 1, client_says_paid_at = now() where owner = $1", [U.F1], false, "service_role");
    // blocks: delete + undo (insert back with same id) of legacy cards
    const c = (await q("select id, kind from public.blocks where page_id = $1 and kind in ('countdown','form','tip','whatsapp') order by kind", [PG.F1]));
    for (const b of c) {
      const row = (await q("select * from public.blocks where id = $1", [b.id]))[0];
      await db.exec("begin"); await db.query("select set_config('t.uid', $1, true), set_config('t.role','authenticated',true)", [U.F1]); await db.exec("set local role authenticated");
      let r = "ok"; try { await db.query("delete from public.blocks where id = $1", [b.id]); await db.query("insert into public.blocks(id, page_id, kind, data, position, size, visible) values ($1,$2,$3,$4::jsonb,$5,$6,$7)", [row.id, row.page_id, row.kind, JSON.stringify(row.data), row.position, row.size, row.visible]); } catch (e) { r = (e as Error).message; }
      await db.exec("rollback"); await db.exec("reset role");
      out.push(`F1 (Free) delete then Undo-restore existing ${String(b.kind).padEnd(9)} card`.padEnd(100) + " -> " + r);
    }
    // smart rules after flip
    out.push("F1 rules after flag ON: " + JSON.stringify((await q("select smart_rules from public.pages where id = $1", [PG.F1]))[0].smart_rules));
    await t("F1 un-pauses its own paused rule from the browser (paused_by_plan:false)", "F1", "update public.pages set smart_rules = (select jsonb_agg(e || '{\"paused_by_plan\":false}'::jsonb) from jsonb_array_elements(smart_rules) e) where id = $1", [PG.F1]);
    await t("F1 removes the paused flag via '- paused_by_plan'", "F1", "update public.pages set smart_rules = (select jsonb_agg(e - 'paused_by_plan') from jsonb_array_elements(smart_rules) e) where id = $1", [PG.F1]);
    await t("F1 deletes its paused rule", "F1", "update public.pages set smart_rules = '[]' where id = $1", [PG.F1]);
    await t("S1 (3 paused rules) edits the rule text only (keeps paused flag)", "S1", "update public.pages set smart_rules = (select jsonb_agg(e || '{\"label\":\"q\"}'::jsonb) from jsonb_array_elements(smart_rules) e) where id = $1", [PG.S1]);
    await t("(probe only: raw rules without paused flag; the real app re-adds it via pauseOverCap)", "S1", "update public.pages set smart_rules = (select jsonb_agg(e - 'paused_by_plan') from jsonb_array_elements(smart_rules) e) where id = $1", [PG.S1]);
    // SQL editor / owner support fix
    await t("SQL editor (no JWT, role null) data fix: set a block to kind form on a Free page", null, "update public.blocks set kind = 'form' where id = (select id from public.blocks where page_id = $1 and kind = 'note' limit 1) returning kind", [PG.F1], false, "editor");
    await t("service_role (server) the same", null, "update public.blocks set kind = 'form' where id = (select id from public.blocks where page_id = $1 and kind = 'note' limit 1)", [PG.F1], false, "service_role");
    await t("SQL editor: insert 20 smart rules on a Pro page", null, "update public.pages set smart_rules = (select jsonb_agg(jsonb_build_object('id', g, 'enabled', true)) from generate_series(1,20) g) where id = $1", [PG.P1], false, "editor");
    // new sign-up: page insert as the user with flag ON
    const nu = "00000000-0000-0000-0000-0000000000e1"; U.N1 = nu;
    await db.query("insert into auth.users(id, email) values ($1, 'n1@x.test')", [nu]);
    await t("brand new Free user creates its first page with the default theme (font space-grotesk)", "N1", "insert into public.pages(owner, username) values ($1, 'brandnew')", [nu], false);
    await t("brand new Free user creates its first page with a photo background", "N1", "insert into public.pages(owner, username, theme) values ($1, 'brandnew2', '{\"font\":\"inter\",\"bgMode\":\"image\"}')", [nu], false);
    // billing templates
    await t("F1 saves page billing without changing templates (5 on Free)", "F1", "update public.pages set billing = billing || '{\"pay\":[1]}' where id = $1", [PG.F1], false);
    // 3 fonts on a free page: tidy up
    await t("F1 (5 fonts) sets page font to one a card already uses", "F1", "update public.pages set theme = theme || '{\"font\":\"playfair\"}' where id = $1", [PG.F1], false);
    await t("F1 adds a card using font already on the page (dm-sans via card)", "F1", "insert into public.blocks(page_id, kind, data) values ($1,'note','{\"font\":\"dm-sans\"}')", [PG.F1], false);
    await t("F1 adds a card with NO font", "F1", "insert into public.blocks(page_id, kind, data) values ($1,'note','{}')", [PG.F1], false);
    await t("F1 (Free) bio_links insert (tagged place), unaffected", "F1", "insert into public.bio_links(page_id, platform, label, tag) values ($1,'instagram','IG','ig')", [PG.F1], false);
    await flag(false);
    out.push("accounts.plan after the on/off round trip: " + JSON.stringify(await q("select user_id::text, plan from public.accounts order by user_id")).replace(/00000000-0000-0000-0000-0000000000/g, ""));
    // F3-style: a rule paused while ON stays paused after OFF when it is over the OFF limit
    out.push("smart rules F3 (Free, was 3 enabled on live) after round trip: " + JSON.stringify((await q("select smart_rules from public.pages where id = $1", [PG.F3]))[0].smart_rules.map((r: any) => ({ id: r.id, enabled: r.enabled, paused: r.paused_by_plan ?? false }))));
    console.log(out.join("\n"));
  }, 300000);
});
