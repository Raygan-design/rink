import { describe, expect, it } from "vitest";
import { canChangePref, cleanPrefs, emailPref, PREF_GROUPS, PREF_KEYS } from "@/lib/email-prefs";

describe("emailPref", () => {
  it("uses the default when nothing is saved", () => {
    expect(emailPref(undefined, "billing_receipts")).toBe(true);
    expect(emailPref({}, "form_answers")).toBe(true);
    expect(emailPref(null, "news")).toBe(false);
  });
  it("uses the saved choice", () => {
    expect(emailPref({ form_answers: false }, "form_answers")).toBe(false);
    expect(emailPref({ billing_receipts: "no" }, "billing_receipts")).toBe(true);
  });
  it("keeps locked rows on", () => {
    expect(emailPref({ billing_problems: false, account_security: false }, "billing_problems")).toBe(true);
    expect(emailPref({ account_security: false }, "account_security")).toBe(true);
  });
});

describe("cleanPrefs", () => {
  it("keeps only known keys with booleans", () => {
    expect(cleanPrefs({ form_answers: false, bogus: true, billing_receipts: "x", news: true })).toEqual({ form_answers: false, news: true });
  });
  it("handles junk", () => {
    expect(cleanPrefs(null)).toEqual({});
    expect(cleanPrefs([true])).toEqual({});
    expect(cleanPrefs("x")).toEqual({});
  });
});

describe("which rows can change", () => {
  it("only the live, unlocked rows", () => {
    expect(PREF_KEYS.filter(canChangePref).sort()).toEqual(["billing_receipts", "form_answers"]);
    expect(canChangePref("nope")).toBe(false);
  });
  it("has the groups in order", () => {
    expect(PREF_GROUPS.map((g) => g.id)).toEqual(["account", "billing", "forms", "invoices", "page", "news"]);
  });
});

