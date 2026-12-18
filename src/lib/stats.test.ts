import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// the logos are React; the numbers do not need them
vi.mock("@/components/BrandIcon", () => ({ BRAND: { youtube: {}, instagram: {}, tiktok: {} } }));

import { dayRate } from "@/lib/insights";
import { withoutQr } from "@/lib/stats";
import { parseFilters } from "@/lib/range";
import { bestHour, bestWeekday, countRows, groupSources, withDefaultPlaces, hourWord, mapLinkStats, mapPageStats, pctChange, pctOf, summaryLine, tzFromCookie, type Places, type RawLinkStats, type RawPageStats } from "@/lib/stats";

const places: Places = new Map([["ig", { label: "Instagram bio", platform: "instagram" }], ["tt", { label: "TikTok bio", platform: "tiktok" }]]);

describe("shares and changes", () => {
  it("rounds shares and handles an empty total", () => {
    expect(pctOf(1, 3)).toBe(33);
    expect(pctOf(5, 0)).toBe(0);
  });
  it("change needs a fair amount before to compare with", () => {
    expect(pctChange(12, 10)).toBe(20);
    expect(pctChange(8, 10)).toBe(-20);
    expect(pctChange(5, 0)).toBe(null);
    expect(pctChange(5, null)).toBe(null);
    // 1 → 2 is not "+100%": too few to say
    expect(pctChange(2, 1)).toBe(null);
    expect(pctChange(9, 9)).toBe(null);
  });
  it("rows past the limit become Other and shares add up", () => {
    const rows = countRows([{ label: "a", n: 50 }, { label: "b", n: 30 }, { label: "c", n: 10 }, { label: "d", n: 6 }, { label: "e", n: 4 }], 100, 3);
    expect(rows.map((r) => r.label)).toEqual(["a", "b", "c", "Other"]);
    expect(rows.find((r) => r.label === "Other")!.n).toBe(10);
    expect(rows.reduce((s, r) => s + r.pct, 0)).toBe(100);
  });
});

describe("where visits came from", () => {
  const raw = [
    { tag: "ig", referrer: null, via: "link", n: 30 }, { tag: null, referrer: "Instagram", via: "link", n: 20 },
    { tag: null, referrer: null, via: "qr", n: 7 }, { tag: null, referrer: null, via: "link", n: 4 }, { tag: "zz", referrer: "google.com", via: "link", n: 2 },
  ];
  it("platform mode merges a tagged link with the same app's referrals", () => {
    const g = groupSources(raw, places);
    expect(g[0]).toEqual({ label: "Instagram", n: 50 });
    expect(g.find((x) => x.label === "QR code")!.n).toBe(7);
    expect(g.find((x) => x.label === "google.com")!.n).toBe(2);
  });
  it("place mode keeps your own tag name", () => {
    expect(groupSources(raw, places, "place")[0].label).toBe("Instagram bio");
  });
});

describe("campaign names (?ref= / ?utm_source=) in the sources", () => {
  it("?ref=ig joins Instagram, a plain name like ?ref=newsletter is its own source, QR stays QR", async () => {
    const { campaignFrom } = await import("@/lib/track");
    const stored = (q: { ref?: string; utm_source?: string }) => campaignFrom(q);
    const raw = [
      { tag: "ig", referrer: null, via: "link", n: 5 }, // rinkbio.com/you/ig
      { tag: null, referrer: stored({ ref: "ig" }), via: "link", n: 4 }, // rinkbio.com/you?ref=ig
      { tag: null, referrer: stored({ utm_source: "instagram" }), via: "link", n: 3 },
      { tag: null, referrer: stored({ ref: "Newsletter" }), via: "link", n: 2 },
      { tag: null, referrer: stored({ utm_source: "newsletter" }), via: "link", n: 1 },
      { tag: null, referrer: stored({ ref: "ig" }), via: "qr", n: 6 }, // a printed QR code whose address has ?ref=ig
    ];
    expect(groupSources(raw, withDefaultPlaces())).toEqual([{ label: "Instagram", n: 12 }, { label: "QR code", n: 6 }, { label: "newsletter", n: 3 }]);
  });
});

describe("standard tags are named even without a saved place", () => {
  it("rinkbio.com/you/ig is Instagram, and your own saved place wins", () => {
    const p = withDefaultPlaces();
    expect(groupSources([{ tag: "ig", referrer: null, via: "link", n: 3 }, { tag: "tt", referrer: null, via: "link", n: 1 }], p)).toEqual([{ label: "Instagram", n: 3 }, { label: "TikTok", n: 1 }]);
    const mine = withDefaultPlaces(new Map([["ig", { label: "My IG link", platform: "instagram" }]]));
    expect(groupSources([{ tag: "ig", referrer: null, via: "link", n: 1 }], mine, "place")[0].label).toBe("My IG link");
    expect(groupSources([{ tag: "zz", referrer: null, via: "link", n: 1 }], p)[0].label).toBe("Opened your link directly");
  });
});

describe("best day and time", () => {
  it("finds them, and says nothing when there is nothing", () => {
    expect(bestWeekday([1, 2, 3, 9, 4, 0, 0])).toMatchObject({ label: "Thursday", n: 9 });
    expect(bestWeekday([0, 0, 0, 0, 0, 0, 0])).toBe(null);
    expect(bestHour(Array.from({ length: 24 }, (_, i) => (i === 20 ? 5 : 1)))).toMatchObject({ label: "8 pm", index: 20 });
    expect(hourWord(0)).toBe("12 am");
    expect(hourWord(12)).toBe("12 pm");
    expect(hourWord(13)).toBe("1 pm");
  });
});

describe("the one-line summary", () => {
  it("names platform, country and device when the numbers have them", () => {
    const line = summaryLine({ sources: [{ label: "Instagram", n: 6, pct: 60 }], countries: [{ label: "Ghana", n: 6, pct: 60 }], devices: [{ label: "Phone", n: 6, pct: 60 }] });
    expect(line).toBe("Most came from Instagram, in Ghana, on phones.");
  });
  it("only says most when more than half match", () => {
    expect(summaryLine({ sources: [{ label: "Instagram", n: 4, pct: 40 }], countries: [{ label: "Ghana", n: 7, pct: 70 }], devices: [{ label: "Phone", n: 3, pct: 30 }] })).toBe("Most came in Ghana.");
    expect(summaryLine({ sources: [{ label: "Instagram", n: 4, pct: 40 }], countries: [], devices: [] })).toBe(null);
  });
  it("leaves out what it does not know", () => {
    expect(summaryLine({ sources: [], countries: [{ label: "Unknown", n: 1, pct: 100 }], devices: [] })).toBe(null);
  });
});

describe("time zone cookie", () => {
  it("accepts real zones and refuses junk", () => {
    expect(tzFromCookie("Africa/Lagos")).toBe("Africa/Lagos");
    expect(tzFromCookie("America/Argentina/Buenos_Aires")).toBe("America/Argentina/Buenos_Aires");
    expect(tzFromCookie("'; drop table clicks;--")).toBe("UTC");
    expect(tzFromCookie(undefined)).toBe("UTC");
    expect(tzFromCookie("x".repeat(80))).toBe("UTC");
  });
});

const day = (d: string, n: number) => ({ d, n });
describe("one short link", () => {
  const raw: RawLinkStats = {
    range: 7, tz: "Africa/Accra", clicks: 10, previous: 5, today: 2, yesterday: 1, lifetime: 40, qr: 3, people: 8,
    days: [day("2026-11-17", 1), day("2026-11-18", 2), day("2026-11-19", 0), day("2026-11-20", 1), day("2026-11-21", 2), day("2026-11-22", 2), day("2026-11-23", 2)],
    hours: Array.from({ length: 24 }, (_, i) => (i === 19 ? 4 : i === 8 ? 6 : 0)), weekdays: [1, 2, 0, 1, 2, 2, 2],
    countries: [{ country: "GH", n: 7 }, { country: "NG", n: 3 }], cities: [{ city: "Accra", country: "GH", n: 7 }, { city: null, country: "NG", n: 3 }],
    sources: [{ tag: "ig", referrer: null, via: "link", n: 5 }, { tag: null, referrer: null, via: "qr", n: 3 }, { tag: null, referrer: null, via: "link", n: 2 }],
    devices: [{ label: "mobile", n: 9 }, { label: "desktop", n: 1 }], browsers: [{ label: "Safari", n: 6 }, { label: "Chrome", n: 4 }], systems: [{ label: "iOS", n: 6 }, { label: "Android", n: 4 }],
    recent: [{ ts: new Date().toISOString(), country: "GH", city: "Accra", device: "mobile", tag: "ig", referrer: null, via: "link" }],
  };
  const d = mapLinkStats(raw, { places, ago: () => "2 min", canExport: false, exportHref: "/x" });
  it("makes no big claims from a handful of clicks", () => {
    expect(d.change).toBe(null);
    expect(d.todayChange).toBe(null);
    expect(d.extra!.bestDay).toBe(null);
    expect(d.extra!.bestHour).toBe(null);
    expect(d.extra!.enough).toBe(false);
    // under 10 clicks there is no one-line summary either
    expect(mapLinkStats({ ...raw, clicks: 6 }, { places, ago: () => "2 min", canExport: false, exportHref: "/x" }).extra!.line).toBe(null);
  });
  it("says it once there is enough", () => {
    const big: RawLinkStats = { ...raw, clicks: 60, previous: 30, today: 12, yesterday: 10, hours: raw.hours.map((n) => n * 6), weekdays: raw.weekdays.map((n) => n * 6) };
    const e = mapLinkStats(big, { places, ago: () => "2 min", canExport: true, exportHref: "/x" });
    expect(e.change).toBe(100);
    expect(e.todayChange).toBe(20);
    expect(e.extra!.enough).toBe(true);
    expect(e.extra!.bestHour).toMatchObject({ label: "8 am" });
    // no source, country or device has more than half of these clicks, so there is nothing true to say about "most"
    expect(e.extra!.line).toBe(null);
  });
  it("carries the totals", () => {
    expect(d.clicks).toBe(10);
    expect(d.today).toBe(2);
    expect(d.days).toHaveLength(7);
    expect(d.days[6].label).toBe("Today");
    expect(d.days.reduce((s, x) => s + x.taps, 0)).toBe(10);
  });
  it("names where, how and what", () => {
    expect(d.where[0]).toMatchObject({ label: "Accra, Ghana", n: 7, pct: 70 });
    expect(d.how[0]).toMatchObject({ label: "Instagram bio", pct: 50 });
    expect(d.how.some((r) => r.label === "QR code" && r.n === 3)).toBe(true);
    expect(d.topDevice).toEqual({ label: "Phone", pct: 90 });
    expect(d.recent[0]).toMatchObject({ when: "2 min ago", where: "Accra, Ghana", how: "Instagram bio", device: "Phone" });
  });
  it("shows a direct open as the short words Direct or unknown", () => {
    const direct = mapLinkStats({ ...raw, sources: [{ tag: null, referrer: null, via: "link", n: 10 }] }, { places, ago: () => "2 min", canExport: false, exportHref: "/x" });
    expect(direct.topSource).toEqual({ label: "Direct or unknown", pct: 100 });
    expect(direct.how[0].label).toBe("Direct or unknown");
    expect(direct.extra!.line).toContain("from an unknown source");
  });
  it("splits link clicks from QR scans", () => {
    expect(d.extra!.via).toEqual([{ label: "Link", n: 7, pct: 70 }, { label: "QR code", n: 3, pct: 30 }]);
    expect(d.extra!.lifetime.total).toBe(40);
    expect(d.extra!.canExport).toBe(false);
  });
});

describe("the bio page", () => {
  const raw: RawPageStats = {
    range: 30, tz: "UTC", views: 200, previous_views: 100, taps: 50, previous_taps: 40, today_views: 9, lifetime_views: 900, lifetime_taps: 300, qr_views: 10, people: 150,
    days: [{ d: "2026-11-22", views: 100, taps: 20, people: 70 }, { d: "2026-11-23", views: 100, taps: 30, people: 80 }],
    hours: Array(24).fill(0), weekdays: [0, 0, 0, 0, 0, 0, 0],
    countries: [{ country: "GH", n: 120 }, { country: "NG", n: 60 }, { country: "GB", n: 20 }], cities: [{ city: "Accra", country: "GH", n: 100 }],
    sources: [{ tag: "ig", referrer: null, via: "link", n: 100 }, { tag: "tt", referrer: null, via: "link", n: 60 }, { tag: null, referrer: null, via: "qr", n: 10 }, { tag: null, referrer: null, via: "link", n: 30 }],
    tap_sources: [{ tag: "ig", referrer: null, via: "link", n: 30 }, { tag: "tt", referrer: null, via: "link", n: 20 }],
    devices: [{ label: "mobile", n: 180 }, { label: "desktop", n: 20 }], browsers: [], systems: [],
    top_cards: [{ link_id: "L1", n: 30 }, { link_id: "L2", n: 20 }],
  };
  const d = mapPageStats(raw, { places, cards: new Map([["L1", { title: "Watch the video", tile: "youtube" }]]), maxDays: 90, canExport: true, exportHref: "/x" });
  it("uses card taps and the right words", () => {
    expect(d.headline).toBe("In the last 30 days 200 visits to your page and 50 taps on a card.");
    expect(d.top[0]).toMatchObject({ id: "L1", title: "Watch the video", taps: 30 });
    expect(d.top[1].title).toBe("A card");
  });
  it("tap rate counts people who tapped, not taps", () => {
    const withPeople = mapPageStats({ ...raw, tappers: 45, previous_tappers: 30, previous_people: 100 }, { places, cards: new Map(), maxDays: 90, canExport: false, exportHref: "/x" });
    expect(withPeople.rate).toBe(30); // 45 of 150 people
    expect(withPeople.change!.rate).toBe(0); // 30 of 100 people before, 45 of 150 now: the same 30%
  });
  it("passes on the people who tapped, per day and for the period", () => {
    const withDays = mapPageStats({ ...raw, tappers: 45, series: [{ d: "2026-11-21", views: 100, taps: 30, people: 80, tappers: 20 }, { d: "2026-11-22", views: 60, taps: 20, people: 50, tappers: 10 }] },
      { places, cards: new Map(), maxDays: 90, canExport: false, exportHref: "/x" });
    expect(withDays.tappers).toBe(45);
    expect(withDays.days.map((x) => x.tappers)).toEqual([20, 10]);
    // before migration 0017 / 0013 nothing is passed on
    const old = mapPageStats({ ...raw, series: [{ d: "2026-11-21", views: 100, taps: 30, people: 80 }] }, { places, cards: new Map(), maxDays: 90, canExport: false, exportHref: "/x" });
    expect(old.days[0].tappers).toBeUndefined();
    expect(old.tappers).toBeUndefined();
  });
  it("works out the changes", () => {
    expect(d.change).toEqual({ views: 100, taps: 25, rate: -15 });
    expect(d.summary).toContain("Up 100% on the 30 days before.");
    expect(d.summary).toContain("Most came from Instagram, in Ghana, on phones.");
  });
  it("shares add up and platforms merge", () => {
    expect(d.sources[0]).toMatchObject({ label: "Instagram", pct: 50 });
    expect(d.sources.reduce((s, r) => s + r.pct, 0)).toBeGreaterThanOrEqual(99);
    expect(d.extra!.tapSources![0]).toMatchObject({ label: "Instagram", pct: 60 });
    expect(d.extra!.lifetime).toMatchObject({ views: 900, taps: 300, rate: 33 });
    expect(d.extra!.qr).toBe(10);
  });
});

import { csvCell, csvLine } from "@/lib/csv";
describe("spreadsheet download is safe", () => {
  it("stops formulas from running", () => {
    expect(csvCell("=HYPERLINK(\"http://evil\")")).toBe("\"'=HYPERLINK(\"\"http://evil\"\")\"");
    expect(csvCell("+1+1")).toBe("'+1+1");
    expect(csvCell("-2")).toBe("-2"); // a plain negative number stays a number
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });
  it("quotes commas, quotes and new lines, and leaves plain text alone", () => {
    expect(csvCell("Accra, Ghana")).toBe('"Accra, Ghana"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell("Chrome")).toBe("Chrome");
    expect(csvCell(null)).toBe("");
    expect(csvCell(12)).toBe("12");
  });
  it("makes a line", () => expect(csvLine(["a", "b,c", null])).toBe('a,"b,c",\r\n'));
});

import { resolve } from "@/lib/range";
describe("any period", () => {
  const base: RawLinkStats = {
    tz: "UTC", clicks: 30, previous: 0, today: null, yesterday: null, lifetime: 30, qr: 0, people: 20, span: 120, granularity: "week", has_previous: false, all_time: true, from: "2026-07-27", to: "2026-11-23",
    series: [{ d: "2026-07-27", n: 10 }, { d: "2026-08-03", n: 8 }, { d: "2026-11-23", n: 12 }],
    hours: Array(24).fill(0), weekdays: [0, 0, 0, 0, 0, 0, 0], countries: [{ country: "GH", n: 30 }], cities: [], sources: [{ tag: "ig", referrer: null, via: "link", n: 20 }, { tag: null, referrer: null, via: "qr", n: 6 }, { tag: null, referrer: "google.com", via: "link", n: 4 }],
    devices: [{ label: "mobile", n: 30 }], browsers: [], systems: [], recent: [], unfiltered: 90,
    options: { countries: [{ value: "GH", n: 60 }, { value: "NG", n: 30 }], devices: [{ value: "mobile", n: 80 }], sources: [{ tag: "ig", referrer: null, via: "link", n: 50 }, { tag: null, referrer: null, via: "qr", n: 20 }, { tag: null, referrer: null, via: "link", n: 20 }] },
  };
  const ctx = { places, ago: () => "1 min", canExport: true, exportHref: "/x", today: "2026-11-23" };
  it("labels weekly bars by their first day and the last one 'This week' when the period ends today", () => {
    const d = mapLinkStats(base, { ...ctx, sel: resolve("all", "2026-11-23")! });
    expect(d.days.map((x) => x.label)).toEqual(["27 Jul", "3 Aug", "This week"]);
    expect(d.days[0].title).toBe("Week of 27 Jul");
    expect(d.period).toMatchObject({ gran: "week", before: null, label: "All time", now: "Since the start" });
  });
  it("a period that ended earlier has no 'today', but a per-day average", () => {
    const d = mapLinkStats({ ...base, span: 10, granularity: "day", all_time: false, has_previous: true, to: "2026-11-10", series: [{ d: "2026-11-01", n: 5 }, { d: "2026-11-10", n: 5 }] }, { ...ctx, sel: resolve("custom", "2026-11-23", { from: "2026-11-01", to: "2026-11-10" })! });
    expect(d.today).toBe(null);
    expect(d.todayChange).toBe(null);
    expect(d.perDay).toBe(3); // 30 clicks over 10 days
    expect(d.days.at(-1)!.label).toBe("10 Nov"); // not "Today": the period ended on the 10th
    expect(d.period).toMatchObject({ endsToday: false, label: "1 – 10 Nov" });
  });
  it("names what you can filter by, and the filters that are on", () => {
    const d = mapLinkStats(base, { ...ctx, sel: resolve("all", "2026-11-23")!, filters: { country: "GH", tag: "ig" } });
    expect(d.filtering!.options.sources.map((o) => [o.value, o.label])).toEqual([["tag:ig", "Instagram bio"], ["qr", "QR code"], ["direct", "Direct or unknown"]]);
    expect(d.filtering!.options.countries[0]).toMatchObject({ value: "GH", label: "Ghana" });
    expect(d.filtering!.options.devices[0]).toMatchObject({ value: "mobile", label: "Phone" });
    expect(d.filtering!.active.map((a) => a.label)).toEqual(["Source: Instagram bio", "Country: Ghana"]);
    expect(d.filtering).toMatchObject({ shown: 30, of: 90 });
  });
});

describe("Smart results and ideas on the bio page (0015)", () => {
  const raw: RawPageStats = {
    range: 7, tz: "UTC", views: 120, previous_views: 100, taps: 40, previous_taps: 30, today_views: 5, lifetime_views: 900, lifetime_taps: 300, qr_views: 0, people: 110,
    days: [{ d: "2026-11-23", views: 120, taps: 40, people: 110 }], hours: Array(24).fill(0), weekdays: [0, 0, 0, 0, 0, 0, 0],
    countries: [{ country: "GH", n: 120 }], cities: [], sources: [{ tag: null, referrer: null, via: "link", n: 90 }, { tag: "ig", referrer: null, via: "link", n: 30 }],
    devices: [{ label: "mobile", n: 120 }], browsers: [], systems: [], tap_sources: [], top_cards: [{ link_id: "L1", n: 40 }],
    smart: [{ rule: "", views: 70, people: 66, taps: 14, tappers: 12 }, { rule: "r1", views: 50, people: 44, taps: 26, tappers: 22 }, { rule: "gone", views: 3, people: 3, taps: 0, tappers: 0 }],
  };
  const labels = new Map([["r1", "TikTok visitors · “Hey”"]]);
  const d = mapPageStats(raw, { places, cards: new Map([["L1", { title: "Video", tile: null }]]), maxDays: 7, canExport: false, exportHref: "/x", smartLabels: labels,
    ideas: { base: "/dashboard", hasSmartRules: true, canSmart: true, cards: [{ id: "L1", title: "Video" }, { id: "L2", title: "Old merch" }] } });
  it("names each rule, says how its people did, and handles a removed rule", () => {
    expect(d.smart!.map((r) => [r.label, r.rate])).toEqual([["No rule (everyone else)", 18], ["TikTok visitors · “Hey”", 50], ["A rule you have removed", 0]]);
  });
  it("no Smart panel when nobody was shown a rule", () => {
    expect(mapPageStats({ ...raw, smart: [{ rule: "", views: 120, people: 110, taps: 40, tappers: 36 }] }, { places, cards: new Map(), maxDays: 7, canExport: false, exportHref: "/x", smartLabels: labels }).smart).toBeUndefined();
  });
  it("ideas: direct is the big one here, and a card nobody tapped is found", () => {
    expect(d.ideas!.map((i) => i.id)).toEqual(["direct", "cold", "qr0"]);
    expect(d.ideas![0].title).toContain("75%");
    expect(d.ideas![1].body).toContain("Old merch");
  });
  it("no ideas for a filtered slice of the page", () => {
    const f = mapPageStats(raw, { places, cards: new Map(), maxDays: 7, canExport: false, exportHref: "/x", filters: { country: "GH" }, ideas: { base: "/dashboard", hasSmartRules: false, canSmart: true, cards: [] } });
    expect(f.ideas).toBeUndefined();
  });
});

describe("one day's tap rate", () => {
  it("is people who tapped out of people who visited that day", () => {
    expect(dayRate({ visits: 100, taps: 90, people: 80, tappers: 20 })).toBe(25);
  });
  it("falls back to taps per visit without per-day tappers", () => {
    expect(dayRate({ visits: 100, taps: 30, people: 80 })).toBe(30);
    expect(dayRate({ visits: 100, taps: 30 })).toBe(30);
  });
  it("is 0 for an empty day, and never goes over 100", () => {
    expect(dayRate({ visits: 0, taps: 0, people: 0, tappers: 0 })).toBe(0);
    expect(dayRate({ visits: 5, taps: 9 })).toBe(100);
  });
});

describe("csvCell keeps phones and negatives readable", () => {
  it("leaves +233 phones and -5 alone but still guards formulas", () => {
    expect(csvCell("+233 24 123 4567")).toBe("+233 24 123 4567");
    expect(csvCell("-5")).toBe("-5");
    expect(csvCell("+1+1")).toBe("'+1+1");
    expect(csvCell("-1+cmd")).toBe("'-1+cmd");
  });
});

describe("QR scan numbers are for Starter and Pro (Free is locked when paid plans are on)", () => {
  const common = {
    tz: "UTC", hours: Array(24).fill(0), weekdays: [0, 0, 0, 0, 0, 0, 0],
    countries: [{ country: "GH", n: 10 }], cities: [], devices: [{ label: "mobile", n: 10 }], browsers: [], systems: [],
    sources: [{ tag: null, referrer: null, via: "qr", n: 7 }, { tag: null, referrer: null, via: "link", n: 3 }],
    options: { countries: [], devices: [], sources: [{ tag: null, referrer: null, via: "qr", n: 7 }, { tag: "ig", referrer: null, via: "link", n: 3 }] },
  };
  const page: RawPageStats = { ...common, range: 7, views: 10, previous_views: 0, taps: 0, previous_taps: 0, today_views: 1, lifetime_views: 50, lifetime_taps: 0, qr_views: 7, people: 5, top_cards: [], tap_sources: [{ tag: null, referrer: null, via: "qr", n: 2 }] };
  const link: RawLinkStats = { ...common, range: 7, clicks: 10, previous: 0, today: 1, yesterday: 0, lifetime: 50, qr: 7, people: 5, days: [], recent: [{ ts: new Date().toISOString(), country: "GH", city: null, device: "mobile", tag: null, referrer: null, via: "qr" }] };
  const ctx = { places, ago: () => "1 min", canExport: false, exportHref: "/x" };
  const pageCtx = { places, cards: new Map(), maxDays: 7, canExport: false, exportHref: "/x" };

  it("withoutQr zeroes the counts and turns QR visits into plain link visits", () => {
    const p = withoutQr(page), l = withoutQr(link);
    expect(p.qr_views).toBe(0);
    expect(l.qr).toBe(0);
    expect(JSON.stringify(p)).not.toContain('"via":"qr"');
    expect(JSON.stringify(l)).not.toContain('"via":"qr"');
    // the original is untouched (Pro still gets its numbers)
    expect(page.qr_views).toBe(7);
  });
  it("nothing built from it says QR code or carries a number", () => {
    const d = mapPageStats(withoutQr(page), pageCtx);
    expect(d.extra!.qr).toBe(0);
    expect(JSON.stringify(d)).not.toMatch(/QR code/);
    const k = mapLinkStats(withoutQr(link), ctx);
    expect(k.extra!.qr).toBe(0);
    expect(k.extra!.lifetime.qr).toBe(0);
    expect(k.extra!.via.find((r) => r.label === "QR code")?.n).toBe(0);
    expect(JSON.stringify({ ...k, extra: { ...k.extra, via: [] } })).not.toMatch(/QR code/);
  });
  it("Starter and Pro still see the real numbers", () => {
    expect(mapPageStats(page, pageCtx).extra!.qr).toBe(7);
    expect(mapLinkStats(link, ctx).extra!.qr).toBe(7);
  });
  it("typing ?src=qr by hand is refused for Free, and works for Starter and Pro", () => {
    expect(parseFilters({ src: "qr" }, false)).toEqual({});
    expect(parseFilters({ src: "qr" }, true)).toEqual({ via: "qr" });
    expect(parseFilters({ src: "qr" })).toEqual({ via: "qr" });
    expect(parseFilters({ src: "direct" }, false)).toEqual({ direct: true });
  });
  it("both stats pages use it, keyed on 'paid plans on and Free'", () => {
    const src = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
    for (const f of ["src/app/dashboard/analytics/page.tsx", "src/app/dashboard/analytics/[id]/page.tsx"]) {
      const s = src(f);
      expect(s).toMatch(/const qrOpen = !on \|\| plan !== "free"/);
      expect(s).toMatch(/parseFilters\(sp, qrOpen\)/);
      expect(s).toMatch(/!qrOpen \? withoutQr\(rawAll\)/);
    }
    expect(src("src/app/dashboard/analytics/[id]/page.tsx")).toMatch(/qrLocked=\{!qrOpen\}/);
  });
});
