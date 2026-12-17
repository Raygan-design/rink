import { describe, expect, it } from "vitest";
import { nextMonthStart } from "@/lib/plan-gate";

describe("plan gate", () => {
  it("says when a monthly count starts again", () => {
    expect(nextMonthStart(new Date("2026-12-16T10:00:00Z"))).toBe("1 January");
    expect(nextMonthStart(new Date("2026-01-31T23:59:00Z"))).toBe("1 February");
  });
});
