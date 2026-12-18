// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

/** QA5 S5: the app switch (PLAN_LIMITS_ON) and the database flag disagreeing, in both directions. */
let flagRow: { on_: boolean } | null = { on_: false }; let flagErr: unknown = null; let admin = true; let reads = 0;
const sentry = vi.fn();
vi.mock("@sentry/nextjs", () => ({ captureMessage: (...a: unknown[]) => sentry(...a) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  hasAdmin: () => admin,
  createAdmin: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => { reads++; return { data: flagErr ? null : flagRow, error: flagErr }; } }) }) }) }),
}));
const fakeSb = (plan: string) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { plan } }) }) }) }) }) as never;

async function load(env: string | undefined) {
  vi.resetModules(); if (env === undefined) delete process.env.PLAN_LIMITS_ON; else process.env.PLAN_LIMITS_ON = env;
  return { sw: await import("@/lib/plan-switch-server"), pl: await import("@/lib/plan-limits") };
}
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); flagRow = { on_: false }; flagErr = null; admin = true; reads = 0; });

describe("S5 two switches", () => {
  it("every combination: what is enforced, is the line logged", async () => {
    const rows: string[] = [];
    for (const [env, db] of [["1", false], ["1", true], [undefined, true], [undefined, false], ["1", null], [undefined, null]] as const) {
      vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-19T10:00:00Z"));
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      flagRow = db === null ? null : { on_: db }; flagErr = db === null ? { message: 'relation "public.app_flags" does not exist', code: "42P01" } : null;
      const { sw } = await load(env);
      const on = await sw.plansEnforced();
      rows.push(`env=${env ?? "unset"} db=${db === null ? "table missing/error" : db} -> enforced=${on} logged=${spy.mock.calls.length}${spy.mock.calls[0] ? " :: " + String(spy.mock.calls[0][0]) : ""}`);
      vi.useRealTimers(); spy.mockRestore();
    }
    console.log("S5 plansEnforced matrix\n  " + rows.join("\n  "));
    expect(rows.length).toBe(6);
  });

  it("log throttle (60 s) and cache (20 s)", async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-19T10:00:00Z"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    flagRow = { on_: false }; const { sw } = await load("1");
    await sw.plansEnforced(); await sw.plansEnforced(); const a = spy.mock.calls.length; const r1 = reads;
    vi.setSystemTime(Date.now() + 21_000); await sw.plansEnforced(); const r2 = reads; const b = spy.mock.calls.length;
    vi.setSystemTime(Date.now() + 40_000); await sw.plansEnforced(); const c = spy.mock.calls.length;
    // someone fixes the flag: still the old answer for up to 20 s
    flagRow = { on_: true }; const stale = (await sw.dbPlansFlag());
    vi.setSystemTime(Date.now() + 21_000); const fresh = await sw.dbPlansFlag();
    // a failed read is cached as "unknown" for 20 s even if the flag really is ON
    flagErr = { message: "network", code: "XX" }; vi.setSystemTime(Date.now() + 21_000); const failed = await sw.dbPlansFlag();
    flagErr = null; const stillUnknown = await sw.dbPlansFlag();
    console.log(`S5 throttle/cache: two calls=${a} log(s), db reads=${r1}; +21s => reads=${r2}, logs=${b}; +61s => logs=${c}; flag flipped: cached=${stale} then fresh=${fresh}; read error => ${failed}; right after error clears (cached) => ${stillUnknown}`);
    spy.mockRestore(); expect(a).toBe(1);
  });

  it("no service key", async () => {
    admin = false; flagRow = { on_: true }; const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { sw } = await load(undefined);
    console.log(`S5 no service key, env unset, db really ON: enforced=${await sw.plansEnforced()} logged=${spy.mock.calls.length}`);
    spy.mockRestore();
  });

  it("what the screens (env-only) show vs what the server does (both switches)", async () => {
    const lines: string[] = [];
    for (const [env, db] of [["1", false], [undefined, true]] as const) {
      flagRow = { on_: db }; vi.spyOn(console, "error").mockImplementation(() => {});
      const { sw, pl } = await load(env);
      for (const plan of ["free", "starter"] as const) {
        const now = await sw.planNow(fakeSb(plan), "u");
        lines.push(`env=${env ?? "unset"} db=${db} plan=${plan}: server on=${now.on}; server limits hist=${now.limits.historyDays} smart=${now.limits.smartRules} inv=${now.limits.invoicesMonth} | SCREEN PLAN_LIMITS hist=${pl.PLAN_LIMITS[plan].historyDays} smart=${pl.PLAN_LIMITS[plan].smartRules} inv=${pl.PLAN_LIMITS[plan].invoicesMonth} | UI lock countdown=${pl.cardNeeds("countdown", plan)} form=${pl.cardNeeds("form", plan)} | server lock countdown=${pl.cardNeedsFor("countdown", plan, now.on)} | plansOn()=${pl.plansOn()}`);
      }
      const { pl: p2 } = await load(env);
      lines.push(`   friendlyDbError in this state: starter invoices => "${p2.friendlyDbError("plan_limit:invoices:10", "starter")}" ; free smart rules => "${p2.friendlyDbError("plan_limit:smart_rules:0", "free")}" ; starter history => "${p2.friendlyDbError("plan_limit:history:30", "starter")}"`);
    }
    console.log("S5 screens vs server\n  " + lines.join("\n  "));
    expect(lines.length).toBeGreaterThan(0);
  });
});

describe("ONE SOURCE OF TRUTH: the database flag decides, env is only the fallback", () => {
  const cases = [
    { env: "1", db: false as boolean | null, on: false, mismatch: true },
    { env: undefined, db: true, on: true, mismatch: true },
    { env: "1", db: true, on: true, mismatch: false },
    { env: undefined, db: false, on: false, mismatch: false },
    { env: "1", db: null, on: true, mismatch: false },
    { env: undefined, db: null, on: false, mismatch: false },
  ];
  for (const c of cases) {
    it(`env=${c.env ?? "unset"} db=${c.db} -> enforced=${c.on}, reported=${c.mismatch}`, async () => {
      sentry.mockClear(); const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      flagRow = c.db === null ? null : { on_: c.db }; flagErr = c.db === null ? { message: "missing", code: "42P01" } : null;
      const { sw } = await load(c.env);
      expect(await sw.plansEnforced()).toBe(c.on);
      expect(spy.mock.calls.length).toBe(c.mismatch ? 1 : 0);
      expect(sentry.mock.calls.length).toBe(c.mismatch ? 1 : 0);
      spy.mockRestore();
    });
  }
  it("database ON, env unset: the server gives Starter the paid numbers and the words use them too", async () => {
    flagRow = { on_: true }; vi.spyOn(console, "error").mockImplementation(() => {});
    const { sw, pl } = await load(undefined);
    expect((await sw.planNow(fakeSb("starter"), "u")).limits.invoicesMonth).toBe(10);
    expect(pl.friendlyDbError("plan_limit:invoices:10", "starter")).toMatch(/all 10 invoices/);
    expect(pl.friendlyDbError("plan_limit:smart_rules:0", "starter")).toMatch(/0 Smart page rules/);
  });
  it("a mismatch is reported at most once a minute", async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-19T10:00:00Z")); sentry.mockClear(); vi.spyOn(console, "error").mockImplementation(() => {});
    flagRow = { on_: false }; const { sw } = await load("1");
    await sw.plansEnforced(); await sw.plansEnforced(); vi.setSystemTime(Date.now() + 30_000); await sw.plansEnforced();
    expect(sentry).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + 40_000); await sw.plansEnforced();
    expect(sentry).toHaveBeenCalledTimes(2);
  });
});
