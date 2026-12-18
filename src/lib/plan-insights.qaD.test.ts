// QA-D: Insights periods, filters, exports and QR, app layer (pure functions and the source of the screens).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";

type Range = typeof import("@/lib/range");
let R: Range;
const TODAY = "2026-12-18";
beforeAll(async () => {
  vi.stubEnv("PLAN_LIMITS_ON", "1"); // paid limits ON: Free 7 days, Starter 90, Pro all time
  vi.resetModules();
  R = await import("@/lib/range");
});
const src = (p: string) => readFileSync(p, "utf8");
const sel = (plan: "free" | "starter" | "pro", p: Record<string, string>, today = TODAY) => R.parseSelection(p, plan, today);

describe("INSIGHTS period from the address (?range= ?from= ?to=)", () => {
  it("BLOCKED: Free cannot open 14, 30, 90, 365, year, all, last month; each falls back to 7 days and says why", () => {
    for (const range of ["14", "30", "90", "365", "year", "all", "lastmonth"]) {
      const r = sel("free", { range });
      expect(r.sel.days, range).toBe(7);
      expect(r.blocked, range).not.toBeNull();
    }
  });
  it("BLOCKED: Free custom dates, even a one-day window inside the last 7 days (Custom is a Starter feature)", () => {
    const r = sel("free", { range: "custom", from: "2026-12-17", to: "2026-12-18" });
    expect(r.blocked).not.toBeNull();
    expect(r.sel.key).toBe("7");
  });
  it("BLOCKED: Free cannot sneak a long window past `range=7` plus from/to (from/to are read only when range=custom)", () => {
    const r = sel("free", { range: "7", from: "2026-01-01", to: "2026-12-18" });
    expect(r.sel.from).toBe("2026-12-12");
  });
  it("BLOCKED: Starter custom: day 90 back is the last allowed day, day 91 is refused; reversed dates are swapped, future `to` is clamped", () => {
    expect(sel("starter", { range: "custom", from: R.addDays(TODAY, -89), to: TODAY }).blocked).toBeNull();
    expect(sel("starter", { range: "custom", from: R.addDays(TODAY, -90), to: TODAY }).blocked).not.toBeNull();
    // old start, short window: still refused because the START is older than 90 days
    expect(sel("starter", { range: "custom", from: R.addDays(TODAY, -100), to: R.addDays(TODAY, -95) }).blocked).not.toBeNull();
    expect(sel("starter", { range: "custom", from: "2026-12-18", to: "2027-12-18" }).sel.to).toBe(TODAY);
  });
  it("BLOCKED: junk values (impossible dates, huge years, arrays, SQL) fall back to 7 days without an error", () => {
    for (const p of [{ range: "custom", from: "2026-02-30", to: TODAY }, { range: "custom", from: "0001-01-01", to: TODAY }, { range: "custom", from: "' or 1=1", to: TODAY }, { range: "all; drop", from: "", to: "" }]) {
      const r = sel("starter", p as never);
      expect(r.sel.days).toBeGreaterThan(0);
      expect(r.sel.days).toBeLessThanOrEqual(90);
    }
  });
  it("BY DESIGN: month / year are allowed while they still fit the plan (Free on 5 Dec: 'This month' is 5 days; Starter on 20 Jan: 'This year' is 20 days)", () => {
    expect(sel("free", { range: "month" }, "2026-12-05").blocked).toBeNull();
    expect(sel("free", { range: "month" }, "2026-12-08").blocked).not.toBeNull();
    expect(sel("starter", { range: "year" }, "2027-03-31").blocked).toBeNull();   // 90 days
    expect(sel("starter", { range: "year" }, "2027-04-01").blocked).not.toBeNull(); // 91 days
  });
  it("BYPASS of 1 day by time zone (LOW): the screen's 'today' comes from the rink_tz cookie, which the person sets, so a UTC-12 cookie sees the oldest day a UTC+14 cookie would not", () => {
    const now = Date.UTC(2026, 11, 18, 12, 0, 0); // 18 Dec 12:00 UTC
    const east = R.todayIn("Pacific/Kiritimati", now); // UTC+14 -> 19 Dec
    const west = R.todayIn("Etc/GMT+12", now);         // UTC-12 -> 18 Dec 00:00
    const fromEast = R.addDays(east, -6), fromWest = R.addDays(west, -6);
    expect(east).toBe("2026-12-19");
    expect(west).toBe("2026-12-18");
    // Free sees 12 Dec onward with the west cookie, 13 Dec onward with the east cookie: the cookie moves the window by up to a day
    expect(fromWest < fromEast).toBe(true);
  });
});

describe("INSIGHTS filters from the address", () => {
  it("BLOCKED on the screens: Free drops src, country, device, city, browser and os before querying (page and per-link screens)", () => {
    for (const f of ["src/app/dashboard/analytics/page.tsx", "src/app/dashboard/analytics/[id]/page.tsx"]) {
      const s = src(f);
      expect(s, f).toMatch(/filtersLocked \? \{\} : askedFilters/);
      expect(s, f).toMatch(/filtersLocked \? \{ \.\.\.sp, src: undefined, country: undefined, device: undefined, city: undefined, browser: undefined, os: undefined \}/);
    }
    // parseFilters reads only those six names, so no other query key can reach the database
    const f = R.parseFilters({ country: "GH", ref: "x", direct: "1", tag: "t", via: "qr" } as never);
    expect(Object.keys(f)).toEqual(["country"]);
  });
  it("BLOCKED: the CSV route refuses Free and Starter before reading any rows (Pro only), with both switches considered", () => {
    const s = src("src/app/dashboard/analytics/export/route.ts");
    expect(s.indexOf("effectiveLimits(plan)).csvExport")).toBeGreaterThan(-1);
    expect(s.indexOf("effectiveLimits(plan)).csvExport")).toBeLessThan(s.indexOf("page_views"));
  });
});

describe("HOME and other screens", () => {
  it("BLOCKED: Home reads no period from the address (only welcome and skipped); the chart is 7 days, or 30 when the plan keeps 30+", () => {
    const s = src("src/app/dashboard/page.tsx");
    expect(s).toMatch(/searchParams: Promise<\{ welcome\?: string; skipped\?: string \}>/);
    expect(s).toMatch(/historyDays >= 30 \? "30" : "7"/);
    expect(s).toMatch(/my_lifetime_totals/); // 'ever' comes from the running counters, not the (windowed) rows
  });
  it("BY DESIGN (decide): all-time totals are still shown on Free: each link's and card's lifetime click count (Links list, editor cards, Home 'ever')", () => {
    expect(src("src/app/dashboard/links/page.tsx")).toMatch(/select\("id, clicks\(count\)"\)/);
    expect(src("src/app/dashboard/editor/page.tsx")).toMatch(/links_overview/); // card totals come from the counters
  });
  it("FIXED: the Smart tab's 'Idea' reads at most the plan's history (Free 7 days), never a flat 30", () => {
    const s = src("src/app/dashboard/editor/page.tsx");
    expect(s).toMatch(/loadEvents\(supabase, Math\.min\(30, limits\.historyDays\), undefined, 5000\)/);
  });
  it("BYPASSED (LOW): the one-line tip beside Sources (ruleTip) is built even when Ideas for you is locked (hideIdeas only hides the list)", () => {
    const s = src("src/lib/stats.ts");
    expect(s).toMatch(/ideas: ideaFacts && !ctx\.ideas\?\.hideIdeas \? ideasFor\(ideaFacts\) : undefined/);
    expect(s).toMatch(/ruleTip: \(ideaFacts && ruleTipFor\(ideaFacts\)\) \|\| undefined/);
  });
  it("FIXED (owner: lock it): the 'QR code scans' panel is locked (Starter) for Free when plans are on", () => {
    expect(src("src/components/insights/InsightsScreen.tsx")).toMatch(/<QrPanel [^\n]*locked=\{qrLocked\}/);
    expect(src("src/app/dashboard/analytics/page.tsx")).toMatch(/qrLocked=\{!qrOpen\}/);
    expect(src("src/components/insights/extra.tsx")).toMatch(/QR scan counts come with Starter/);
    expect(src("src/lib/plan-copy.ts")).toMatch(/qrScans: \{ tag: "Starter"/);
  });
});

describe("QR codes (Starter and Pro): client side only", () => {
  const modal = src("src/components/editor/extras.tsx");
  it("BLOCKED in the UI: the QR picture and the Story image exist only when the signed-in plan is Starter or Pro; no URL parameter opens the modal in a state that skips that", () => {
    expect(modal).toMatch(/const canQr = withQr && !!lock && \(lock\.plan !== "free" \|\| !lock\.enforced\)/);
    expect(modal).toMatch(/\.\.\.\(canQr \? \[\["instagram", "Story image", story\]/);
    for (const f of ["src/components/dashboard/DashNav.tsx", "src/components/links/LinkDataActions.tsx", "src/components/ShareButton.tsx"]) expect(src(f)).not.toMatch(/useSearchParams|searchParams/);
  });
  it("FIXED: with the switch OFF nobody is locked out of QR codes: the provider says whether limits are enforced, and the form page uses the effective switch", () => {
    const lay = src("src/app/dashboard/layout.tsx");
    expect(lay).toMatch(/enforced=\{enforced\}/);
    expect(lay).toMatch(/const enforced = await plansEnforced\(\)/);
    expect(src("src/app/dashboard/forms/[id]/page.tsx")).toMatch(/canQr=\{!enforced \|\| plan !== "free"\}/);
    expect(src("src/app/dashboard/forms/[id]/page.tsx")).toMatch(/canHideCredit=\{!enforced \|\| plan !== "free"\}/);
  });
  it("BYPASSED (cannot be fixed in code): the code is a plain address + ?s=qr made in the browser; any QR tool makes the same code and the scans still count as QR (s=qr)", () => {
    expect(modal).toMatch(/url \+ \(url\.includes\("\?"\) \? "&" : "\?"\) \+ "s=qr"/);
    expect(modal).toMatch(/import QRCode from "qrcode"/); // the generator ships to every plan's browser
  });
});

describe("DOWNLOAD MY DATA (Settings → Delete account) vs Pro-only CSV", () => {
  const s = src("src/app/dashboard/settings/export/route.ts");
  it("BY DESIGN (but a real CSV substitute): any plan gets ALL form answers, ALL invoices, clients and payments as JSON, with no plan check", () => {
    expect(s).not.toMatch(/getPlan|plan-limits|csvExport|planNow/);
    expect(s).toMatch(/form_answers/);
    expect(s).toMatch(/"invoices"/);
  });
  it("BLOCKED: it does NOT include click or page-view history, so it is not a way around the 7 or 90 day Insights limit or the Insights CSV", () => {
    expect(s).not.toMatch(/"clicks"|page_views|"clicks"/);
    expect(s).toMatch(/Click-by-click history is left out/);
  });
});

describe("RAW ROWS (database): Free and Starter only read their history window (migration 0063)", () => {
  it("FIXED: 0063 replaces both policies with a window (history_days_of); proven on a real database in plan-fonts-history.0063.sql.test.ts", () => {
    const m = src("supabase/migrations/0063_fonts_and_click_history.sql");
    expect(m).toMatch(/create policy "read own clicks" on public\.clicks for select/);
    expect(m).toMatch(/create policy "read own views" on public\.page_views for select/);
    expect(m).toMatch(/history_days_of/);
  });
});

describe("'Made with Rink' on public invoice and form pages", () => {
  it("BLOCKED: the server forces the credit on for Free at render time, so a saved credit:false has no effect (only when plans are enforced)", () => {
    expect(src("src/app/i/[slug]/page.tsx")).toMatch(/plan === "free" && \(await plansEnforced\(\)\) \? \{ \.\.\.lookOf\(inv, billing\), credit: true \}/);
    expect(src("src/app/f/[slug]/page.tsx")).toMatch(/plan === "free" && \(await plansEnforced\(\)\) \? \{ \.\.\.form\.look, credit: true \}/);
  });
  it("FIXED: while the switch is OFF nobody is forced: both checks also ask plansEnforced()", () => {
    for (const f of ["src/app/i/[slug]/page.tsx", "src/app/f/[slug]/page.tsx"]) expect(src(f), f).toMatch(/plansEnforced/);
    expect(src("src/lib/plan-copy.ts")).not.toMatch(/off your page, invoices/); // no plan copy promises hiding it on the bio page
  });
  it("BY DESIGN (decide): the bio page itself always says 'Made with Rink' on every plan (planner p_footer says Starter removes it; nothing hides it)", () => {
    expect(src("src/components/public/PublicPage.tsx")).toMatch(/Made with \{SITE\.displayName\}/);
    expect(src("src/components/public/PublicPage.tsx")).not.toMatch(/hideCredit|\.credit\b/);
  });
});

describe("Smart tab copy contradicts the rule", () => {
  it("FIXED: the editor says paused and kept safe (not 'keep working'), with a calm notice and an Upgrade button", () => {
    const s = src("src/components/smart/SmartEditor.tsx");
    expect(s).not.toMatch(/Your rules keep working/);
    expect(s).not.toMatch(/Extra rules still work/);
    expect(s).toMatch(/paused and kept safe/);
    expect(s).toMatch(/<SmartPausedNotice count=\{pausedCount\(rules\)\}/);
    expect(src("src/lib/smart.ts")).toMatch(/They are safe, and come back when you move to Pro\./);
    expect(src("src/components/dashboard/HomeScreen.tsx")).toMatch(/<SmartPausedNotice count=\{d\.pausedRules\} dismissable/);
    expect(src("src/lib/billing-rules.ts")).toMatch(/paused_by_plan: true/);
  });
});
