// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { makeDb } from "./plan-sql-harness";

/**
 * Migration 0063 on a real (in-memory) Postgres: fonts by order, the raw click history window, stats_guard, the closed helper
 * functions. `as(uid, role)` plays the browser's login; reads that must obey row level security run as the `authenticated` role.
 */
let db: PGlite;
const U = { free: "00000000-0000-0000-0000-0000000000f1", starter: "00000000-0000-0000-0000-0000000000a1", pro: "00000000-0000-0000-0000-0000000000b1" };
const P: Record<string, string> = {}, L: Record<string, string> = {};
const as = async (uid: string | null, role = "authenticated") => { await db.query("select set_config('t.uid', $1, false), set_config('t.role', $2, false)", [uid ?? "", role]); };
const fails = async (sql: string, params: unknown[] = []) => { try { await db.query(sql, params); return ""; } catch (e) { return String((e as Error).message); } };
const flag = async (on: boolean) => { await as(null, "service_role"); await db.query("update app_flags set on_ = $1 where key = 'plan_limits'", [on]); };
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const card = (who: keyof typeof U, data: object) => fails("insert into blocks(page_id, kind, data) values ($1, 'note', $2::jsonb)", [P[who], JSON.stringify(data)]);
/** run a read as the browser's role so row level security applies */
const readAs = async (uid: string, sql: string, params: unknown[] = []) => {
  await as(uid);
  await db.exec("set role authenticated");
  try { return (await db.query(sql, params)).rows as Record<string, number>[]; } finally { await db.exec("reset role"); }
};

beforeAll(async () => {
  db = await makeDb(["0058_plan_loopholes.sql", "0059_tip_jar_free.sql", "0060_whatsapp_free.sql", "0063_fonts_and_click_history.sql", "0063_fonts_and_click_history.sql"]); // twice: safe to run again
  await db.exec(`
    create table if not exists analytics_totals_x(x int);
    alter table clicks enable row level security; alter table page_views enable row level security;
    drop policy if exists "read own clicks" on clicks; drop policy if exists "read own views" on page_views;
    grant select on clicks, page_views, links, pages to authenticated;
  `);
  // the 0001 policies, then run 0063 again so ITS policies replace them (as on a real database)
  await db.exec(`
    create policy "read own clicks" on clicks for select using (exists (select 1 from links l where l.id = link_id and l.owner = auth.uid()));
    create policy "read own views" on page_views for select using (exists (select 1 from pages p where p.id = page_id and p.owner = auth.uid()));
  `);
  const { readFileSync } = await import("node:fs");
  await db.exec(readFileSync("supabase/migrations/0063_fonts_and_click_history.sql", "utf8"));
  for (const [k, uid] of Object.entries(U)) {
    await db.query("insert into accounts(user_id, plan) values ($1, $2)", [uid, k]);
    P[k] = ((await db.query("insert into pages(owner, theme) values ($1, '{\"font\":\"inter\"}') returning id", [uid])).rows[0] as { id: string }).id;
    L[k] = ((await db.query("insert into links(owner, slug) values ($1, $2) returning id", [uid, k])).rows[0] as { id: string }).id;
    await db.query("insert into clicks(link_id, ts) values ($1, now()), ($1, now() - interval '3 days'), ($1, now() - interval '40 days'), ($1, now() - interval '400 days')", [L[k]]);
    await db.query("insert into page_views(page_id, ts) values ($1, now()), ($1, now() - interval '40 days'), ($1, now() - interval '400 days')", [P[k]]);
  }
});
afterAll(async () => { await db.close(); });

describe("0063 fonts by order (plans on)", () => {
  beforeAll(async () => { await flag(true); });
  it("Free: only the first font is a NEW choice (card and page)", async () => {
    await as(U.free);
    expect(await card("free", { font: "space-grotesk" })).toBe("");
    expect(await card("free", { font: "dm-sans" })).toMatch(/plan_feature:fonts/);
    expect(await card("free", { font: "fraunces" })).toMatch(/plan_feature:fonts/);
    expect(await fails("update pages set theme = theme || '{\"font\":\"poppins\"}' where id = $1", [P.free])).toMatch(/plan_feature:fonts/);
    expect(await fails("update pages set theme = theme || '{\"font\":\"space-grotesk\"}' where id = $1", [P.free])).toBe("");
  });
  it("a card that names the page's own font follows the page, even when that font is grandfathered", async () => {
    await as(U.free);
    // the page font is now space-grotesk; put an old font back as a service would, then name it on a card
    await as(null, "service_role");
    await db.query("update pages set theme = '{\"font\":\"fraunces\"}' where id = $1", [P.free]);
    await as(U.free);
    expect(await card("free", { font: "fraunces" })).toBe("");
    expect(await card("free", { font: "playfair" })).toMatch(/plan_feature:fonts/);
    // other edits to a page with a grandfathered font are fine, a NEW font is not
    expect(await fails("update pages set theme = theme || '{\"radius\":20}' where id = $1", [P.free])).toBe("");
    await as(null, "service_role");
    await db.query("update pages set theme = '{\"font\":\"space-grotesk\"}' where id = $1", [P.free]);
  });
  it("a missing page font counts as the default (space-grotesk), which every plan may use", async () => {
    await as(U.free);
    expect(await fails("update pages set theme = theme - 'font' where id = $1", [P.free])).toBe("");
    expect(await card("free", { font: "space-grotesk" })).toBe("");
    expect(await fails("update pages set theme = '{\"font\":\"space-grotesk\"}' where id = $1", [P.free])).toBe("");
  });
  it("Starter: first 3; Pro: all 6; unknown fonts: nobody", async () => {
    await as(U.starter);
    expect(await card("starter", { font: "dm-sans" })).toBe("");
    expect(await card("starter", { font: "poppins" })).toMatch(/plan_feature:fonts/);
    await as(U.pro);
    for (const f of ["space-grotesk", "inter", "dm-sans", "poppins", "playfair", "fraunces"]) expect(await card("pro", { font: f }), f).toBe("");
    expect(await card("pro", { font: "comic-sans" })).toMatch(/plan_feature:fonts/);
  });
  it("the locks are taken (race closed) and the 0060 card rules are kept", async () => {
    const { readFileSync } = await import("node:fs");
    const m = readFileSync("supabase/migrations/0063_fonts_and_click_history.sql", "utf8");
    expect((m.match(/pg_advisory_xact_lock\(hashtext\('fonts:'/g) ?? []).length).toBe(2);
    await as(U.free);
    expect(await fails("insert into blocks(page_id, kind) values ($1, 'countdown')", [P.free])).toMatch(/plan_feature:card:countdown/);
    expect(await fails("insert into blocks(page_id, kind) values ($1, 'tip')", [P.free])).toBe("");
    expect(await fails("insert into blocks(page_id, kind) values ($1, 'whatsapp')", [P.free])).toBe("");
    await as(U.starter);
    expect(await fails("insert into blocks(page_id, kind) values ($1, 'form')", [P.starter])).toMatch(/plan_feature:card:form/);
  });
  it("plans off: nothing is limited", async () => {
    await flag(false);
    await as(U.free);
    expect(await card("free", { font: "fraunces" })).toBe("");
    await flag(true);
  });
});

describe("0063 raw click history (plans on)", () => {
  beforeAll(async () => { await flag(true); });
  it("Free reads about 7 days of raw clicks and views, Starter 90, Pro everything", async () => {
    expect((await readAs(U.free, "select count(*)::int n from clicks"))[0].n).toBe(2);
    expect((await readAs(U.free, "select count(*)::int n from page_views"))[0].n).toBe(1);
    expect((await readAs(U.starter, "select count(*)::int n from clicks"))[0].n).toBe(3);
    expect((await readAs(U.starter, "select count(*)::int n from page_views"))[0].n).toBe(2);
    expect((await readAs(U.pro, "select count(*)::int n from clicks"))[0].n).toBe(4);
    expect((await readAs(U.pro, "select count(*)::int n from page_views"))[0].n).toBe(3);
  });
  it("nobody reads another person's rows", async () => {
    expect((await readAs(U.pro, "select count(*)::int n from clicks where link_id = $1", [L.free]))[0].n).toBe(0);
  });
  it("plans off: everyone reads everything (nothing changes before go-live)", async () => {
    await flag(false);
    expect((await readAs(U.free, "select count(*)::int n from clicks"))[0].n).toBe(4);
    await flag(true);
  });
  it("lifetime totals do not read the rows", async () => {
    await as(null, "service_role");
    await db.query("insert into analytics_totals (subject, kind, n) values ($1, 'link_clicks', 500), ($2, 'page_views', 900)", [L.free, P.free]);
    await as(U.free);
    const r = (await db.query("select public.my_lifetime_totals() t")).rows[0] as { t: { clicks: number; views: number } };
    expect(Number(r.t.clicks)).toBe(500);
    expect(Number(r.t.views)).toBe(900);
  });
});

describe("0063 stats_guard and closed helpers", () => {
  beforeAll(async () => { await flag(true); });
  it("exactly the plan's days: Free 7 (not 8), Starter 90 (not 91)", async () => {
    await as(U.free);
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.free, day(6), day(0)])).toBe("");
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.free, day(7), day(0)])).toMatch(/history:7/);
    await as(U.starter);
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.starter, day(89), day(0)])).toBe("");
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [P.starter, day(90), day(0)])).toMatch(/history:90/);
  });
  it("a viewer's zone behind UTC cannot read an extra day ('today' is the earlier of UTC and their zone)", async () => {
    // Etc/GMT+12 is 12 hours behind UTC: its today may be yesterday in UTC. The window is counted from the earlier date, so no more than 7 days.
    await as(U.free);
    expect(await fails("select page_stats_range($1, $2::date, $3::date, 'Etc/GMT+12', '{}')", [P.free, day(8), day(0)])).toMatch(/history:7/);
  });
  it("plan helpers cannot be called by the browser or anyone not signed in; clicks_this_month only answers for yourself", async () => {
    await db.exec("create table if not exists click_counters(owner uuid, month date, n bigint)");
    await db.query("insert into click_counters values ($1, date_trunc('month', now())::date, 7)", [U.free]);
    for (const [fn, args] of [["plan_of", "$1::uuid"], ["plans_on", ""], ["limit_of", "'free','fonts'"]] as const) {
      const rows = (await db.query("select has_function_privilege($1, $2, 'execute') ok", ["anon", `public.${fn}(${fn === "plan_of" ? "uuid" : fn === "limit_of" ? "text,text" : ""})`])).rows as { ok: boolean }[];
      expect(rows[0].ok, `${fn} anon`).toBe(false);
      void args;
      const a = (await db.query("select has_function_privilege($1, $2, 'execute') ok", ["authenticated", `public.${fn}(${fn === "plan_of" ? "uuid" : fn === "limit_of" ? "text,text" : ""})`])).rows as { ok: boolean }[];
      expect(a[0].ok, `${fn} authenticated`).toBe(false);
    }
    await as(U.pro);
    expect(Number(((await db.query("select public.clicks_this_month($1) n", [U.free])).rows[0] as { n: number }).n)).toBe(0);
    await as(U.free);
    expect(Number(((await db.query("select public.clicks_this_month($1) n", [U.free])).rows[0] as { n: number }).n)).toBe(7);
  });
});
