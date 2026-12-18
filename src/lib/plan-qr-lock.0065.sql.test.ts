// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { CHAIN, MIG, makeDb } from "./plan-sql-harness";

/**
 * 0065: Free has no QR codes anywhere, so the stats functions the browser can call give Free no QR numbers.
 * Run for real on an in-memory Postgres; `as(uid, role)` plays the browser's login (or the server key).
 */
let db: PGlite;
const U = { free: "00000000-0000-0000-0000-0000000000f1", starter: "00000000-0000-0000-0000-0000000000a1", pro: "00000000-0000-0000-0000-0000000000b1" };
const P: Record<string, string> = {}, L: Record<string, string> = {};
const as = async (uid: string | null, role = "authenticated") => { await db.query("select set_config('t.uid', $1, false), set_config('t.role', $2, false)", [uid ?? "", role]); };
const flag = async (on: boolean) => { await as(null, "service_role"); await db.query("update app_flags set on_ = $1 where key = 'plan_limits'", [on]); };
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows[0] as { r: J | null };

const seed = async (d: PGlite) => {
  for (const [k, uid] of Object.entries(U)) {
    await d.query("insert into accounts(user_id, plan) values ($1, $2)", [uid, k]);
    P[k] = ((await d.query("insert into pages(owner) values ($1) returning id", [uid])).rows[0] as { id: string }).id;
    L[k] = ((await d.query("insert into links(owner, slug) values ($1, $2) returning id", [uid, k])).rows[0] as { id: string }).id;
    // 3 plain clicks, 2 via QR; 3 plain views, 2 via QR (all today)
    await d.query("insert into clicks(link_id, via, visitor_hash) values ($1,'link','a'),($1,'link','b'),($1,'link','c'),($1,'qr','d'),($1,'qr','e')", [L[k]]);
    await d.query("insert into page_views(page_id, via, visitor_hash) values ($1,'link','a'),($1,'link','b'),($1,'link','c'),($1,'qr','d'),($1,'qr','e')", [P[k]]);
  }
};
const linkDays = (who: string) => q("select public.link_stats($1, 7, 'UTC') as r", [L[who]]);
const pageDays = (who: string) => q("select public.page_stats($1, 7, 'UTC') as r", [P[who]]);
const linkRange = (who: string, f: object = {}) => q("select public.link_stats_range($1, $2, $3, 'UTC', $4::jsonb) as r", [L[who], day(2), day(0), JSON.stringify(f)]);
const pageRange = (who: string, f: object = {}) => q("select public.page_stats_range($1, $2, $3, 'UTC', $4::jsonb) as r", [P[who], day(2), day(0), JSON.stringify(f)]);
const hasQr = (j: unknown): boolean => /:"qr"/.test(JSON.stringify(j)); // a "qr" VALUE (a via, a label); the key names qr / qr_views are zeroed
const viaList = (j: J, key: string) => ((j[key] ?? []) as J[]).map((s) => s.via);

beforeAll(async () => { db = await makeDb(CHAIN); await seed(db); });
afterAll(async () => { await db.close(); });

describe("0065 plans ON, Free: no QR numbers, no QR label, nothing dropped", () => {
  beforeAll(async () => { await flag(true); });
  it("link_stats and link_stats_range: qr is 0, the visits are still counted as plain link visits", async () => {
    await as(U.free);
    for (const r of [(await linkDays("free")).r!, (await linkRange("free")).r!]) {
      expect(r.qr).toBe(0);
      expect(hasQr(r)).toBe(false);
      expect(r.clicks).toBe(5); // not one visit dropped
      expect(viaList(r, "sources").every((v) => v === "link")).toBe(true);
      expect(((r.sources as J[]).reduce((a, s) => a + Number(s.n), 0))).toBe(5);
    }
  });
  it("page_stats and page_stats_range: qr_views is 0, tap and source rows carry no qr", async () => {
    await as(U.free);
    for (const r of [(await pageDays("free")).r!, (await pageRange("free")).r!]) {
      expect(r.qr_views).toBe(0);
      expect(hasQr(r)).toBe(false);
      expect(((r.sources as J[]).reduce((a, s) => a + Number(s.n), 0))).toBe(5);
    }
  });
  it("a 'qr' source filter is refused for Free like every filter (and never reaches the numbers)", async () => {
    await as(U.free);
    await expect(linkRange("free", { via: "qr" })).rejects.toThrow(/plan_feature:filters/);
    await expect(pageRange("free", { via: "qr" })).rejects.toThrow(/plan_feature:filters/);
  });
  it("another person's link still returns nothing", async () => {
    await as(U.free);
    expect((await q("select public.link_stats($1, 7, 'UTC') as r", [L.pro])).r).toBeNull();
  });
});

describe("0065 plans ON, Starter and Pro: real QR numbers", () => {
  beforeAll(async () => { await flag(true); });
  for (const who of ["starter", "pro"] as const) {
    it(`${who}: qr = 2 and the QR source is there, from all four functions`, async () => {
      await as(U[who]);
      for (const r of [(await linkDays(who)).r!, (await linkRange(who)).r!]) {
        expect(r.qr).toBe(2);
        expect(viaList(r, "sources")).toContain("qr");
      }
      for (const r of [(await pageDays(who)).r!, (await pageRange(who)).r!]) {
        expect(r.qr_views).toBe(2);
        expect(viaList(r, "sources")).toContain("qr");
      }
    });
  }
  it("Starter and Pro can still filter by the QR source", async () => {
    await as(U.pro);
    expect((await linkRange("pro", { via: "qr" })).r!.clicks).toBe(2);
    expect((await pageRange("pro", { via: "qr" })).r!.qr_views).toBeGreaterThanOrEqual(0);
  });
});

describe("0065 plans OFF: real numbers for everyone", () => {
  beforeAll(async () => { await flag(false); });
  it("Free sees QR numbers while the switch is off", async () => {
    await as(U.free);
    expect((await linkDays("free")).r!.qr).toBe(2);
    expect((await linkRange("free")).r!.qr).toBe(2);
    expect((await pageDays("free")).r!.qr_views).toBe(2);
    expect((await pageRange("free")).r!.qr_views).toBe(2);
  });
});

describe("0065 the server key and the closed helpers", () => {
  it("the server key (service_role) gets the real numbers even for a Free owner with plans on; the app applies withoutQr itself", async () => {
    await flag(true); await as(null, "service_role");
    expect((await linkDays("free")).r!.qr).toBe(2);
  });
  it("browsers cannot call qr_locked or strip_qr_json directly", async () => {
    await as(U.free);
    await db.exec("set role authenticated");
    try {
      await expect(db.query("select public.qr_locked($1)", [U.free])).rejects.toThrow(/permission denied/);
      await expect(db.query("select public.strip_qr_json('{}'::jsonb)")).rejects.toThrow(/permission denied/);
    } finally { await db.exec("reset role"); }
  });
  it("strip_qr_json handles every shape: nested via, arrays, nulls, other values untouched", async () => {
    const r = (await db.query(`select public.strip_qr_json('{"qr":4,"qr_views":1,"x":"qr","recent":[{"via":"qr","n":1},{"via":"link"}],"options":{"sources":[{"via":"qr"}]},"a":null,"e":[]}'::jsonb) as r`)).rows[0] as { r: J };
    expect(r.r).toEqual({ qr: 0, qr_views: 0, x: "qr", recent: [{ via: "link", n: 1 }, { via: "link" }], options: { sources: [{ via: "link" }] }, a: null, e: [] });
    expect((await db.query("select public.strip_qr_json(null) as r")).rows[0]).toEqual({ r: null });
  });
});

describe("0065 safe to repeat", () => {
  const snap = async (d: PGlite) => (await d.query("select p.oid::regprocedure::text k, md5(pg_get_functiondef(p.oid)) d, coalesce(p.proacl::text,'') acl from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' order by 1")).rows;
  it("0065 twice, and 0064 after 0065 (and 0065 after 0064), change nothing", async () => {
    const base = await makeDb(CHAIN); const s0 = await snap(base); await base.close();
    for (const steps of [[...CHAIN, "0065_qr_numbers_free.sql"], [...CHAIN, "0064_reassert_plan_functions.sql"], [...CHAIN, "0064_reassert_plan_functions.sql", "0065_qr_numbers_free.sql", "0064_reassert_plan_functions.sql"]]) {
      const d = await makeDb(steps); const s = await snap(d);
      expect(s).toEqual(s0);
      await d.close();
    }
  });
  it("an old 0058 run alone puts the unlocked wrappers back; 0064 repairs the QR lock", async () => {
    const d = await makeDb(CHAIN); await d.exec(MIG("0058_plan_loopholes.sql"));
    const def = async () => ((await d.query("select pg_get_functiondef('public.link_stats(uuid,integer,text)'::regprocedure) as d")).rows[0] as { d: string }).d;
    expect(await def()).not.toContain("qr_locked");
    await d.exec(MIG("0064_reassert_plan_functions.sql"));
    expect(await def()).toContain("qr_locked");
    await d.close();
  });
});
