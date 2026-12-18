import { describe, expect, it } from "vitest";

import { formerPlan } from "@/lib/plan-gate";

describe("formerPlan", () => {
  it("is nothing when no plan was ever paid for", () => {
    expect(formerPlan([])).toBeUndefined();
    expect(formerPlan([{ plan: "starter", status: "failed", created_at: "2026-11-01T00:00:00Z" }])).toBeUndefined();
  });
  it("names the last paid plan and the day it ended", () => {
    const f = formerPlan([{ plan: "starter", status: "paid", created_at: "2026-11-05T00:00:00Z", period_end: "2026-12-05T00:00:00Z" }]);
    expect(f).toEqual({ plan: "starter", endedOn: "5 December", ranOut: false });
  });
  it("says the plan ran out when a payment failed after the last paid one", () => {
    const f = formerPlan([
      { plan: "pro", status: "paid", created_at: "2026-11-05T00:00:00Z", period_end: "2026-12-05T00:00:00Z" },
      { plan: "pro", status: "failed", created_at: "2026-12-05T01:00:00Z" },
    ]);
    expect(f?.plan).toBe("pro");
    expect(f?.ranOut).toBe(true);
  });
});
