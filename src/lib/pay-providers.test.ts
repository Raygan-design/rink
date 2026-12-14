import { describe, expect, it } from "vitest";
import { PAY_COUNTRIES, branchWanted, countryFor, suggest } from "./pay-providers";

describe("pay providers", () => {
  it("lists banks from many African countries and has no duplicate names inside a country", () => {
    expect(PAY_COUNTRIES.length).toBeGreaterThan(40);
    for (const c of PAY_COUNTRIES) {
      expect(new Set(c.banks).size).toBe(c.banks.length);
      expect(new Set(c.mobile).size).toBe(c.mobile.length);
    }
  });
  it("starts with the owner's country and also finds other countries by bank or country name", () => {
    const gh = countryFor("GHS");
    expect(suggest("bank", gh, "")[0].here).toBe(true);
    expect(suggest("bank", gh, "kcb").some((o) => o.country === "Kenya")).toBe(true);
    expect(suggest("bank", gh, "uganda").every((o) => o.country === "Uganda")).toBe(true);
  });
  it("mobile money shows only the owner's country until they search", () => {
    const gh = countryFor("GHS");
    expect(new Set(suggest("mobile_money", gh, "").map((o) => o.country))).toEqual(new Set(["Ghana"]));
    expect(suggest("mobile_money", gh, "m-pesa").some((o) => o.country === "Kenya")).toBe(true);
    // South Africa has no mobile money listed, so they see every country instead of an empty list
    expect(suggest("mobile_money", countryFor("ZAR"), "").length).toBeGreaterThan(10);
  });
  it("Nigerian wallet apps can be found as banks too", () => {
    expect(suggest("bank", countryFor("NGN"), "opay").map((o) => o.name)).toContain("OPay");
  });
  it("asks for a branch up front only where banks usually want one", () => {
    expect(branchWanted("KCB Bank", countryFor("GHS"))).toBe(true);
    expect(branchWanted("GCB Bank", countryFor("GHS"))).toBe(false);
    expect(branchWanted("Some typed bank", countryFor("KES"))).toBe(true);
  });
});
