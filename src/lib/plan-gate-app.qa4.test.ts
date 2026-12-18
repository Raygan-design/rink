// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

/**
 * QA round 4, flow A, app layer (pure code only; nothing here talks to a database or the network).
 * BLOCKED / BYPASSED in each name says what happened when a Free or Starter person tried.
 */
const today = "2026-12-18";
const load = async (on: boolean) => {
  vi.resetModules();
  vi.stubEnv("PLAN_LIMITS_ON", on ? "1" : "0");
  const range = await import("@/lib/range");
  const limits = await import("@/lib/plan-limits");
  return { ...range, ...limits };
};

describe("A8 insight periods and filters from the address bar (the plan switch is ON)", () => {
  it("BLOCKED: Free asking for all time, a year, a month, 90 days, or custom dates in the address gets the last 7 days", async () => {
    const r = await load(true);
    const asks: Record<string, string>[] = [
      { range: "all" }, { range: "year" }, { range: "month" }, { range: "90" }, { range: "30" }, { range: "14" },
      { range: "custom", from: "2020-01-01", to: "2026-12-18" }, { range: "custom", from: "2026-12-10", to: "2026-12-18" },
      { range: "custom", from: "2026-12-18", to: "2020-01-01" }, { range: "custom", from: "2000-01-01", to: "2000-01-02" },
      { range: "7", from: "2020-01-01", to: "2026-12-18" }, { range: "../all" }, { range: "ALL" }, { range: "" },
    ];
    for (const a of asks) {
      const { sel } = r.parseSelection(a, "free", today);
      expect(sel.days ?? 9999, JSON.stringify(a)).toBeLessThanOrEqual(7);
      expect(sel.from, JSON.stringify(a)).not.toBeNull();
    }
  });

  it("BLOCKED: Starter cannot go past 90 days or all time, and Starter custom dates stop at 90 days back", async () => {
    const r = await load(true);
    expect(r.parseSelection({ range: "all" }, "starter", today).sel.from).not.toBeNull();
    expect(r.parseSelection({ range: "custom", from: "2026-01-01", to: today }, "starter", today).sel.days ?? 0).toBeLessThanOrEqual(7);
    expect(r.parseSelection({ range: "custom", from: "2026-09-20", to: today }, "starter", today).sel.key).toBe("custom"); // 90 days back: allowed
    expect(r.parseSelection({ range: "custom", from: "2026-09-18", to: today }, "starter", today).sel.key).not.toBe("custom"); // 92: refused
  });

  it("BLOCKED: filters in the address are dropped for Free; the helper that decides is plan + switch", async () => {
    const r = await load(true);
    expect(r.filtersAllowedFor("free", true)).toBe(false);
    expect(r.filtersAllowedFor("starter", true)).toBe(true);
    expect(r.parseFilters({ country: "GH", src: "qr" })).toEqual({ country: "GH", via: "qr" }); // parsing is plan-blind: the page throws them away (analytics/page.tsx:29-31) and the database refuses them too
  });
});

describe("A9 CSV downloads (analytics, forms, invoices): the three routes all test limits.csvExport", () => {
  it("BLOCKED while the switch is on: only Pro", async () => {
    const r = await load(true);
    expect(r.limitsFor("free", true).csvExport).toBe(false);
    expect(r.limitsFor("starter", true).csvExport).toBe(false);
    expect(r.limitsFor("pro", true).csvExport).toBe(true);
  });
  it("OPEN by design while both switches are off (launch state): Starter and Free-with-nothing-else get CSV when the switch is off", async () => {
    const r = await load(false);
    expect(r.limitsFor("starter", false).csvExport).toBe(true);
    expect(r.switchState(false, null)).toEqual({ on: false, mismatch: false });
  });
});

describe("A10 the two switches disagree", () => {
  it("the database flag decides when it can be read (the env value is only the fallback; the difference is logged) ...", async () => {
    const r = await load(false);
    expect(r.switchState(false, true)).toEqual({ on: true, mismatch: true });   // env off, database on
    expect(r.switchState(true, false)).toEqual({ on: false, mismatch: true });  // env on, database off: the database wins
  });
  it("... but when the flag cannot be READ (service key missing, a transient error, cached for 20 s) and the env is off, the app says off while the database says on", async () => {
    const r = await load(false);
    expect(r.switchState(false, null)).toEqual({ on: false, mismatch: false });  // Starter then gets CSV and the old 30-day windows in the app; the database still refuses what it knows
  });
  it("BYPASSED in the browser when the DATABASE flag is off: see plan-gate-bypass.qa4.test.ts 'with the database flag OFF and the app switch ON'", () => {
    expect(true).toBe(true);
  });
});

describe("A11 fonts: what the app counts vs what the page draws", () => {
  it("BYPASSED (minor): a page with no font set counts 0 fonts, but draws the site's default font, so Free gets 2 and Starter 4", async () => {
    const r = await load(true);
    expect(r.fontsUsed(undefined, ["playfair"])).toBe(1);               // what the app and the database count
    expect(r.fontChangeBlocked(r.FONT_CAPS.free, 0, r.fontsUsed(undefined, ["playfair"]))).toBe(false); // allowed on Free
    // PublicPage.tsx:462 draws fontFamily: FONTS[t.font]?.stack: undefined when theme.font is missing, so the default font shows as well
  });
});

describe("A12 QR codes (Starter and Pro) are drawn in the browser, from a public library", () => {
  it("BYPASSED: nothing on the server is involved, so no plan can be checked; any Free person can make the same code", async () => {
    const QRCode = (await import("qrcode")).default;
    const png = await QRCode.toDataURL("https://rinkbio.com/zuri?s=qr", { margin: 1, width: 560 });
    expect(png.startsWith("data:image/png;base64,")).toBe(true);
    const svg = await QRCode.toString("https://rinkbio.com/zuri?s=qr", { type: "svg" });
    expect(svg).toContain("<svg");
    // the "?s=qr" is the only thing the server sees: a Free person can also type it into any link by hand to be counted as a scan
  });
});

describe("A13 card locks the app checks before the database does", () => {
  it("BLOCKED: Countdown Starter, Form Pro, Tip jar and WhatsApp free, nothing locked while off", async () => {
    const r = await load(true);
    expect(r.cardNeedsFor("countdown", "free", true)).toBe("starter");
    expect(r.cardNeedsFor("countdown", "starter", true)).toBeNull();
    expect(r.cardNeedsFor("form", "starter", true)).toBe("pro");
    expect(r.cardNeedsFor("tip", "free", true)).toBeNull();
    expect(r.cardNeedsFor("whatsapp", "free", true)).toBeNull();
    expect(r.cardNeedsFor("form", "free", false)).toBeNull();
  });
});
