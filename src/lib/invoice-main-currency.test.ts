import { describe, expect, it } from "vitest";
import { mainCurrency } from "./invoice-summary";

describe("mainCurrency", () => {
  it("ignores cancelled invoices", () => {
    expect(mainCurrency([{ currency: "USD", status: "cancelled" }, { currency: "GHS", status: "sent" }])).toBe("GHS");
  });
  it("still answers when everything is cancelled", () => {
    expect(mainCurrency([{ currency: "USD", status: "cancelled" }])).toBe("USD");
  });
  it("falls back to the plan currency with no invoices", () => {
    expect(mainCurrency([], { currency: "NGN" })).toBe("NGN");
  });
});
