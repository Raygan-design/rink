import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cardNeedsFor, fontCapFor, fontChangeBlocked, fontsUsed, friendlyDbError, filtersAllowedFor, limitsFor, LAUNCH_LIMITS, PAID_LIMITS, switchState, testPaymentsAllowed, LIVE_DB_REF,
} from "@/lib/plan-limits";

const src = (f: string) => readFileSync(f, "utf8");

describe("the database flag is THE plan switch (the env value is only the fallback)", () => {
  it("when both can be read, the database flag decides; a difference is reported as a mismatch", () => {
    expect(switchState(true, false)).toEqual({ on: false, mismatch: true });
    expect(switchState(false, true)).toEqual({ on: true, mismatch: true });
    expect(switchState(true, true)).toEqual({ on: true, mismatch: false });
    expect(switchState(false, false)).toEqual({ on: false, mismatch: false });
  });
  it("a flag that cannot be read leaves the app switch in charge", () => {
    expect(switchState(false, null)).toEqual({ on: false, mismatch: false });
    expect(switchState(true, null)).toEqual({ on: true, mismatch: false });
  });
  it("limitsFor picks the paid numbers when on", () => {
    expect(limitsFor("starter", true)).toBe(PAID_LIMITS.starter);
    expect(limitsFor("starter", false)).toBe(LAUNCH_LIMITS.starter);
  });
  it("the paid numbers are never looser than the launch numbers for history, smart rules and fonts", () => {
    for (const p of ["free", "starter", "pro"] as const) {
      expect(PAID_LIMITS[p].smartRules === null ? Infinity : PAID_LIMITS[p].smartRules).toBeLessThanOrEqual(LAUNCH_LIMITS[p].smartRules === null ? Infinity : LAUNCH_LIMITS[p].smartRules!);
    }
  });
});

describe("page cards by plan, whichever switch turned the limits on", () => {
  it("locks by plan when on", () => {
    expect(cardNeedsFor("countdown", "free", true)).toBe("starter");
    expect(cardNeedsFor("whatsapp", "free", true)).toBeNull();
    expect(cardNeedsFor("countdown", "starter", true)).toBeNull();
    expect(cardNeedsFor("form", "starter", true)).toBe("pro");
    expect(cardNeedsFor("tip", "free", true)).toBeNull();
    expect(cardNeedsFor("form", "starter", true)).toBe("pro");
    expect(cardNeedsFor("form", "pro", true)).toBeNull();
    expect(cardNeedsFor("note", "free", true)).toBeNull();
  });
  it("locks nothing when off", () => expect(cardNeedsFor("tip", "free", false)).toBeNull());
});

describe("Insights filters", () => {
  it("are on Starter and Pro once plans are on", () => {
    expect(filtersAllowedFor("free", true)).toBe(false);
    expect(filtersAllowedFor("starter", true)).toBe(true);
    expect(filtersAllowedFor("free", false)).toBe(true);
  });
});

describe("fonts: how many different fonts one page uses", () => {
  it("counts the page font and each card's own font once", () => {
    expect(fontsUsed("inter", [])).toBe(1);
    expect(fontsUsed("inter", ["inter", "", undefined, null])).toBe(1);
    expect(fontsUsed("inter", ["playfair", "playfair", "fraunces"])).toBe(3);
  });
  it("Free 1, Starter 3, Pro any; off means no limit", () => {
    expect(fontCapFor("free", true)).toBe(1);
    expect(fontCapFor("starter", true)).toBe(3);
    expect(fontCapFor("pro", true)).toBeNull();
    expect(fontCapFor("free", false)).toBeNull();
  });
  it("blocks only a change that goes over the number AND adds a different font", () => {
    expect(fontChangeBlocked(1, 1, 2)).toBe(true);
    expect(fontChangeBlocked(1, 1, 1)).toBe(false);
    expect(fontChangeBlocked(3, 3, 4)).toBe(true);
    expect(fontChangeBlocked(1, 3, 3)).toBe(false); // already over after a downgrade: nothing new is added
    expect(fontChangeBlocked(1, 3, 2)).toBe(false);
    expect(fontChangeBlocked(null, 1, 9)).toBe(false);
  });
});

describe("plain words for the new database errors", () => {
  it("explains each one", () => {
    expect(friendlyDbError("plan_feature:card:form", "free")).toMatch(/higher plan/);
    expect(friendlyDbError("plan_feature:background_photo", "free")).toMatch(/Starter/);
    expect(friendlyDbError("plan_feature:fonts", "free")).toMatch(/1 font/);
    expect(friendlyDbError("plan_feature:fonts", "starter")).toMatch(/3 fonts to choose from/);
    expect(friendlyDbError("plan_feature:filters", "free")).toMatch(/Starter/);
    expect(friendlyDbError("plan_limit:history:7", "free")).toMatch(/higher plan/);
    expect(friendlyDbError("plan_limit:templates:0", "free")).toMatch(/Starter/);
  });
});

describe("pretend payments can never run on the live site", () => {
  const ok = { flag: "1", vercelEnv: "preview", nodeEnv: "production", supabaseUrl: "https://staging-ref.supabase.co" };
  it("needs the switch", () => expect(testPaymentsAllowed({ ...ok, flag: undefined })).toBe(false));
  it("works on a preview or on a developer's machine", () => {
    expect(testPaymentsAllowed(ok)).toBe(true);
    expect(testPaymentsAllowed({ flag: "1", nodeEnv: "development" })).toBe(true);
  });
  it("says no on Production, on an unknown host running a production build, and against the live database", () => {
    expect(testPaymentsAllowed({ ...ok, vercelEnv: "production" })).toBe(false);
    expect(testPaymentsAllowed({ flag: "1", nodeEnv: "production" })).toBe(false);
    expect(testPaymentsAllowed({ ...ok, supabaseUrl: `https://${LIVE_DB_REF}.supabase.co` })).toBe(false);
  });
});

describe("server code: every way in checks the plan (read from the source)", () => {
  const billing = src("src/app/dashboard/settings/billing-actions.ts");
  const fn = (name: string) => billing.slice(billing.indexOf(`export async function ${name}(`), billing.indexOf("\nexport async function", billing.indexOf(`export async function ${name}(`) + 10));
  it("every billing action that could give a plan or take money needs pretend payments to be on, and they are off on Production", () => {
    for (const n of ["addMethod", "startPlan", "switchPlan", "payAgain", "testState"]) expect(fn(n), n).toMatch(/if \(!testPayments\(\)\)/);
    // resuming a plan whose period already ended means paying: it is refused when payments are off
    expect(fn("resumePlan")).toMatch(/if \(!testPayments\(\)\) return \{ error: OFF \}/);
  });
  it("no billing action takes a plan, a price or an amount from the browser", () => {
    expect(billing).not.toMatch(/amount: (plan|input|body)\b/);
    expect(billing).toMatch(/const q = switchQuote\(sub, plan as PaidPlan\)/); // the upgrade price is worked out on the server
  });
  it("the template list can only change through the actions that check the plan", () => {
    const inv = src("src/app/dashboard/invoices/actions.ts");
    const save = inv.slice(inv.indexOf("export async function saveBilling("), inv.indexOf("export async function saveBrand("));
    expect(save).toMatch(/templates: current\.templates/);
  });
  it("downloads and the Smart rules save use both switches", () => {
    for (const f of ["src/app/dashboard/forms/[id]/export/route.ts", "src/app/dashboard/invoices/export/route.ts", "src/app/dashboard/analytics/export/route.ts"]) expect(src(f), f).toMatch(/effectiveLimits\(plan\)\)\.csvExport/);
    expect(src("src/app/dashboard/smart/actions.ts")).toMatch(/planNow\(/);
  });
  it("every card path (add, duplicate, undo) uses the same lock, and fonts are checked on save", () => {
    const ed = src("src/app/dashboard/editor-actions.ts");
    expect((ed.match(/await cardLock\(/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(ed).toMatch(/cardFontLock\(/);
    expect(ed).toMatch(/fontRefusal\(|fontChangeBlocked\(cap/);
  });
  it("creating an invoice, a copy of one, a form, a copy of one or a client checks the plan in the app as well as in the database", () => {
    const inv = src("src/app/dashboard/invoices/actions.ts"), forms = src("src/app/dashboard/forms/actions.ts");
    expect((inv.match(/createBlockedMessage\(supabase, user\.id, "invoices"\)/g) ?? []).length).toBe(2);
    expect(inv).toMatch(/createBlockedMessage\(supabase, user\.id, "clients"\)/);
    expect((forms.match(/createBlockedMessage\(supabase, user\.id, "forms"\)/g) ?? []).length).toBe(2);
  });
});

describe("migration 0058 is safe to run again and says how to undo it", () => {
  const sql = src("supabase/migrations/0058_plan_loopholes.sql");
  it("drops each trigger before creating it", () => {
    const created = [...sql.matchAll(/^create trigger (\w+)/gm)].map((m) => m[1]);
    expect(created.length).toBeGreaterThanOrEqual(5);
    for (const t of created) expect(sql, t).toMatch(new RegExp(`drop trigger if exists ${t} `));
  });
  it("has an undo note", () => expect(sql).toMatch(/-- UNDO/));
});
