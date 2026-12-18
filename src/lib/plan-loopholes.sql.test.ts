// @vitest-environment node
import type { PGlite } from "@electric-sql/pglite";
import { CHAIN, makeDb } from "@/lib/plan-sql-harness";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Migration 0058 (plan loopholes), run for real on an in-memory Postgres: what a signed-in person can still do by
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
  // the migrations in order, then 0064 twice: it must be safe to run again
  db = await makeDb([...CHAIN, "0064_reassert_plan_functions.sql"]);
  for (const [k, uid] of Object.entries(U)) {
    await db.query("insert into accounts(user_id, plan) values ($1, $2)", [uid, k]);
    P[k] = ((await db.query("insert into pages(owner, theme) values ($1, '{\"font\":\"inter\",\"bgMode\":\"solid\"}') returning id", [uid])).rows[0] as { id: string }).id;
    L[k] = ((await db.query("insert into links(owner, slug) values ($1, $2) returning id", [uid, k])).rows[0] as { id: string }).id;
  }
});
afterAll(async () => { await db.close(); });

const addCard = (who: keyof typeof U, kind: string, data: object = {}) => fails("insert into blocks(page_id, kind, data) values ($1, $2, $3::jsonb)", [P[who], kind, JSON.stringify(data)]);

describe("with the plan switch off nothing new is limited", () => {
  it("lets Free add a Tip jar, a photo background and any number of fonts", async () => {
    await setFlag(false); await as(U.free);
    expect(await addCard("free", "tip")).toBe("");
    expect(await fails("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.free])).toBe("");
    expect(await addCard("free", "note", { font: "playfair" })).toBe("");
    await as(null, "service_role");
    await db.query("delete from blocks where page_id = $1", [P.free]);
    await db.query("update pages set theme = '{\"font\":\"inter\",\"bgMode\":\"solid\"}' where id = $1", [P.free]);
  });
});

describe("with the plan switch on", () => {
  beforeAll(async () => { await db.query("delete from applied"); await setFlag(true); });

  it("re-applies every account's plan the moment the switch changes", async () => {
    const n = (await db.query("select count(*)::int c from applied")).rows[0] as { c: number };
    expect(n.c).toBe(3);
  });

  it("page cards: Countdown needs Starter, Form needs Pro, Tip jar and WhatsApp are free", async () => {
    await as(U.free);
    expect(await addCard("free", "countdown")).toMatch(/plan_feature:card:countdown/);
    expect(await addCard("free", "whatsapp")).toBe("");
    expect(await addCard("free", "tip")).toBe("");
    expect(await addCard("free", "form")).toMatch(/plan_feature:card:form/);
    expect(await addCard("free", "note")).toBe("");
    await as(U.starter);
    expect(await addCard("starter", "countdown")).toBe("");
    expect(await addCard("starter", "whatsapp")).toBe("");
    expect(await addCard("starter", "tip")).toBe("");
    expect(await addCard("starter", "form")).toMatch(/plan_feature:card:form/);
    await as(U.pro);
    expect(await addCard("pro", "tip")).toBe("");
    expect(await addCard("pro", "form")).toBe("");
  });

  it("changing a card's kind is the same as adding one", async () => {
    await as(U.free);
    expect(await fails("update blocks set kind = 'form' where page_id = $1 and kind = 'note'", [P.free])).toMatch(/plan_feature:card:form/);
  });

  it("a card already on the page can be edited after a downgrade, and Duplicate (an insert) is refused", async () => {
    await as(null, "service_role");
    await db.query("insert into blocks(page_id, kind) values ($1, 'countdown')", [P.free]); // as if made on Starter
    await as(U.free);
    expect(await fails("update blocks set data = '{\"title\":\"x\"}' where page_id = $1 and kind = 'countdown'", [P.free])).toBe("");
    expect(await addCard("free", "countdown", { title: "x" })).toMatch(/plan_feature:card:countdown/);
  });

  it("fonts by access order (0063): Free the first font, Starter the first 3, Pro all 6", async () => {
    // order: space-grotesk, inter, dm-sans, poppins, playfair, fraunces
    await as(U.free);
    expect(await addCard("free", "note", { font: "playfair" })).toMatch(/plan_feature:fonts/);
    expect(await addCard("free", "note", { font: "inter" })).toBe("");                 // the page's own font stays allowed
    expect(await addCard("free", "note", { font: "space-grotesk" })).toBe("");         // the first font
    expect(await fails("update pages set theme = theme || '{\"font\":\"poppins\"}' where id = $1", [P.free])).toMatch(/plan_feature:fonts/);
    await as(U.starter);
    expect(await addCard("starter", "note", { font: "dm-sans" })).toBe("");            // 3rd
    expect(await addCard("starter", "note", { font: "poppins" })).toMatch(/plan_feature:fonts/); // 4th
    expect(await addCard("starter", "note", { font: "fraunces" })).toMatch(/plan_feature:fonts/); // 6th
    expect(await fails("update pages set theme = theme || '{\"font\":\"playfair\"}' where id = $1", [P.starter])).toMatch(/plan_feature:fonts/);
    await as(U.pro);
    for (const f of ["playfair", "fraunces", "dm-sans", "poppins"]) expect(await addCard("pro", "note", { font: f })).toBe("");
  });

  it("a page that is already over the number can still change what it has (never more different fonts)", async () => {
    await as(null, "service_role");
    await db.query("insert into blocks(page_id, kind, data) values ($1, 'note', '{\"font\":\"fraunces\"}'), ($1, 'note', '{\"font\":\"poppins\"}')", [P.free]); // 3 different on Free
    await as(U.free);
    expect(await fails("update blocks set data = '{\"font\":\"inter\"}' where page_id = $1 and data->>'font' = 'poppins'", [P.free])).toBe("");
    expect(await addCard("free", "note", { font: "dm-sans" })).toMatch(/plan_feature:fonts/);
  });

  it("photo page background: Starter and up; a page that already has one keeps it", async () => {
    await as(U.free);
    expect(await fails("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.free])).toMatch(/plan_feature:background_photo/);
    await as(U.starter);
    expect(await fails("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.starter])).toBe("");
    await as(null, "service_role");
    await db.query("update pages set theme = theme || '{\"bgMode\":\"image\"}' where id = $1", [P.free]); // had it from a paid plan
    await as(U.free);
    expect(await fails("update pages set theme = theme || '{\"radius\":10}' where id = $1", [P.free])).toBe("");
  });

  it("saved invoice templates: Free 0, Starter 1, Pro any; the count can only go up on a plan with room", async () => {
    const t = (n: number) => JSON.stringify({ templates: Array.from({ length: n }, (_, i) => ({ id: "t" + i })) });
    await as(U.free);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.free, t(1)])).toMatch(/plan_limit:templates:0/);
    await as(U.starter);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.starter, t(1)])).toBe("");
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.starter, t(2)])).toMatch(/plan_limit:templates:1/);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.starter, t(0)])).toBe("");
    await as(U.pro);
    expect(await fails("update pages set billing = $2::jsonb where id = $1", [P.pro, t(30)])).toBe("");
  });

  it("Smart rules: counted by rules that are working, so switching one on or un-pausing it does not slip past", async () => {
    const rule = (enabled: unknown, paused?: unknown) => ({ id: "r", enabled, when: [], then: [], ...(paused === undefined ? {} : { paused_by_plan: paused }) });
    const save = (who: keyof typeof U, rules: unknown[]) => fails("update pages set smart_rules = $2::jsonb where id = $1", [P[who], JSON.stringify(rules)]);
    await as(null, "service_role");
    await db.query("update pages set smart_rules = $2::jsonb where id = $1", [P.free, JSON.stringify([rule(true, true), rule(false)])]); // two rules from before, paused
    await as(U.free);
    expect(await save("free", [rule(true, true), rule(false)])).toBe("");                   // saving what is there
    expect(await save("free", [rule(true), rule(false)])).toMatch(/plan_limit:smart_rules:0/); // taking the paused mark off
    expect(await save("free", [rule(true, false), rule(false)])).toMatch(/plan_limit:smart_rules:0/);
    expect(await save("free", [rule(true, true), rule(true, true)])).toBe("");              // paused ones may stay on
    expect(await save("free", [rule(true, true), rule(false), rule(false)])).toMatch(/plan_limit:smart_rules:0/); // a new one
    expect(await save("free", [rule(false), rule(false)])).toBe("");
    expect(await save("free", [rule("false")])).toMatch(/smart_rules/);                    // the page would read the word "false" as on
    expect(await save("free", [rule(1)])).toMatch(/smart_rules/);
    await as(U.starter);
    expect(await save("starter", [rule(true)])).toMatch(/plan_limit:smart_rules:0/);
    await as(U.pro);
    expect(await save("pro", [rule(true), rule(true), rule(true), rule(true)])).toBe("");
  });

  it("a person cannot move an invoice into last month by editing its created date", async () => {
    await as(null, "service_role");
    const id = ((await db.query("insert into invoices(owner) values ($1) returning id", [U.starter])).rows[0] as { id: string }).id;
    await as(U.starter);
    await db.query("update invoices set created_at = created_at - interval '40 days' where id = $1", [id]);
    const row = (await db.query("select created_at > now() - interval '1 day' as fresh from invoices where id = $1", [id])).rows[0] as { fresh: boolean };
    expect(row.fresh).toBe(true);
  });

  it("billing tables and the switch cannot be written from the browser", async () => {
    await db.exec("set role authenticated");
    try {
      expect(await fails("update accounts set plan = 'pro'")).toMatch(/permission denied/);
      expect(await fails("insert into subscriptions(user_id, plan) values (gen_random_uuid(), 'pro')")).toMatch(/permission denied/);
      expect(await fails("update app_flags set on_ = false")).toMatch(/permission denied/);
      expect(await fails("select * from app_flags")).toMatch(/permission denied/);
      expect(await fails("select * from invoice_usage")).toMatch(/permission denied/);
      expect(await fails("select page_stats_range_raw($1, null, null)", [P.free])).toMatch(/permission denied/);
    } finally { await db.exec("reset role"); }
  });
});

describe("Insights history and filters are checked in the database", () => {
  const range = (who: keyof typeof U, from: string | null, filters: object = {}) =>
    db.query("select page_stats_range($1, $2::date, $3::date, 'UTC', $4::jsonb) r", [P[who], from, day(0), JSON.stringify(filters)]);
  const rangeErr = (who: keyof typeof U, from: string | null, filters: object = {}) => fails("select page_stats_range($1, $2::date, $3::date, 'UTC', $4::jsonb) r", [P[who], from, day(0), JSON.stringify(filters)]);
  beforeAll(async () => { await setFlag(true); });

  it("Free: 7 days, no all-time, no filters, no 30 or 90 day shortcut", async () => {
    await as(U.free);
    expect(await rangeErr("free", day(6))).toBe("");
    expect(await rangeErr("free", day(29))).toMatch(/plan_limit:history:7/);
    expect(await rangeErr("free", null)).toMatch(/plan_limit:history:7/);
    expect(await rangeErr("free", day(6), { country: "GH" })).toMatch(/plan_feature:filters/);
    expect(await fails("select page_stats($1, 90, 'UTC')", [P.free])).toMatch(/plan_limit:history:7/);
    expect(await fails("select page_stats($1, 7, 'UTC')", [P.free])).toBe("");
    expect(await fails("select link_stats($1, 30, 'UTC')", [L.free])).toMatch(/plan_limit:history:7/);
    expect(await fails("select link_stats_range($1, $2::date, $3::date, 'UTC', '{}')", [L.free, day(60), day(0)])).toMatch(/plan_limit:history:7/);
  });

  it("Starter: 90 days and filters, not more", async () => {
    await as(U.starter);
    expect(await rangeErr("starter", day(89), { country: "GH", device: "mobile" })).toBe("");
    expect(await rangeErr("starter", day(200))).toMatch(/plan_limit:history:90/);
    expect(await rangeErr("starter", null)).toMatch(/plan_limit:history:90/);
    expect(await fails("select page_stats($1, 90, 'UTC')", [P.starter])).toBe("");
  });

  it("Pro: all time", async () => {
    await as(U.pro);
    expect(await rangeErr("pro", null)).toBe("");
    expect(await rangeErr("pro", day(2000))).toBe("");
  });

  it("someone else's page or link gives nothing, and the server key is not limited", async () => {
    await as(U.pro);
    expect((await range("free", day(6))).rows[0]).toEqual({ r: null });
    await as(U.free);
    expect((await db.query("select link_stats($1, 7, 'UTC') r", [L.pro])).rows[0]).toEqual({ r: null });
    await as(null, "service_role");
    expect(await rangeErr("free", null)).toBe("");
  });

  it("with the switch off the older numbers apply (Free 7, Starter 30, Pro all) and filters are open", async () => {
    await setFlag(false); await as(U.free);
    expect(await rangeErr("free", day(6), { country: "GH" })).toBe("");
    expect(await rangeErr("free", day(20))).toMatch(/plan_limit:history:7/);
    await as(U.starter);
    expect(await rangeErr("starter", day(29))).toBe("");
    expect(await rangeErr("starter", day(60))).toMatch(/plan_limit:history:30/);
  });
});
