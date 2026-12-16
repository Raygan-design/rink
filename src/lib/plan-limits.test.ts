import { describe, expect, it } from "vitest";
import { friendlyDbError, LAUNCH_LIMITS, PAID_LIMITS } from "@/lib/plan-limits";

describe("plan limits", () => {
  it("paid numbers match the pricing planner", () => {
    expect(PAID_LIMITS.free).toMatchObject({ invoicesMonth: 0, forms: 0, clients: 0, historyDays: 7, smartRules: 0 });
    expect(PAID_LIMITS.starter).toMatchObject({ invoicesMonth: 10, forms: 4, answersMonth: 500, clients: 10, templates: 1, historyDays: 90, smartRules: 0 });
    expect(PAID_LIMITS.pro).toMatchObject({ invoicesMonth: null, forms: null, answersMonth: null, clients: null, templates: null, allTime: true });
  });

  it("analytics downloads are Pro only once paid plans are on", () => {
    expect(PAID_LIMITS.starter.csvExport).toBe(false);
    expect(PAID_LIMITS.pro.csvExport).toBe(true);
  });

  it("before the switch nothing about invoices, forms, answers or clients is limited", () => {
    for (const p of ["free", "starter", "pro"] as const) {
      expect(LAUNCH_LIMITS[p]).toMatchObject({ invoicesMonth: null, forms: null, answersMonth: null, clients: null });
    }
  });

  it("explains each limit in plain words", () => {
    expect(friendlyDbError("plan_limit:invoices:0", "free")).toMatch(/Starter/);
    expect(friendlyDbError("plan_limit:forms:4", "starter")).toMatch(/Pro gives you more/);
    expect(friendlyDbError("plan_limit:clients:10", "starter")).toMatch(/clients/);
    expect(friendlyDbError("plan_limit:answers:500", "starter")).toMatch(/isn't taking answers/);
  });
});
