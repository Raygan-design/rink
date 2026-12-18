// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * QA round 4, flow A: "a Free / Starter person tries to get paid features without paying", at the DATABASE layer.
 * The REAL migrations are loaded (0004 plan_of, 0045 apply_plan, 0012-0017 analytics, 0056, 0057, 0058, 0059, 0060) into an
 * in-memory Postgres with row level security and real roles, and the browser is played with `set role authenticated`.
 * Each `it` says BLOCKED (the database refused) or BYPASSED (it let the person through: the expectation shows what happened).
 * Nothing here talks to any real database.
 */
let db: PGlite;
const U = {
  free: "00000000-0000-0000-0000-0000000000f1",
  starter: "00000000-0000-0000-0000-0000000000a1",
  starter2: "00000000-0000-0000-0000-0000000000a2",
  starter3: "00000000-0000-0000-0000-0000000000a3",
  pro: "00000000-0000-0000-0000-0000000000b1",
  expired: "00000000-0000-0000-0000-0000000000e1",
};
const P: Record<string, string> = {};
const L: Record<string, string> = {};
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

const mig = (f: string) => readFileSync(`supabase/migrations/${f}`, "utf8");
/** one `create or replace function public.<name>` statement out of a migration file */
const fnOf = (file: string, name: string) => {
  const src = mig(file);
  const start = src.indexOf(`create or replace function public.${name}(`);
  if (start < 0) throw new Error(`no ${name} in ${file}`);
  const open = src.indexOf("$$", start);
  const close = src.indexOf("$$", open + 2);
  return src.slice(start, close + 3);
};

/** the browser: a signed-in person (row level security on) */
const as = async (uid: string) => { await db.exec("reset role"); await db.query("select set_config('t.uid', $1, false), set_config('t.role', 'authenticated', false)", [uid]); await db.exec("set role authenticated"); };
/** the server's service key (bypasses row level security, like Supabase's service_role) */
const server = async () => { await db.exec("reset role"); await db.query("select set_config('t.uid', '', false), set_config('t.role', 'service_role', false)"); await db.exec("set role service_role"); };
/** the database owner (setup, and flipping the switch) */
const owner = async () => { await db.exec("reset role"); await db.query("select set_config('t.uid', '', false), set_config('t.role', 'service_role', false)"); };
const fails = async (sql: string, params: unknown[] = []) => { try { await db.query(sql, params); return ""; } catch (e) { return String((e as Error).message); } };
const setFlag = async (on: boolean) => { await owner(); await db.query("update app_flags set on_ = $1 where key = 'plan_limits'", [on]); };
const setPlan = async (who: keyof typeof U, plan: string) => { await owner(); await db.query("update accounts set plan = $2 where user_id = $1", [U[who], plan]); };
const count = async (sql: string, params: unknown[] = []) => Number(((await db.query(sql, params)).rows[0] as { c: number | string }).c);

const addInvoice = (who: keyof typeof U, extra = "") => fails(`insert into invoices(owner, number${extra ? ", " + extra.split("=")[0] : ""}) values ($1, $2${extra ? ", " + extra.split("=")[1] : ""})`, [U[who], "N" + Math.random()]);
const addForm = (who: keyof typeof U) => fails("insert into forms(owner) values ($1)", [U[who]]);
const addClient = (who: keyof typeof U) => fails("insert into invoice_clients(owner, name) values ($1, 'c')", [U[who]]);
const addCard = (who: keyof typeof U, kind: string, data: object = {}) => fails("insert into blocks(page_id, kind, data) values ($1, $2, $3::jsonb)", [P[who], kind, JSON.stringify(data)]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('t.role', true), ''), 'authenticated') $$;
    create table accounts(user_id uuid primary key references auth.users(id), plan text not null default 'free' check (plan in ('free','starter','pro','studio')), created_at timestamptz not null default now());
    create table subscriptions(user_id uuid primary key references auth.users(id), plan text, period text default 'monthly', status text not null default 'active', period_end timestamptz, cancel_at_period_end boolean not null default false, last_failed_at timestamptz);
    create table payments(id serial primary key, user_id uuid); create table payment_methods(id serial primary key, user_id uuid);
    create function safe_tz(p_tz text) returns text language sql stable as $$ select coalesce(nullif(p_tz, ''), 'UTC') $$;
    create table links(id uuid primary key default gen_random_uuid(), owner uuid, slug text, password_hash text, expires_at timestamptz);
    create table pages(id uuid primary key default gen_random_uuid(), owner uuid not null unique references auth.users(id), theme jsonb not null default '{}', billing jsonb not null default '{}', smart_rules jsonb not null default '[]');
    create table blocks(id uuid primary key default gen_random_uuid(), page_id uuid references pages(id), kind text not null check (kind in ('link','heading','note','now','countdown','whatsapp','tip','map','video','music','photo','form')), data jsonb not null default '{}', link_id uuid references links(id), position int default 0);
    create table invoices(id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users(id), number text, created_at timestamptz not null default now());
    create table invoice_clients(id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users(id), name text);
    create table forms(id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users(id), created_at timestamptz not null default now());
    create table form_responses(id uuid primary key default gen_random_uuid(), form_id uuid references forms(id), created_at timestamptz not null default now());
    create table clicks(id bigint generated always as identity primary key, link_id uuid not null references links(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    create table page_views(id bigint generated always as identity primary key, page_id uuid not null references pages(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    grant usage on schema public, auth to anon, authenticated, service_role;
    grant execute on function auth.uid(), auth.role() to anon, authenticated, service_role;
  `);
  for (const f of ["0012_analytics.sql", "0013_analytics_tuning.sql", "0014_analytics_ranges.sql", "0015_analytics_hardening.sql", "0017_analytics_daily_tappers.sql"]) await db.exec(mig(f));
  // the real plan_of (0004) and apply_plan (0045): plan_of looks ONLY at accounts.plan
  await db.exec(fnOf("0004_plans_and_protection.sql", "plan_of"));
  await db.exec(fnOf("0045_billing_safety.sql", "apply_plan"));
  // 0045 takes the billing functions away from the browser roles; copy that line
  await db.exec("revoke all on function public.apply_plan(uuid, text) from public, anon, authenticated; grant execute on function public.apply_plan(uuid, text) to service_role;");
  // Supabase gives the browser roles every table by default; row level security is what protects them (0058 then revokes the billing ones)
  await db.exec(`
    grant all on all tables in schema public to anon, authenticated, service_role;
    grant all on all sequences in schema public to anon, authenticated, service_role;
  `);
  for (const f of ["0056_plan_limits.sql", "0057_plan_limits_fixes.sql"]) await db.exec(mig(f));
  for (let i = 0; i < 2; i++) for (const f of ["0058_plan_loopholes.sql", "0059_tip_jar_free.sql", "0060_whatsapp_free.sql"]) await db.exec(mig(f));
  // row level security, the same policies as the migrations
  await db.exec(`
    grant all on all tables in schema public to service_role;
    alter table pages enable row level security; alter table blocks enable row level security; alter table links enable row level security;
    alter table invoices enable row level security; alter table invoice_clients enable row level security; alter table forms enable row level security;
    alter table clicks enable row level security; alter table page_views enable row level security; alter table accounts enable row level security;
    alter table subscriptions enable row level security;
    create policy "own page" on pages for all using (owner = auth.uid()) with check (owner = auth.uid());
    create policy "own links" on links for all using (owner = auth.uid()) with check (owner = auth.uid());
    create policy "own blocks" on blocks for all using (exists (select 1 from pages p where p.id = page_id and p.owner = auth.uid())) with check (exists (select 1 from pages p where p.id = page_id and p.owner = auth.uid()));
    create policy "own invoice clients" on invoice_clients for all using (owner = auth.uid()) with check (owner = auth.uid());
    create policy "own invoices" on invoices for all using (owner = auth.uid()) with check (owner = auth.uid());
    create policy "own forms" on forms for all using (owner = auth.uid()) with check (owner = auth.uid());
    create policy "read own clicks" on clicks for select using (exists (select 1 from links l where l.id = link_id and l.owner = auth.uid()));
    create policy "read own views" on page_views for select using (exists (select 1 from pages p where p.id = page_id and p.owner = auth.uid()));
    create policy "read own account" on accounts for select using (user_id = auth.uid());
    create policy "read own subscription" on subscriptions for select using (user_id = auth.uid());
    create policy "all service" on pages for all to service_role using (true) with check (true);
    create policy "all service b" on blocks for all to service_role using (true) with check (true);
    alter table invoices force row level security; alter table forms force row level security;
  `);
  await owner();
  for (const [k, uid] of Object.entries(U)) {
    await db.query("insert into auth.users(id) values ($1)", [uid]);
    await db.query("insert into accounts(user_id, plan) values ($1, $2)", [uid, k.startsWith("starter") ? "starter" : k === "expired" ? "pro" : k]);
    P[k] = ((await db.query("insert into pages(owner, theme) values ($1, '{\"font\":\"inter\",\"bgMode\":\"solid\"}') returning id", [uid])).rows[0] as { id: string }).id;
    L[k] = ((await db.query("insert into links(owner, slug) values ($1, $2) returning id", [uid, k])).rows[0] as { id: string }).id;
  }
  await setFlag(true);
});
afterAll(async () => { await db.close(); });

// ───────────────────────────────────────── 1. invoices, forms, clients over the limit
describe("A1 direct inserts past the limits (the browser skips the server actions)", () => {
  it("BLOCKED: Free cannot insert an invoice, a form or a client straight into the database", async () => {
    await as(U.free);
    expect(await addInvoice("free")).toMatch(/plan_limit:invoices:0/);
    expect(await addForm("free")).toMatch(/plan_limit:forms:0/);
    expect(await addClient("free")).toMatch(/plan_limit:clients:0/);
  });

  it("BLOCKED: Starter gets 10 invoices, 4 forms, 10 clients and no more", async () => {
    await as(U.starter);
    for (let i = 0; i < 10; i++) expect(await addInvoice("starter")).toBe("");
    expect(await addInvoice("starter")).toMatch(/plan_limit:invoices:10/);
    for (let i = 0; i < 4; i++) expect(await addForm("starter")).toBe("");
    expect(await addForm("starter")).toMatch(/plan_limit:forms:4/);
    for (let i = 0; i < 10; i++) expect(await addClient("starter")).toBe("");
    expect(await addClient("starter")).toMatch(/plan_limit:clients:10/);
  });

  it("BLOCKED: delete-and-remake does not reset the monthly invoice counter", async () => {
    await as(U.starter); // already made 10 above
    await db.query("delete from invoices where owner = $1", [U.starter]);
    expect(await count("select count(*)::int c from invoices where owner = $1", [U.starter])).toBe(0);
    expect(await addInvoice("starter")).toMatch(/plan_limit:invoices:10/);
    // the person cannot reach the counter to lower it
    expect(await fails("delete from invoice_usage")).toMatch(/permission denied/);
    expect(await fails("update invoice_usage set n = 0")).toMatch(/permission denied/);
  });

  it("BLOCKED: one statement that inserts 12 invoices at once", async () => {
    await as(U.starter2);
    expect(await fails("insert into invoices(owner, number) select $1, 'b' || g from generate_series(1, 12) g", [U.starter2])).toMatch(/plan_limit:invoices:10/);
    expect(await count("select count(*)::int c from invoices where owner = $1", [U.starter2])).toBe(0); // all rolled back
  });

  it("BLOCKED: back-dating or future-dating created_at on insert does not dodge the counter", async () => {
    await as(U.starter2);
    for (let i = 0; i < 10; i++) expect(await fails("insert into invoices(owner, number, created_at) values ($1, $2, now() - interval '40 days')", [U.starter2, "old" + i])).toBe("");
    expect(await fails("insert into invoices(owner, number, created_at) values ($1, 'x', now() - interval '40 days')", [U.starter2])).toMatch(/plan_limit:invoices:10/);
    await db.query("delete from invoices where owner = $1", [U.starter2]);
  });

  it("BLOCKED: moving an invoice's created date, or its owner, from the browser", async () => {
    await as(U.pro);
    await db.query("insert into invoices(owner, number) values ($1, 'moveme')", [U.pro]);
    await db.query("update invoices set created_at = now() - interval '90 days' where owner = $1", [U.pro]);
    expect(await count("select count(*)::int c from invoices where owner = $1 and created_at > now() - interval '1 day'", [U.pro])).toBe(1);
    expect(await fails("update invoices set owner = $2 where owner = $1", [U.pro, U.free])).toMatch(/row-level security/);
    // the trigger runs before the row rule, but the row rule still refuses it (and the counter increment is rolled back)
    expect(await fails("insert into invoices(owner, number) values ($1, 'forged')", [U.starter])).toMatch(/row-level security|plan_limit:invoices/);
    // (side note: the limit trigger runs BEFORE the row rule, so the error tells a stranger whether that owner is at their limit)
  });

  it("BLOCKED: downgrading Pro to Starter carries this month's count over", async () => {
    await setPlan("starter3", "pro");
    await db.query("insert into invoices(owner, number) select $1, 'p' || g from generate_series(1, 12) g", [U.starter3]); // made on Pro earlier this month
    await setPlan("starter3", "starter");
    await as(U.starter3);
    expect(await addInvoice("starter3")).toMatch(/plan_limit:invoices:10/);
  });

  it("BLOCKED: the per-owner lock is in the functions that count (invoices, forms, clients)", async () => {
    await owner();
    for (const f of ["enforce_invoice_limit", "enforce_form_limit", "enforce_client_limit"]) {
      const src = ((await db.query("select prosrc from pg_proc where proname = $1", [f])).rows[0] as { prosrc: string }).prosrc;
      expect(src).toMatch(/pg_advisory_xact_lock\(hashtext\('(invoices|forms|clients):' \|\| new\.owner::text\)\)/);
    }
  });

  it("BYPASSED (race, by reading the SQL): the font count has NO lock, so concurrent inserts of different fonts can each see the old count", async () => {
    // pg-lite has one connection, so two transactions cannot truly overlap here. The proof is the source: the function that
    // counts fonts takes no lock and reads only committed rows, unlike enforce_form_limit above. Two requests each adding a
    // DIFFERENT font to a Starter page that uses 1 font both see 1, both pass (2 <= 3); three or four of them reach 5 or 6.
    await owner();
    const src = ((await db.query("select prosrc from pg_proc where proname = 'guard_block_plan'")).rows[0] as { prosrc: string }).prosrc;
    expect(src).not.toMatch(/advisory/);
    const page = ((await db.query("select prosrc from pg_proc where proname = 'guard_page_plan'")).rows[0] as { prosrc: string }).prosrc;
    expect(page).not.toMatch(/advisory/);
  });

  it("BYPASSED: with the database flag OFF and the app switch ON (the two-switch mistake) every one of these is open from the browser", async () => {
    await setFlag(false);
    await as(U.free);
    expect(await addInvoice("free")).toBe("");
    expect(await addForm("free")).toBe("");
    expect(await addClient("free")).toBe("");
    expect(await addCard("free", "countdown")).toBe("");
    expect(await addCard("free", "form")).toBe("");
    expect(await fails("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.free])).toBe("");
    expect(await addCard("free", "note", { font: "playfair" })).toBe("");
    expect(await fails("update pages set billing = '{\"templates\":[{\"id\":\"a\"},{\"id\":\"b\"},{\"id\":\"c\"}]}' where id = $1", [P.free])).toBe("");
    await owner();
    await db.query("delete from invoices where owner = $1", [U.free]); await db.query("delete from forms where owner = $1", [U.free]); await db.query("delete from invoice_clients where owner = $1", [U.free]);
    await db.query("delete from blocks where page_id = $1", [P.free]);
    await db.query("update pages set theme = '{\"font\":\"inter\",\"bgMode\":\"solid\"}', billing = '{}' where id = $1", [P.free]);
    await setFlag(true);
  });
});

// ───────────────────────────────────────── 2. cards: add, change kind, duplicate, undo
describe("A2 locked cards (Countdown Starter, Form Pro; Tip jar and WhatsApp free)", () => {
  beforeAll(async () => { await setFlag(true); await owner(); await db.query("delete from blocks where page_id = any($1)", [[P.free, P.starter]]); });

  it("BLOCKED: add Countdown or Form on Free; Form on Starter; Tip jar and WhatsApp are free", async () => {
    await as(U.free);
    expect(await addCard("free", "countdown")).toMatch(/plan_feature:card:countdown/);
    expect(await addCard("free", "form")).toMatch(/plan_feature:card:form/);
    expect(await addCard("free", "tip")).toBe("");
    expect(await addCard("free", "whatsapp")).toBe("");
    await as(U.starter);
    expect(await addCard("starter", "form")).toMatch(/plan_feature:card:form/);
    expect(await addCard("starter", "countdown")).toBe("");
  });

  it("BLOCKED: changing a card's kind after it exists (note -> countdown/form), alone or with data in the same update", async () => {
    await as(U.free);
    expect(await addCard("free", "note")).toBe("");
    expect(await fails("update blocks set kind = 'countdown' where page_id = $1 and kind = 'note'", [P.free])).toMatch(/plan_feature:card:countdown/);
    expect(await fails("update blocks set kind = 'form', data = '{\"form_id\":\"x\"}' where page_id = $1 and kind = 'note'", [P.free])).toMatch(/plan_feature:card:form/);
    await as(U.starter);
    expect(await addCard("starter", "note")).toBe("");
    expect(await fails("update blocks set kind = 'form' where page_id = $1 and kind = 'note'", [P.starter])).toMatch(/plan_feature:card:form/);
  });

  it("BLOCKED: Duplicate (insert ... select) and Undo-delete (re-insert the same id) of a locked card on a lower plan", async () => {
    await owner();
    const id = ((await db.query("insert into blocks(page_id, kind) values ($1, 'countdown') returning id", [P.free])).rows[0] as { id: string }).id; // left over from Starter
    await as(U.free);
    expect(await fails("insert into blocks(page_id, kind, data) select page_id, kind, data from blocks where id = $1", [id])).toMatch(/plan_feature:card:countdown/);
    await db.query("delete from blocks where id = $1", [id]);
    expect(await fails("insert into blocks(id, page_id, kind) values ($1, $2, 'countdown')", [id, P.free])).toMatch(/plan_feature:card:countdown/); // Undo
  });

  it("BLOCKED: a card keeps working after a downgrade, and re-saving it does not need the plan", async () => {
    await owner();
    await db.query("insert into blocks(page_id, kind) values ($1, 'form')", [P.starter]);
    await as(U.starter);
    expect(await fails("update blocks set data = '{\"title\":\"t\"}' where page_id = $1 and kind = 'form'", [P.starter])).toBe("");
  });

  it("BLOCKED: moving a card onto another person's page (to borrow their plan)", async () => {
    await as(U.free);
    expect(await fails("update blocks set page_id = $2 where page_id = $1 and kind = 'note'", [P.free, P.pro])).toMatch(/row-level security/);
    expect(await fails("insert into blocks(page_id, kind) values ($1, 'form')", [P.pro])).toMatch(/row-level security/);
  });

  it("BLOCKED: the page row cannot be handed to a Pro account, or a second page made, to borrow its plan", async () => {
    await as(U.free);
    expect(await fails("update pages set owner = $2 where owner = $1", [U.free, U.pro])).toMatch(/row-level security|duplicate key|violates/);
    expect(await fails("insert into pages(owner, theme) values ($1, '{}')", [U.pro])).toMatch(/row-level security/);
    expect(await fails("insert into pages(owner, theme) values ($1, '{}')", [U.free])).toMatch(/duplicate key/);
  });
});

// ───────────────────────────────────────── 3. fonts and page background
describe("A3 fonts (Free 1, Starter 3, Pro 6) and the photo background", () => {
  beforeAll(async () => { await setFlag(true); await owner(); await db.query("delete from blocks where page_id = any($1)", [[P.free, P.starter]]); await db.query("update pages set theme = '{\"font\":\"inter\",\"bgMode\":\"solid\"}' where id = any($1)", [[P.free, P.starter]]); });

  it("BLOCKED: a second font on Free through a card, through the page font, or one UPDATE touching two cards", async () => {
    await as(U.free);
    expect(await addCard("free", "note", { font: "inter" })).toBe("");
    expect(await addCard("free", "heading", { font: "inter" })).toBe("");
    expect(await addCard("free", "note", { font: "playfair" })).toMatch(/plan_feature:fonts/);
    expect(await fails("update blocks set data = data || '{\"font\":\"playfair\"}' where page_id = $1", [P.free])).toMatch(/plan_feature:fonts/);
    expect(await fails("update pages set theme = theme || '{\"font\":\"poppins\"}' where id = $1", [P.free])).toMatch(/plan_feature:fonts/);
  });

  it("BLOCKED: fonts through a bulk insert of three different fonts on Starter (page font + 3 = 4)", async () => {
    await as(U.starter);
    expect(await fails("insert into blocks(page_id, kind, data) select $1, 'note', jsonb_build_object('font', f) from unnest(array['playfair','fraunces','poppins']) f", [P.starter])).toMatch(/plan_feature:fonts/);
    expect(await count("select count(*)::int c from blocks where page_id = $1", [P.starter])).toBe(0);
  });

  it("BYPASSED (minor): taking the page font OFF makes the default font a free extra, so Free shows 2 and Starter 4 different fonts", async () => {
    // the public page draws a missing page font with the site's own default font (FONTS[t.font]?.stack is undefined), but the
    // database only counts fonts that are written down, so "no page font" counts as zero fonts.
    await as(U.free);
    expect(await fails("update pages set theme = theme - 'font' where id = $1", [P.free])).toBe("");              // allowed: removing is never checked
    await db.query("delete from blocks where page_id = $1", [P.free]);
    expect(await addCard("free", "note", { font: "playfair" })).toBe("");                                          // 1 written font <= 1
    await as(U.starter);
    expect(await fails("update pages set theme = theme - 'font' where id = $1", [P.starter])).toBe("");
    for (const f of ["playfair", "fraunces", "poppins"]) expect(await addCard("starter", "note", { font: f })).toBe("");
    expect(await addCard("starter", "note", { font: "dm-sans" })).toMatch(/plan_feature:fonts/);                  // the 4th written one is refused, but the default makes 4 on screen
  });

  it("BLOCKED: photo page background on Free (update, whole-theme replace, delete-and-reinsert the page); grandfathered one stays", async () => {
    await owner();
    await db.query("update pages set theme = '{\"font\":\"inter\",\"bgMode\":\"solid\"}' where id = $1", [P.free]);
    await as(U.free);
    expect(await fails("update pages set theme = '{\"font\":\"inter\",\"bgMode\":\"image\",\"bgImage\":\"https://x/y.jpg\"}' where id = $1", [P.free])).toMatch(/plan_feature:background_photo/);
    expect(await fails("update pages set theme = jsonb_set(theme, '{bgMode}', '\"image\"') where id = $1", [P.free])).toMatch(/plan_feature:background_photo/);
    await owner(); await db.query("delete from blocks where page_id = $1", [P.free]);
    await as(U.free);
    await db.query("delete from pages where id = $1", [P.free]);
    expect(await fails("insert into pages(owner, theme) values ($1, '{\"font\":\"inter\",\"bgMode\":\"image\"}')", [U.free])).toMatch(/plan_feature:background_photo/);
    // put the page back for the later tests
    expect(await fails("insert into pages(id, owner, theme) values ($1, $2, '{\"font\":\"inter\",\"bgMode\":\"solid\"}')", [P.free, U.free])).toBe("");
  });

  it("BLOCKED: a stored template count: Free 0, Starter 1; templates under another key are never read by the app", async () => {
    await as(U.free);
    expect(await fails("update pages set billing = '{\"templates\":[{\"id\":\"a\"}]}' where id = $1", [P.free])).toMatch(/plan_limit:templates:0/);
    await as(U.starter);
    expect(await fails("update pages set billing = '{\"templates\":[{\"id\":\"a\"},{\"id\":\"b\"}]}' where id = $1", [P.starter])).toMatch(/plan_limit:templates:1/);
  });
});

// ───────────────────────────────────────── 4. insights history, filters and the raw rows
describe("A4 insights history and filters", () => {
  beforeAll(async () => {
    await setFlag(true); await owner();
    await db.query("insert into clicks(link_id, ts, country, device) select $1, now() - (g || ' days')::interval, 'GH', 'mobile' from generate_series(0, 400, 20) g", [L.free]);
    await db.query("insert into page_views(page_id, ts, country, device) select $1, now() - (g || ' days')::interval, 'NG', 'desktop' from generate_series(0, 400, 20) g", [P.free]);
  });
  const rangeErr = (who: keyof typeof U, from: string | null, filters: object = {}) => fails("select page_stats_range($1, $2::date, $3::date, 'UTC', $4::jsonb) r", [P[who], from, day(0), JSON.stringify(filters)]);

  it("BLOCKED: Free asking the stats functions for 8+ days, all time, 90, a filter, someone else's page; the raw functions", async () => {
    await as(U.free);
    expect(await rangeErr("free", day(30))).toMatch(/plan_limit:history:7/);
    expect(await rangeErr("free", null)).toMatch(/plan_limit:history:7/);
    expect(await rangeErr("free", day(3), { country: "GH" })).toMatch(/plan_feature:filters/);
    expect(await rangeErr("free", day(3), { direct: true })).toMatch(/plan_feature:filters/);
    expect(await rangeErr("free", day(3), { city: "Accra", os: "iOS", browser: "Safari" })).toMatch(/plan_feature:filters/);
    expect(await fails("select page_stats($1, 90, 'UTC')", [P.free])).toMatch(/plan_limit:history:7/);
    expect(await fails("select page_stats($1, 365, 'UTC')", [P.free])).toBe(""); // 365 is not 7/30/90: both the guard and the raw function read it as 7
    expect(await fails("select link_stats($1, 30, 'UTC')", [L.free])).toMatch(/plan_limit:history:7/);
    expect(await fails("select page_stats_range_raw($1, null, null)", [P.free])).toMatch(/permission denied/);
    expect(await fails("select link_stats_range_raw($1, null, null)", [L.free])).toMatch(/permission denied/);
  });

  it("BYPASSED (known, 0058 says so): Free and Starter read ALL their raw clicks and page views, all time, with country/device/city, straight from the tables", async () => {
    await as(U.free);
    expect(await count("select count(*)::int c from clicks where ts < now() - interval '100 days'")).toBeGreaterThan(0);
    expect(await count("select count(*)::int c from page_views where ts < now() - interval '100 days'")).toBeGreaterThan(0);
    expect(await count("select count(*)::int c from clicks where country = 'GH' and device = 'mobile'")).toBeGreaterThan(10); // a filter the plan does not have
    // that is also the whole of the CSV download (Pro) in 1,000-row pages, so the CSV gate is cosmetic
  });

  it("BYPASSED (minor): history is hist+1 days, so Free reads 8 days and Starter 91", async () => {
    await as(U.free);
    expect(await rangeErr("free", day(7))).toBe("");  // 8 calendar days
    expect(await rangeErr("free", day(8))).toMatch(/plan_limit:history:7/);
  });

  it("BYPASSED (info leak): any browser, even signed out, can ask which plan ANY user is on, and whether the plan switch is on", async () => {
    await db.exec("reset role"); await db.exec("set role anon");
    expect(((await db.query("select plan_of($1) p", [U.pro])).rows[0] as { p: string }).p).toBe("pro");
    expect(((await db.query("select plans_on() p")).rows[0] as { p: boolean }).p).toBe(true);
    expect(((await db.query("select limit_of('free', 'forms') l")).rows[0] as { l: number }).l).toBe(0);
    await owner();
  });
});

// ───────────────────────────────────────── 5. editing your own plan, subscription, payments, switch
describe("A5 editing plan, subscription, payments and the switch from a browser", () => {
  it("BLOCKED: update/insert/delete accounts, subscriptions, payments, payment_methods; read or write the switch; call the billing functions", async () => {
    await as(U.free);
    expect(await fails("update accounts set plan = 'pro' where user_id = $1", [U.free])).toMatch(/permission denied/);
    expect(await fails("insert into accounts(user_id, plan) values (gen_random_uuid(), 'pro')")).toMatch(/permission denied/);
    expect(await fails("delete from accounts where user_id = $1", [U.free])).toMatch(/permission denied/);
    expect(await fails("insert into subscriptions(user_id, plan, period_end) values ($1, 'pro', now() + interval '1 year')", [U.free])).toMatch(/permission denied/);
    expect(await fails("insert into payments(user_id) values ($1)", [U.free])).toMatch(/permission denied/);
    expect(await fails("update app_flags set on_ = false")).toMatch(/permission denied/);
    expect(await fails("select apply_plan($1, 'pro')", [U.free])).toMatch(/permission denied/);
    expect(await fails("select charge_period($1,'k','start',null,'{}','{}')", [U.free])).toMatch(/does not exist|permission denied/); // charge_period is not in this in-memory copy (0045 is not loaded whole)
    expect(((await db.query("select plan from accounts where user_id = $1", [U.free])).rows[0] as { plan: string }).plan).toBe("free");
  });

  it("BLOCKED: another person's account row cannot be read, and the guard triggers cannot be called as functions", async () => {
    await as(U.free);
    expect(await count("select count(*)::int c from accounts")).toBe(1);
    expect(await fails("select guard_block_plan()")).toMatch(/trigger functions can only be called as triggers|permission denied/);
  });

  it("BLOCKED: ENABLE/DISABLE the triggers or rewrite the functions (needs table owner)", async () => {
    await as(U.free);
    expect(await fails("alter table blocks disable trigger guard_block_plan")).toMatch(/must be owner/);
    expect(await fails("create or replace function guard_block_plan() returns trigger language plpgsql as $$ begin return new; end $$")).toMatch(/permission denied|must be owner/);
    expect(await fails("create function public.plans_on() returns boolean language sql as $$ select false $$")).toMatch(/permission denied|already exists|must be owner/);
  });
});

// ───────────────────────────────────────── 6. plan_of with an ended plan
describe("A6 an ended plan still grants access until something runs apply_plan", () => {
  it("BYPASSED: plan_of() reads accounts.plan only. A subscription whose period ended last week, or a cancelled one, still counts as Pro until the daily run (or opening Settings) drops it", async () => {
    await owner();
    await db.query("insert into subscriptions(user_id, plan, status, period_end, cancel_at_period_end) values ($1, 'pro', 'active', now() - interval '7 days', true)", [U.expired]);
    expect(((await db.query("select plan_of($1) p", [U.expired])).rows[0] as { p: string }).p).toBe("pro");
    await as(U.expired);
    expect(await addCard("expired", "form")).toBe("");                                              // Pro-only card, plan ended a week ago
    expect(await addInvoice("expired")).toBe("");                                                    // unlimited
    await owner();
    await db.query("update subscriptions set status = 'past_due', last_failed_at = now() - interval '30 days' where user_id = $1", [U.expired]);
    expect(((await db.query("select plan_of($1) p", [U.expired])).rows[0] as { p: string }).p).toBe("pro"); // a month after the failure and the grace days
  });

  it("BLOCKED once apply_plan('free') has run: Pro things stay, new ones are refused, Smart rules are paused", async () => {
    await owner();
    await db.query("update pages set smart_rules = '[{\"id\":\"r\",\"enabled\":true},{\"id\":\"s\",\"enabled\":true}]' where id = $1", [P.expired]);
    await db.query("select apply_plan($1, 'free')", [U.expired]);
    await as(U.expired);
    expect(await addCard("expired", "form")).toMatch(/plan_feature:card:form/);
    const rules = ((await db.query("select smart_rules r from pages where id = $1", [P.expired])).rows[0] as { r: { paused_by_plan?: boolean }[] }).r;
    expect(rules.every((r) => r.paused_by_plan === true)).toBe(true);
  });

  it("rank_of: an unknown plan name counts as Pro (rank 2); a Free person cannot get one stored, but 'studio' is Pro on purpose", async () => {
    await owner();
    expect(((await db.query("select rank_of('studio') r, rank_of('whatever') w, rank_of(null) n")).rows[0])).toEqual({ r: 2, w: 2, n: 2 });
    await as(U.free);
    expect(await fails("update accounts set plan = 'whatever' where user_id = $1", [U.free])).toMatch(/permission denied/);
  });
});

// ───────────────────────────────────────── 7. smart rules
describe("A7 Smart page rules (Free and Starter 0 when the switch is on)", () => {
  const save = (who: keyof typeof U, rules: unknown) => fails("update pages set smart_rules = $2::jsonb where id = $1", [P[who], JSON.stringify(rules)]);
  const rule = (enabled: unknown, extra: object = {}) => ({ id: "r", enabled, ...extra });
  beforeAll(async () => { await setFlag(true); });

  it("BLOCKED: a new rule, a disabled rule, an un-paused rule, a rule with string/number 'enabled'", async () => {
    await as(U.starter);
    expect(await save("starter", [rule(true)])).toMatch(/plan_limit:smart_rules:0/);
    expect(await save("starter", [rule(false)])).toMatch(/plan_limit:smart_rules:0/);
    expect(await save("starter", [rule("true")])).toMatch(/smart_rules/);
    expect(await save("starter", [rule(1)])).toMatch(/smart_rules/);
    expect(await save("starter", [rule(true, { paused_by_plan: "yes" })])).toMatch(/smart_rules/);
  });

  it("BLOCKED: smuggling a rule in through a pages INSERT or a replaced row", async () => {
    await as(U.free);
    await db.query("delete from blocks where page_id = $1", [P.free]);
    await db.query("delete from pages where id = $1", [P.free]);
    expect(await fails("insert into pages(owner, theme, smart_rules) values ($1, '{\"font\":\"inter\"}', $2::jsonb)", [U.free, JSON.stringify([rule(true)])])).toMatch(/plan_limit:smart_rules:0/);
    expect(await fails("insert into pages(id, owner, theme) values ($1, $2, '{\"font\":\"inter\",\"bgMode\":\"solid\"}')", [P.free, U.free])).toBe("");
  });

  it("BYPASSED (not exploitable, but sloppy): a non-array value is stored without a check, and a Pro person who downgrades keeps rules paused only because apply_plan ran", async () => {
    await as(U.starter);
    expect(await save("starter", { "0": rule(true) })).toBe(""); // the public page reads smart_rules as a list, so this only breaks their own page
    expect(await save("starter", [])).toBe("");
  });
});
