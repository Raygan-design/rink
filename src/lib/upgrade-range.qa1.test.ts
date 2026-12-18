import { describe, it, expect, vi } from "vitest";
describe("insight range tags with paid limits ON", () => {
  it("Starter covers 90 days, Pro the rest", async () => {
    vi.stubEnv("PLAN_LIMITS_ON", "1");
    vi.resetModules();
    const { buildControls, parseSelection } = await import("@/lib/range");
    const today = "2026-12-18";
    const sel = parseSelection({}, "free", today).sel;
    const c = buildControls("/dashboard/analytics", {}, sel, "free", today);
    const tags = Object.fromEntries([...c.quick, ...c.more].map((m) => [m.label, m.lock]));
    console.log(JSON.stringify(tags), "custom:", c.custom.lock);
    expect(tags["Last 90 days"]).toBe("Starter");
    expect(tags["Last 14 days"]).toBe("Starter");
    expect(tags["All time"]).toBe("Pro");
  });
});
