import { FONT_CAPS } from "@/lib/plan-limits";
import { describe, expect, it } from "vitest";
import { PLANS, priceOf } from "@/lib/plans";
import { PRICES } from "@/lib/currency";
import { billedFor, billedLine, chargeFor, momoAmount, momoBoth, momoLine, saveTag, saveYearLine } from "@/lib/billing";

describe("plan copy (one source)", () => {
  it("lists Free, Starter and Pro in that order", () => expect(PLANS.map((p) => p.key)).toEqual(["free", "starter", "pro"]));
  it("never says soon or coming soon on a plan", () => {
    const all = JSON.stringify(PLANS);
    expect(all).not.toMatch(/soon/i);
    expect(PLANS.every((p) => p.features.every((f) => !("soon" in f)))).toBe(true);
  });
  it("keeps features that are not live out of the cards", () => {
    const all = PLANS.flatMap((p) => p.features.map((f) => f.t)).join("|");
    expect(all).not.toMatch(/passwords? and expiry/i);
    // the font numbers are not on the cards any more ("Basic / More / Full page customisation"); they show on the font locks
    expect(all).toMatch(/Basic page customisation/);
    expect(FONT_CAPS.free).toBe(1);
    expect(FONT_CAPS.starter).toBe(3);
  });
  it("has the same prices as the price table", () => {
    for (const p of PLANS.filter((x) => x.key !== "free")) {
      expect([p.yearly, p.monthly]).toEqual(PRICES.USD[p.key as "starter" | "pro"]);
      expect(priceOf(p, "USD", true)).toBe(p.yearly);
      expect(priceOf(p, "USD", false)).toBe(p.monthly);
    }
  });
});

describe("the price line and the toggle follow PRICES", () => {
  it("monthly says Billed monthly, yearly says what you pay once", () => {
    expect(billedFor("starter", "USD", "monthly")).toBe("Billed monthly");
    expect(billedFor("starter", "USD", "yearly")).toBe(`US$${PRICES.USD.starter[0] * 12} billed yearly`);
    expect(billedFor("pro", "USD", "yearly")).toBe("US$72 billed yearly");
    expect(billedLine("yearly", "GHS", 432)).toBe("GH₵432 billed yearly");
  });
  it("shows the yearly saving in money", () => {
    expect(saveYearLine("starter", "USD")).toBe("Save US$12 a year");
    expect(saveYearLine("pro", "USD")).toBe("Save US$24 a year");
    expect(saveYearLine("pro", "USD")).toBe(`Save US$${(PRICES.USD.pro[1] - PRICES.USD.pro[0]) * 12} a year`);
  });
  it("the Yearly pill amount comes from PRICES", () => {
    const pct = (k: "starter" | "pro") => Math.round((1 - PRICES.USD[k][0] / PRICES.USD[k][1]) * 100);
    expect(saveTag(["starter", "pro"], "USD")).toBe(`Save ${Math.max(pct("starter"), pct("pro"))}%`);
    expect(saveTag(["starter", "pro"], "USD")).toBe("Save 25%");
    expect(saveTag(["pro"], "GHS")).toBe("Save 25%");
  });
  it("mobile money lines use the same wording as the plans", () => {
    expect(momoAmount("starter", "yearly")).toBe("GH₵36 a month, GH₵432 billed yearly");
    expect(momoAmount("pro", "monthly")).toBe("GH₵96 a month, billed monthly");
    expect(momoLine("pro", "monthly")).toBe("Mobile money in Ghana: GH₵96 a month, billed monthly.");
    expect(momoBoth("monthly")).toContain("Starter GH₵48 a month");
    expect(chargeFor("starter", "GHS", "yearly")).toBe(432);
  });
});
