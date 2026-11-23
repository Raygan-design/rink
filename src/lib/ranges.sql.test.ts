// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/** The date-range and filter functions (migration 0014), run for real on an in-memory Postgres. */

let db: PGlite;
let LINK = "", PAGE = "";
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const at = (n: number, h = 12) => `${day(n)}T${String(h).padStart(2, "0")}:00:00Z`;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table links(id uuid primary key default gen_random_uuid(), owner text, slug text);
    create table pages(id uuid primary key default gen_random_uuid(), owner text);
    create table blocks(id uuid primary key default gen_random_uuid(), page_id uuid references pages(id), link_id uuid references links(id));
    create table clicks(id bigint generated always as identity primary key, link_id uuid not null references links(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    create table page_views(id bigint generated always as identity primary key, page_id uuid not null references pages(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
  `);
  for (const f of ["0012_analytics.sql", "0013_analytics_tuning.sql", "0014_analytics_ranges.sql"]) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(readFileSync("supabase/migrations/0014_analytics_ranges.sql", "utf8")); // twice: safe to re-run
  LINK = ((await db.query("insert into links(owner, slug) values ('o','a') returning id")).rows[0] as { id: string }).id;
  PAGE = ((await db.query("insert into pages(owner) values ('o') returning id")).rows[0] as { id: string }).id;
  await db.query("insert into blocks(page_id, link_id) values ($1,$2)", [PAGE, LINK]);
  const ins = (n: number, o: { v?: string; via?: string; c?: string; d?: string; tag?: string | null; ref?: string | null; h?: number } = {}) =>
    db.query("insert into clicks(link_id, ts, visitor_hash, via, country, city, device, browser, os, bio_tag, referrer) values ($1,$2,$3,$4,$5,'Accra',$6,'Safari','iOS',$7,$8)",
      [LINK, at(n, o.h ?? 12), o.v ?? "v" + n, o.via ?? "link", o.c ?? "GH", o.d ?? "mobile", o.tag ?? null, o.ref ?? null]);
  // this week (days 0–6): 6 clicks
  await ins(0, { tag: "ig" }); await ins(1, { via: "qr", c: "NG" }); await ins(2, { ref: "Instagram" }); await ins(3, { d: "desktop", c: "GB" }); await ins(4); await ins(5, { tag: "ig", v: "same" });
  // the 7 days before (7–13): 3 clicks; much older: day 20, 60, 130, 300, 480
  await ins(8); await ins(10); await ins(12, { v: "same" });
  for (const n of [20, 60, 130, 300, 480]) await ins(n);
  await db.query("insert into page_views(page_id, ts, visitor_hash, via, country, device, bio_tag, referrer) values ($1,$2,'p1','link','GH','mobile','ig',null), ($1,$3,'p2','qr','NG','desktop',null,null), ($1,$4,'p3','link','GH','mobile',null,'Instagram')", [PAGE, at(0), at(1), at(9)]);
});
afterAll(async () => { await db.close(); });

const link = async (from: string | null, to: string | null, filters: object = {}, tz = "UTC") =>
  ((await db.query("select link_stats_range($1, $2::date, $3::date, $4, $5::jsonb) r", [LINK, from, to, tz, JSON.stringify(filters)])).rows[0] as { r: any }).r; // eslint-disable-line @typescript-eslint/no-explicit-any
const page = async (from: string | null, to: string | null, filters: object = {}) =>
  ((await db.query("select page_stats_range($1, $2::date, $3::date, 'UTC', $4::jsonb) r", [PAGE, from, to, JSON.stringify(filters)])).rows[0] as { r: any }).r; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("a preset period", () => {
  it("counts it, compares with the same length before, and draws one bar per day", async () => {
    const s = await link(day(6), day(0));
    expect(s.clicks).toBe(6);
    expect(s.previous).toBe(3);
    expect(s.has_previous).toBe(true);
    expect(s.granularity).toBe("day");
    expect(s.series).toHaveLength(7);
    expect(s.series.reduce((t: number, x: { n: number }) => t + x.n, 0)).toBe(6);
    expect(s.series[6].d).toBe(day(0));
    expect(s.qr).toBe(1);
    expect(s.hours.reduce((a: number, b: number) => a + b, 0)).toBe(6);
  });
  it("a longer one reaches further back", async () => {
    expect((await link(day(29), day(0))).clicks).toBe(10); // 6 + 3 + day 20
    expect((await link(day(89), day(0))).clicks).toBe(11); // + day 60
  });
});

describe("two dates you pick", () => {
  it("counts only that stretch, and has no 'today' when it ended earlier", async () => {
    const s = await link(day(13), day(7));
    expect(s.clicks).toBe(3);
    expect(s.today).toBe(null); // "today" means nothing for a period that ended earlier
    expect(s.span).toBe(7);
    expect(s.previous).toBe(1); // the 7 days before: days 14–20, which has the click on day 20
  });
  it("copes with a start after the end, a future end and an absurd start", async () => {
    const swapped = await link(day(0), day(5));
    expect(swapped.span).toBe(1);
    const future = await link(day(2), day(-30));
    expect(future.to).toBe(day(0));
    const far = await link("1900-01-01", day(0));
    expect(far.span).toBeLessThanOrEqual(3651);
  });
});

describe("all time", () => {
  it("starts at the first day with anything and has nothing to compare with", async () => {
    const s = await link(null, null);
    expect(s.all_time).toBe(true);
    expect(s.from).toBe(day(480));
    expect(s.clicks).toBe(14);
    expect(s.has_previous).toBe(false);
    expect(s.previous).toBe(0);
    expect(s.granularity).toBe("month");
    expect(s.series.reduce((t: number, x: { n: number }) => t + x.n, 0)).toBe(14);
  });
});

describe("weekly and monthly bars", () => {
  it("120 days is weekly, starting on a Monday, and adds up", async () => {
    const s = await link(day(119), day(0));
    expect(s.granularity).toBe("week");
    expect(new Date(s.series[0].d + "T00:00:00Z").getUTCDay()).toBe(1);
    expect(s.series.reduce((t: number, x: { n: number }) => t + x.n, 0)).toBe(s.clicks);
    expect(s.clicks).toBe(11); // days 0–5, 8, 10, 12, 20, 60
  });
  it("a year and more is monthly and adds up", async () => {
    const s = await link(day(364), day(0));
    expect(s.granularity).toBe("week");
    const m = await link(day(499), day(0));
    expect(m.granularity).toBe("month");
    expect(new Date(m.series[0].d + "T00:00:00Z").getUTCDate()).toBe(1);
    expect(m.series.reduce((t: number, x: { n: number }) => t + x.n, 0)).toBe(m.clicks);
  });
});

describe("filters", () => {
  const wk = [day(6), day(0)] as const;
  it("country, device, link-or-QR, tag, site and direct each slice the numbers", async () => {
    expect((await link(...wk, { country: "GH" })).clicks).toBe(4);
    expect((await link(...wk, { device: "desktop" })).clicks).toBe(1);
    expect((await link(...wk, { via: "qr" })).clicks).toBe(1);
    expect((await link(...wk, { tag: "ig" })).clicks).toBe(2);
    expect((await link(...wk, { referrer: "Instagram" })).clicks).toBe(1);
    expect((await link(...wk, { direct: true })).clicks).toBe(2); // days 3 and 4
  });
  it("filters combine, and the unfiltered total stays for 'showing 2 of 6'", async () => {
    const s = await link(...wk, { country: "GH", tag: "ig" });
    expect(s.clicks).toBe(2);
    expect(s.unfiltered).toBe(6);
    expect(s.series.reduce((t: number, x: { n: number }) => t + x.n, 0)).toBe(2);
  });
  it("lists what you can filter by from the whole period", async () => {
    const s = await link(...wk, { country: "NG" });
    const values = s.options.countries.map((c: { value: string }) => c.value).sort();
    expect(values).toEqual(["GB", "GH", "NG"]);
    expect(s.options.devices.map((d: { value: string }) => d.value).sort()).toEqual(["desktop", "mobile"]);
    expect(s.options.sources.length).toBeGreaterThan(0);
  });
  it("ignores filters it does not understand and cannot be tricked", async () => {
    expect((await link(...wk, { device: "toaster", tag: "not a tag!", via: "x" })).clicks).toBe(6);
    expect((await link(...wk, { country: "GH' or 1=1 --" })).clicks).toBe(4); // trimmed to GH, never run as SQL
    expect((await link(...wk, { referrer: "'; drop table clicks; --" })).clicks).toBe(0);
    expect(((await db.query("select count(*)::int n from clicks")).rows[0] as { n: number }).n).toBe(14);
  });
});

describe("the bio page", () => {
  it("any period: views, card taps, people, and the chosen filters", async () => {
    const s = await page(day(6), day(0));
    expect(s.views).toBe(2);
    expect(s.taps).toBe(6);
    expect(s.previous_views).toBe(1);
    expect(s.series).toHaveLength(7);
    expect((await page(day(6), day(0), { via: "qr" })).views).toBe(1);
    expect((await page(day(6), day(0), { country: "GH" })).taps).toBe(4);
    expect((await page(day(6), day(0), { country: "GH" })).unfiltered_views).toBe(2);
  });
  it("all time covers everything", async () => {
    const s = await page(null, null);
    expect(s.views).toBe(3);
    expect(s.taps).toBe(14);
    expect(s.lifetime_taps).toBe(14);
    expect(s.has_previous).toBe(false);
  });
  it("another person's page or link returns nothing", async () => {
    expect(((await db.query("select page_stats_range(gen_random_uuid(), null, null, 'UTC', '{}') r")).rows[0] as { r: unknown }).r).toBe(null);
    expect(((await db.query("select link_stats_range(gen_random_uuid(), null, null, 'UTC', '{}') r")).rows[0] as { r: unknown }).r).toBe(null);
  });
});

describe("time zones", () => {
  it("cut days at the owner's midnight", async () => {
    await db.query("insert into clicks(link_id, ts, visitor_hash) select $1, ((now() at time zone 'Pacific/Kiritimati')::date::timestamp at time zone 'Pacific/Kiritimati') + interval '30 minutes', 'kiri'", [LINK]);
    const s = await link(null, null, {}, "Pacific/Kiritimati");
    expect(s.today).toBeGreaterThanOrEqual(1);
    await db.query("delete from clicks where visitor_hash = 'kiri'");
  });
});
