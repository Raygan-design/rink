import { describe, expect, it } from "vitest";
import { allowed, daysBetween, hasFilters, hrefWith, parseFilters, parseSelection, planFor, resolve, spanLabel, todayIn, words } from "@/lib/range";

const TODAY = "2026-11-23";

describe("periods", () => {
  it("presets end today and count their days", () => {
    expect(resolve("7", TODAY)).toMatchObject({ from: "2026-11-17", to: TODAY, days: 7, label: "Last 7 days" });
    expect(resolve("30", TODAY)).toMatchObject({ from: "2026-10-25", days: 30 });
    expect(resolve("365", TODAY)).toMatchObject({ days: 365, label: "Last 12 months" });
  });
  it("this month, last month, this year, all time", () => {
    expect(resolve("month", TODAY)).toMatchObject({ from: "2026-11-01", days: 23, label: "November" });
    expect(resolve("lastmonth", TODAY)).toMatchObject({ from: "2026-10-01", to: "2026-10-31", days: 31, label: "October" });
    expect(resolve("year", TODAY)).toMatchObject({ from: "2026-01-01", days: 327, label: "2026" });
    expect(resolve("all", TODAY)).toMatchObject({ from: null, days: null, label: "All time" });
  });
  it("last month works in January and in a leap February", () => {
    expect(resolve("lastmonth", "2027-01-10")).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
    expect(resolve("lastmonth", "2028-03-05")).toMatchObject({ from: "2028-02-01", to: "2028-02-29", days: 29 });
  });
  it("a custom period is tidied: swapped, never in the future, real dates only", () => {
    expect(resolve("custom", TODAY, { from: "2026-11-20", to: "2026-11-10" })).toMatchObject({ from: "2026-11-10", to: "2026-11-20", days: 11 });
    expect(resolve("custom", TODAY, { from: "2026-11-20", to: "2030-01-01" })!.to).toBe(TODAY);
    expect(resolve("custom", TODAY, { from: "2026-02-31", to: "2026-03-01" })).toBe(null);
    expect(resolve("custom", TODAY, { from: "nope", to: TODAY })).toBe(null);
    expect(resolve("custom", TODAY)).toBe(null);
  });
  it("labels", () => {
    expect(spanLabel("2026-11-17", "2026-11-23")).toBe("17 – 23 Nov");
    expect(spanLabel("2026-10-25", "2026-11-23")).toBe("25 Oct – 23 Nov");
    expect(spanLabel("2025-12-30", "2026-01-02")).toBe("30 Dec 2025 – 2 Jan 2026");
  });
  it("knows today in a time zone", () => {
    const now = Date.UTC(2026, 10, 23, 23, 30); // 23:30 UTC
    expect(todayIn("UTC", now)).toBe("2026-11-23");
    expect(todayIn("Africa/Lagos", now)).toBe("2026-11-24"); // already tomorrow in Lagos (UTC+1)
    expect(todayIn("Not/AZone", now)).toBe("2026-11-23");
    expect(daysBetween("2026-11-01", "2026-11-23")).toBe(22);
  });
});

describe("what each plan may open", () => {
  const sel = (k: Parameters<typeof resolve>[0], c?: { from: string; to: string }) => resolve(k, TODAY, c)!;
  it("Free: 7 days only", () => {
    expect(allowed(sel("7"), "free", TODAY)).toBe(true);
    for (const k of ["14", "30", "90", "365", "year", "all"] as const) expect(allowed(sel(k), "free", TODAY)).toBe(false);
    expect(allowed(sel("custom", { from: "2026-11-20", to: TODAY }), "free", TODAY)).toBe(false);
  });
  it("Starter: up to 30 days back, and a custom period inside that", () => {
    expect(allowed(sel("30"), "starter", TODAY)).toBe(true);
    expect(allowed(sel("90"), "starter", TODAY)).toBe(false);
    expect(allowed(sel("month"), "starter", TODAY)).toBe(true); // 23 days into November
    expect(allowed(sel("lastmonth"), "starter", TODAY)).toBe(false);
    expect(allowed(sel("custom", { from: "2026-10-25", to: TODAY }), "starter", TODAY)).toBe(true);
    expect(allowed(sel("custom", { from: "2026-10-24", to: TODAY }), "starter", TODAY)).toBe(false);
  });
  it("Pro: 12 months (as the pricing page says); Studio: all time", () => {
    expect(allowed(sel("90"), "pro", TODAY)).toBe(true);
    expect(allowed(sel("lastmonth"), "pro", TODAY)).toBe(true);
    expect(allowed(sel("365"), "pro", TODAY)).toBe(true);
    expect(allowed(sel("year"), "pro", TODAY)).toBe(true);
    expect(allowed(sel("all"), "pro", TODAY)).toBe(false);
    expect(allowed(sel("all"), "studio", TODAY)).toBe(true);
    expect(allowed(sel("custom", { from: "2025-12-01", to: TODAY }), "studio", TODAY)).toBe(true);
  });
  it("names the plan that unlocks a period", () => {
    expect(planFor(sel("14"), TODAY)).toBe("starter");
    expect(planFor(sel("90"), TODAY)).toBe("pro");
    expect(planFor(sel("365"), TODAY)).toBe("pro");
    expect(planFor(sel("all"), TODAY)).toBe("studio");
    expect(planFor(sel("custom", { from: "2026-11-20", to: TODAY }), TODAY)).toBe("starter");
  });
});

describe("reading the address", () => {
  it("opens on 7 days when nothing or nonsense is asked", () => {
    expect(parseSelection({}, "free", TODAY).sel.key).toBe("7");
    expect(parseSelection({ range: "banana" }, "studio", TODAY).sel.key).toBe("7");
    expect(parseSelection({ range: "custom" }, "studio", TODAY).sel.key).toBe("7");
  });
  it("a period the plan cannot open falls back to 7 days and says which one was refused", () => {
    const r = parseSelection({ range: "90" }, "starter", TODAY);
    expect(r.sel.key).toBe("7");
    expect(r.blocked?.key).toBe("90");
    expect(parseSelection({ range: "90" }, "pro", TODAY).blocked).toBe(null);
  });
  it("a custom period needs both dates", () => {
    expect(parseSelection({ range: "custom", from: "2026-11-10", to: "2026-11-20" }, "starter", TODAY).sel).toMatchObject({ key: "custom", days: 11 });
  });
  it("filters come only from known values", () => {
    expect(parseFilters({ country: "gh", device: "mobile", src: "tag:ig" })).toEqual({ country: "GH", device: "mobile", tag: "ig" });
    expect(parseFilters({ src: "qr" })).toEqual({ via: "qr" });
    expect(parseFilters({ src: "direct" })).toEqual({ direct: true });
    expect(parseFilters({ src: "ref:Instagram" })).toEqual({ referrer: "Instagram" });
    expect(parseFilters({ country: "GHANA", device: "toaster", src: "tag:Bad Tag!" })).toEqual({});
    expect(parseFilters({ city: "Accra", browser: "Safari", os: "iOS" })).toEqual({ city: "Accra", browser: "Safari", os: "iOS" });
    expect(parseFilters({ city: "São Paulo", os: "Windows 11" })).toEqual({ city: "São Paulo", os: "Windows 11" });
    expect(parseFilters({ city: "<script>", browser: "x'; drop", os: "a".repeat(30) })).toEqual({});
    expect(hasFilters({})).toBe(false);
    expect(hasFilters({ device: "mobile" })).toBe(true);
  });
  it("builds addresses", () => {
    expect(hrefWith("/dashboard/analytics", { range: "30", country: "GH" }, { country: undefined, device: "mobile" })).toBe("/dashboard/analytics?range=30&device=mobile");
    expect(hrefWith("/x", {}, {})).toBe("/x");
  });
  it("words for the headline", () => {
    expect(words(resolve("7", TODAY)!)).toEqual({ now: "This week", before: "last week" });
    expect(words(resolve("30", TODAY)!)).toEqual({ now: "In the last 30 days", before: "the 30 days before" });
    expect(words(resolve("all", TODAY)!).before).toBe(null);
  });
});

import { buildControls } from "@/lib/range";
describe("the menu", () => {
  const sel7 = resolve("7", TODAY)!;
  it("Free sees 7 days open and the rest locked with the plan that has them", () => {
    const c = buildControls("/dashboard/analytics", {}, sel7, "free", TODAY);
    expect(c.quick.map((i) => [i.key, i.lock, i.current])).toEqual([["7", null, true], ["14", "Starter", false], ["30", "Starter", false]]);
    const more = Object.fromEntries(c.more.map((i) => [i.key, i.lock]));
    expect(more).toMatchObject({ "90": "Pro", "365": "Pro", year: "Pro", all: "Studio", lastmonth: "Pro" });
    expect(c.custom.lock).toBe("Starter");
  });
  it("Starter opens 14 and 30 days, this month and a custom period inside 30 days", () => {
    const c = buildControls("/dashboard/analytics", {}, sel7, "starter", TODAY);
    expect(c.quick.every((i) => i.lock === null)).toBe(true);
    expect(c.more.find((i) => i.key === "month")!.lock).toBe(null);
    expect(c.more.find((i) => i.key === "90")!.lock).toBe("Pro");
    expect(c.custom).toMatchObject({ lock: null, min: "2026-10-25", max: TODAY });
  });
  it("Studio opens everything", () => {
    const c = buildControls("/dashboard/analytics", {}, sel7, "studio", TODAY);
    expect([...c.quick, ...c.more].every((i) => i.lock === null)).toBe(true);
  });
  it("addresses keep the filters, drop the dates, and 7 days is the plain address", () => {
    const c = buildControls("/dashboard/analytics", { range: "custom", from: "2026-11-01", to: "2026-11-10", country: "GH" }, resolve("custom", TODAY, { from: "2026-11-01", to: "2026-11-10" })!, "pro", TODAY);
    expect(c.quick[0].href).toBe("/dashboard/analytics?country=GH");
    expect(Object.fromEntries(new URL(c.quick[2].href, "https://x").searchParams)).toEqual({ country: "GH", range: "30" });
    expect(c.custom).toMatchObject({ current: true, from: "2026-11-01", to: "2026-11-10" });
  });
});

import { startOfDayIso } from "@/lib/range";
describe("where a day starts", () => {
  it("is midnight in the owner's time zone, as a UTC time", () => {
    expect(startOfDayIso("2026-11-23", "UTC")).toBe("2026-11-23T00:00:00.000Z");
    expect(startOfDayIso("2026-11-23", "Africa/Lagos")).toBe("2026-11-22T23:00:00.000Z"); // UTC+1
    expect(startOfDayIso("2026-11-23", "Africa/Nairobi")).toBe("2026-11-22T21:00:00.000Z"); // UTC+3
    expect(startOfDayIso("2026-11-23", "America/New_York")).toBe("2026-11-23T05:00:00.000Z"); // UTC-5 in winter
    expect(startOfDayIso("2026-07-15", "America/New_York")).toBe("2026-07-15T04:00:00.000Z"); // UTC-4 in summer
    expect(startOfDayIso("2026-11-23", "Not/AZone")).toBe("2026-11-23T00:00:00.000Z");
  });
});
