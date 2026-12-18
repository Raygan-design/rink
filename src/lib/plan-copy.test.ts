import { describe, expect, it } from "vitest";
import { fontsLine, lockForRefusal, LOCKS } from "@/lib/plan-copy";
import { friendlyDbError } from "@/lib/plan-limits";

describe("lockForRefusal", () => {
  it("maps the server's plan refusals to the lock window", () => {
    expect(lockForRefusal(friendlyDbError("plan_feature:fonts", "free"))).toBe("fonts");
    expect(lockForRefusal(friendlyDbError("plan_feature:fonts", "starter"))).toBe("fontsMore");
    expect(lockForRefusal(friendlyDbError("plan_feature:background_photo", "free"))).toBe("photoBg");
    expect(lockForRefusal(friendlyDbError("plan_feature:filters", "free"))).toBe("insightFilters");
  });
  it("leaves other errors alone", () => {
    expect(lockForRefusal("We couldn’t save your page.")).toBeNull();
    expect(lockForRefusal(undefined)).toBeNull();
  });
  it("shows the font numbers from the plan table", () => {
    expect(fontsLine).toBe("Free: 1 font to choose from. Starter: 3. Pro: all 6.");
    expect(LOCKS.fonts.reason).toContain("Starter has 3");
  });
});
