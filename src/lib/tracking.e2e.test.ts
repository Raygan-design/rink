// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tracking from end to end: real requests go through the real short-link route and the real counting code into a
 * real Postgres (an in-memory one) with the real migrations, then the reporting functions are read back.
 * Only the web host (Vercel/Supabase) is replaced by stand-ins.
 */

const pending: Promise<unknown>[] = [];
vi.mock("next/server", async (orig) => {
  const m = await orig<typeof import("next/server")>();
  return { ...m, after: (fn: () => unknown) => { pending.push(Promise.resolve().then(fn)); } };
});
vi.mock("@/lib/safe-url", () => ({ isBlockedDomain: async () => false, SAMPLE_LINK_SLUGS: new Set(["zuribloom-video"]) }));
let asOwner = false;
vi.mock("@/lib/visitor", () => ({ isOwnVisit: async () => asOwner }));

let db: PGlite;
vi.mock("@/lib/supabase/admin", () => ({
  hasAdmin: () => true,
  createAdmin: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      const keys = Object.keys(args);
      try {
        const r = await db.query(`select ${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, keys.map((k) => args[k]));
        return { data: (r.rows[0] as { r: unknown }).r, error: null };
      } catch (e) { return { data: null, error: { message: (e as Error).message, code: "XX000" } }; }
    },
    from: (table: string) => ({
      select: () => ({
        eq: (_col: string, val: string) => ({
          maybeSingle: async () => {
            if (table === "accounts") return { data: { plan: "free" }, error: null };
            const r = await db.query("select * from links where slug = $1", [val]);
            return { data: r.rows[0] ?? null, error: null };
          },
        }),
      }),
    }),
  }),
}));

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const OWNER = "00000000-0000-0000-0000-0000000000aa";
let LINK = "", PAGE = "";

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
    create table links(id uuid primary key default gen_random_uuid(), owner uuid, slug text unique, destination text, active boolean default true, locked boolean default false, disabled_reason text, expires_at timestamptz, password_hash text, title text);
    create table pages(id uuid primary key default gen_random_uuid(), owner uuid);
    create table blocks(id uuid primary key default gen_random_uuid(), page_id uuid references pages(id), link_id uuid references links(id), position int default 0);
    create table clicks(id bigint generated always as identity primary key, link_id uuid not null references links(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    create table page_views(id bigint generated always as identity primary key, page_id uuid not null references pages(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
  `);
  await db.exec(readFileSync("supabase/migrations/0012_analytics.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0013_analytics_tuning.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0014_analytics_ranges.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0015_analytics_hardening.sql", "utf8"));
  LINK = (await db.query("insert into links(owner, slug, destination) values ($1,'dec','https://example.com/dec') returning id", [OWNER])).rows[0] as never as string;
  LINK = (LINK as unknown as { id: string }).id;
  PAGE = ((await db.query("insert into pages(owner) values ($1) returning id", [OWNER])).rows[0] as { id: string }).id;
  await db.query("insert into blocks(page_id, link_id) values ($1,$2)", [PAGE, LINK]);
});
afterAll(async () => { await db.close(); });
beforeEach(async () => { await db.exec("delete from clicks; delete from page_views;"); asOwner = false; pending.length = 0; });

async function click(path: string, o: { ip?: string; ua?: string; method?: string; headers?: Record<string, string> } = {}) {
  const { GET } = await import("@/app/l/[slug]/route");
  const slug = path.split("?")[0].split("/").pop()!;
  const req = new NextRequest(`https://rinkbio.com${path}`, { method: o.method ?? "GET", headers: { "user-agent": o.ua ?? PHONE, "x-forwarded-for": o.ip ?? "41.0.0.1", "x-vercel-ip-country": "GH", "x-vercel-ip-city": "Accra", ...(o.headers ?? {}) } });
  const res = await GET(req, { params: Promise.resolve({ slug }) });
  await Promise.all(pending.splice(0));
  return res;
}
const rows = async () => (await db.query("select * from clicks order by id")).rows as Record<string, unknown>[];

describe("a click on a short link", () => {
  it("sends the person on and counts it once, with where and how", async () => {
    const r = await click("/l/dec");
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://example.com/dec");
    const [c] = await rows();
    expect(c).toMatchObject({ country: "GH", city: "Accra", device: "mobile", os: "iOS", browser: "Safari", referrer: null, bio_tag: null });
  });
  it("counts a double tap once, and another person separately", async () => {
    await click("/l/dec"); await click("/l/dec");
    expect(await rows()).toHaveLength(1);
    await click("/l/dec", { ip: "41.0.0.2" });
    expect(await rows()).toHaveLength(2);
  });
  it("still opens the link for robots, previews, prefetches and HEAD requests, but does not count them", async () => {
    for (const o of [{ ua: "WhatsApp/2.23.20.0 A" }, { ua: "Slackbot-LinkExpanding 1.0" }, { ua: "Googlebot/2.1" }, { method: "HEAD" }, { headers: { purpose: "prefetch" } }, { ua: "" }]) {
      const r = await click("/l/dec", { ip: "41.9.9." + Math.floor(Math.random() * 200), ...o });
      expect(r.status).toBe(302);
    }
    expect(await rows()).toHaveLength(0);
  });
  it("does not count the owner testing their own link", async () => {
    asOwner = true;
    const r = await click("/l/dec", { ip: "41.7.7.7" });
    expect(r.status).toBe(302);
    expect(await rows()).toHaveLength(0);
  });
  it("marks a scan of the printed QR code as a QR scan", async () => {
    await click("/l/dec?s=qr", { ip: "41.0.0.3" });
    expect((await rows())[0]).toMatchObject({ bio_tag: null });
    const v = (await db.query("select via from clicks")).rows[0] as { via: string };
    expect(v.via).toBe("qr");
  });
  it("keeps the tag of a bio link", async () => {
    await click("/l/dec?t=ig", { ip: "41.0.0.4" });
    expect((await rows())[0]).toMatchObject({ bio_tag: "ig" });
  });
  it("credits a card tap to where the visit came from, not to our own page", async () => {
    await click("/l/dec?r=Instagram", { ip: "41.0.0.5", headers: { referer: "https://rinkbio.com/zuribloom" } });
    expect((await rows())[0]).toMatchObject({ referrer: "Instagram" });
  });
  it("never lets a made-up source in", async () => {
    await click("/l/dec?r=%3Cscript%3E", { ip: "41.0.0.6", headers: { referer: "https://rinkbio.com/zuribloom" } });
    expect((await rows())[0]).toMatchObject({ referrer: null });
    await click("/l/dec?r=Instagram", { ip: "41.0.0.7", headers: { referer: "https://t.co/abc" } }); // a real referrer wins
    expect((await rows())[1]).toMatchObject({ referrer: "X" });
  });
  it("credits a campaign name on the link itself (?ref= or ?utm_source=), ahead of the referrer", async () => {
    await click("/l/dec?ref=newsletter", { ip: "41.0.1.1" });
    await click("/l/dec?utm_source=podcast", { ip: "41.0.1.2" });
    await click("/l/dec?ref=newsletter", { ip: "41.0.1.3", headers: { referer: "https://t.co/abc" } }); // the owner's own tag wins
    await click("/l/dec?ref=Newsletter&r=Instagram", { ip: "41.0.1.6" }); // ...and beats the visit's handed-on source; same name, any case
    const r = (await rows()).map((x) => x.referrer);
    expect(r).toEqual(["newsletter", "podcast", "newsletter", "newsletter"]);
  });
  it("puts known app names in that app's source (ig, utm_source=instagram, fb, wa...)", async () => {
    await click("/l/dec?ref=ig", { ip: "41.0.2.1" });
    await click("/l/dec?utm_source=instagram", { ip: "41.0.2.2" });
    await click("/l/dec?ref=WA", { ip: "41.0.2.3" });
    await click("/l/dec?utm_source=fb&utm_medium=paid", { ip: "41.0.2.4" });
    expect((await rows()).map((x) => x.referrer)).toEqual(["Instagram", "Instagram", "WhatsApp", "Facebook"]);
  });
  it("ignores a campaign name that is not a short plain name, and falls back to the referrer", async () => {
    for (const [i, q] of ["%3Cscript%3E", "news%20letter", "evil.com", "a".repeat(31), "-x", ""].entries()) {
      await click(`/l/dec?ref=${q}`, { ip: `41.0.3.${i}`, headers: { referer: "https://t.co/abc" } });
    }
    expect((await rows()).map((x) => x.referrer)).toEqual(["X", "X", "X", "X", "X", "X"]);
    await click("/l/dec?ref=%3Cb%3E&utm_source=podcast", { ip: "41.0.3.9" }); // a bad ?ref= does not hide a good ?utm_source=
    expect((await rows()).at(-1)).toMatchObject({ referrer: "podcast" });
  });
  it("keeps a QR scan a QR scan, whatever the campaign name", async () => {
    await click("/l/dec?s=qr&ref=ig", { ip: "41.0.4.1" });
    const c = (await db.query("select via, referrer from clicks")).rows[0] as { via: string; referrer: string };
    expect(c).toEqual({ via: "qr", referrer: "Instagram" });
  });
  it("hands a campaign name on to a locked link's password page", async () => {
    await db.query("update links set password_hash = 'x' where id = $1", [LINK]);
    try {
      const r = await click("/l/dec?utm_source=ig", { ip: "41.0.4.2" });
      expect(new URL(r.headers.get("location")!).searchParams.get("r")).toBe("Instagram");
      expect(await rows()).toHaveLength(0); // counted only once the password is right
    } finally {
      await db.query("update links set password_hash = null where id = $1", [LINK]);
    }
  });
  it("remembers the Smart rule and the card's page, and the network", async () => {
    await click("/l/dec?g=ab12cd", { ip: "41.0.1.4" });
    const c = (await db.query("select smart, page_id, net from clicks")).rows[0] as Record<string, string>;
    expect(c.smart).toBe("ab12cd");
    expect(c.page_id).toBe(PAGE);
    expect(c.net).toHaveLength(16);
    await click("/l/dec?g=%3Cscript%3E", { ip: "41.0.1.5" });
    expect(((await db.query("select smart from clicks order by id desc limit 1")).rows[0] as { smart: string | null }).smart).toBe(null);
  });
  it("never stops counting: clicks are not capped by plan", async () => {
    await db.query("insert into clicks(link_id, visitor_hash, ts) select $1, 'v' || g, now() - interval '2 days' from generate_series(1, 1500) g", [LINK]);
    const r = await click("/l/dec", { ip: "41.0.0.8" });
    expect(r.status).toBe(302);
    expect(await rows()).toHaveLength(1501);
  });
  it("keeps a flood from one visitor in check", async () => {
    await db.query("insert into clicks(link_id, visitor_hash, ts) select $1, 'x', now() - interval '20 minutes' from generate_series(1, 300)", [LINK]);
    const before = (await rows()).length;
    // a visitor with 300 counted clicks this hour gets no more
    const { rows: h } = await db.query("select record_click($1,'GH','Accra','mobile','Chrome','Android',null,null,'x','link') r", [LINK]);
    expect((h[0] as { r: boolean }).r).toBe(false);
    expect((await rows()).length).toBe(before);
  });
});

describe("a page view", () => {
  const as = (ip: string, extra: Record<string, string> = {}) => ({ get: (k: string) => ({ "user-agent": PHONE, "x-forwarded-for": ip, "x-vercel-ip-country": "GH", ...extra } as Record<string, string>)[k.toLowerCase()] ?? null });
  it("counts a campaign name on the page address (?ref= / ?utm_source=) as the source, and its card taps follow", async () => {
    const { campaignFrom, logView, requestMeta } = await import("@/lib/track");
    // rinkbio.com/zuribloom?ref=ig, opened from a WhatsApp chat that sends a referrer of its own
    const visit = requestMeta(as("41.2.0.1", { referer: "https://web.whatsapp.com/" }), null, null, null, null, campaignFrom({ ref: "ig" }));
    expect(visit.referrer).toBe("Instagram");
    await logView(PAGE, visit);
    await logView(PAGE, requestMeta(as("41.2.0.2"), null, null, null, null, campaignFrom({ utm_source: "newsletter" })));
    await logView(PAGE, requestMeta(as("41.2.0.3", { referer: "https://t.co/x" }), null, "qr", null, null, campaignFrom({ ref: ["ig", "tt"] }))); // given twice: ignored
    const v = (await db.query("select referrer, via from page_views order by id")).rows;
    expect(v).toEqual([{ referrer: "Instagram", via: "link" }, { referrer: "newsletter", via: "link" }, { referrer: "X", via: "qr" }]);
    // the page hands visit.referrer on to its cards as ?r=, so the tap lands in the same source
    await click(`/l/dec?r=${visit.referrer}`, { ip: "41.2.0.1", headers: { referer: "https://rinkbio.com/zuribloom?ref=ig" } });
    expect((await rows())[0]).toMatchObject({ referrer: "Instagram" });
  });
  it("counts once for a refresh, not for the same person twice in a row", async () => {
    const { logView, requestMeta } = await import("@/lib/track");
    const h = { get: (k: string) => ({ "user-agent": PHONE, "x-forwarded-for": "41.0.0.9", "x-vercel-ip-country": "NG" } as Record<string, string>)[k.toLowerCase()] ?? null };
    await logView(PAGE, requestMeta(h, null, null)); await logView(PAGE, requestMeta(h, null, null));
    expect(((await db.query("select count(*)::int n from page_views")).rows[0] as { n: number }).n).toBe(1);
  });
});

describe("the numbers read back out", () => {
  it("add up to what was counted, in the right places", async () => {
    await click("/l/dec", { ip: "41.1.0.1" });
    await click("/l/dec?t=ig", { ip: "41.1.0.2", ua: DESKTOP });
    await click("/l/dec?s=qr", { ip: "41.1.0.3" });
    await click("/l/dec?r=Instagram", { ip: "41.1.0.4", headers: { referer: "https://rinkbio.com/zuribloom" } });
    const { logView, requestMeta } = await import("@/lib/track");
    for (const ip of ["41.1.1.1", "41.1.1.2", "41.1.1.3"]) {
      await logView(PAGE, requestMeta({ get: (k: string) => ({ "user-agent": PHONE, "x-forwarded-for": ip, "x-vercel-ip-country": "GH" } as Record<string, string>)[k.toLowerCase()] ?? null }, null, null));
    }
    const link = ((await db.query("select link_stats($1, 7, 'Africa/Accra') r", [LINK])).rows[0] as { r: Record<string, unknown> }).r as { clicks: number; qr: number; days: { n: number }[]; sources: { tag: string | null; referrer: string | null; via: string; n: number }[]; devices: { label: string; n: number }[]; today: number };
    expect(link.clicks).toBe(4);
    expect(link.qr).toBe(1);
    expect(link.today).toBe(4);
    expect(link.days.reduce((s, d) => s + d.n, 0)).toBe(4);
    expect(link.sources.find((s) => s.tag === "ig")!.n).toBe(1);
    expect(link.sources.find((s) => s.referrer === "Instagram")!.n).toBe(1);
    expect(link.sources.find((s) => s.via === "qr")!.n).toBe(1);
    expect(link.devices.find((d) => d.label === "mobile")!.n).toBe(3);
    const page = ((await db.query("select page_stats($1, 7, 'Africa/Accra') r", [PAGE])).rows[0] as { r: Record<string, number> }).r;
    expect(page.views).toBe(3);
    expect(page.taps).toBe(4); // the link is a card on this page
    expect(page.people).toBeGreaterThan(0);
    expect(page.tappers).toBeGreaterThan(0);
  });
});
