import { describe, expect, it } from "vitest";
import { billingCurrency } from "./currency";
import { addPeriod, canRemove, chargeFor, chargeOrder, expiryState, ghanaNumber, maskCard, maskMomo, subView, type Method, type Sub } from "./billing";

const m = (o: Partial<Method>): Method => ({ id: "a", kind: "card", brand: "visa", last4: "4242", masked: "Visa ending 4242", exp_month: 8, exp_year: 2028, nickname: null, is_default: false, is_backup: false, ...o });

describe("currency by country", () => {
  it("dollars by default, cedis only for Ghana", () => {
    expect(billingCurrency(null)).toBe("USD");
    expect(billingCurrency("NG")).toBe("USD");
    expect(billingCurrency("gh")).toBe("GHS");
  });
  it("charges twelve months of the yearly rate, or one monthly price", () => {
    expect(chargeFor("pro", "GHS", "yearly")).toBe(840);
    expect(chargeFor("pro", "GHS", "monthly")).toBe(85);
    expect(chargeFor("pro", "USD", "yearly")).toBe(72);
  });
});
describe("methods", () => {
  it("masks cards and phone numbers", () => {
    expect(maskCard("visa", "4242")).toBe("Visa ending 4242");
    expect(maskMomo("mtn", "024 123 4567")).toBe("MTN MoMo 024 *** 4567");
    expect(maskMomo("telecel", "+233201234567")).toBe("Telecel Cash 020 *** 4567");
  });
  it("accepts Ghana numbers in the usual ways", () => {
    expect(ghanaNumber("024 123 4567")).toBe("241234567");
    expect(ghanaNumber("+233 24 123 4567")).toBe("241234567");
    expect(ghanaNumber("0241234567")).toBe("241234567");
    expect(ghanaNumber("12345")).toBeNull();
    expect(ghanaNumber("0341234567")).toBeNull();
  });
  it("knows expired and expiring cards", () => {
    expect(expiryState(m({ exp_month: 8, exp_year: 2026 }), new Date("2026-09-01T00:00:00Z"))).toBe("expired");
    expect(expiryState(m({ exp_month: 8, exp_year: 2026 }), new Date("2026-08-31T00:00:00Z"))).toBe("soon");
    expect(expiryState(m({ exp_month: 12, exp_year: 2026 }), new Date("2026-11-15T00:00:00Z"))).toBe("soon");
    expect(expiryState(m({ exp_month: 12, exp_year: 2028 }), new Date("2026-11-15T00:00:00Z"))).toBe("ok");
    expect(expiryState(m({ kind: "momo", exp_month: null, exp_year: null }))).toBe("ok");
  });
  it("blocks removing the default or the only method", () => {
    const a = m({ id: "a", is_default: true }), b = m({ id: "b" });
    expect(canRemove([a, b], "b", true)).toEqual({ ok: true });
    expect(canRemove([a, b], "a", true)).toEqual({ ok: false, why: "default" });
    expect(canRemove([a], "a", true)).toEqual({ ok: false, why: "only" });
    expect(canRemove([a], "a", false)).toEqual({ ok: true });
  });
  it("charges the default, then the backup, skipping expired cards", () => {
    const d = m({ id: "d", is_default: true }), k = m({ id: "k", kind: "momo", brand: "mtn", is_backup: true, exp_month: null, exp_year: null });
    expect(chargeOrder([d, k]).map((x) => x.id)).toEqual(["d", "k"]);
    const old = m({ id: "d", is_default: true, exp_month: 1, exp_year: 2020 });
    expect(chargeOrder([old, k]).map((x) => x.id)).toEqual(["k"]);
  });
});
describe("plan state", () => {
  const sub = (o: Partial<Sub>): Sub => ({ plan: "pro", period: "yearly", currency: "GHS", amount: 840, status: "active", period_end: "2027-12-05T00:00:00Z", cancel_at_period_end: false, method_id: "a", last_failed_at: null, ...o });
  it("tells the states apart", () => {
    const now = new Date("2026-12-05T00:00:00Z");
    expect(subView(null, [], now)).toBe("free");
    expect(subView(sub({}), [m({})], now)).toBe("active");
    expect(subView(sub({ cancel_at_period_end: true }), [m({})], now)).toBe("ending");
    expect(subView(sub({ status: "past_due" }), [m({})], now)).toBe("failed");
    const momo = m({ kind: "momo", brand: "mtn", exp_month: null, exp_year: null });
    expect(subView(sub({ period_end: "2026-12-07T00:00:00Z" }), [momo], now)).toBe("ends_soon");
    expect(subView(sub({ period_end: "2026-12-30T00:00:00Z" }), [momo], now)).toBe("active");
  });
  it("adds a month or a year", () => {
    expect(addPeriod(new Date("2026-12-05T00:00:00Z"), "yearly").toISOString().slice(0, 10)).toBe("2027-12-05");
    expect(addPeriod(new Date("2026-12-05T00:00:00Z"), "monthly").toISOString().slice(0, 10)).toBe("2027-01-05");
  });
});
