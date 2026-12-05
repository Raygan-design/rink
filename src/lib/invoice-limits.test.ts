import { describe, expect, it } from "vitest";
import { cleanItems, cleanNumberText, cleanPay, INVOICE_LIMITS, overTotalLimit, totals } from "@/lib/invoices";

describe("number boxes", () => {
  it("keeps digits and one decimal point", () => {
    expect(cleanNumberText("1.2.3")).toBe("1.23");
    expect(cleanNumberText("12abc")).toBe("12");
    expect(cleanNumberText("-5")).toBe("5");
    expect(cleanNumberText(".5")).toBe("0.5");
    expect(cleanNumberText("")).toBe("");
  });
  it("stops at two decimals, or none when asked", () => {
    expect(cleanNumberText("10.999")).toBe("10.99");
    expect(cleanNumberText("10.5", 0)).toBe("105");
  });
  it("lets a person type a trailing point", () => {
    expect(cleanNumberText("12.")).toBe("12.");
  });
});

describe("what one invoice can hold", () => {
  it("spots a total over the limit", () => {
    expect(overTotalLimit([{ qty: 1, price: 999_999_999.99 }])).toBe(false);
    expect(overTotalLimit([{ qty: 2, price: 999_999_999.99 }])).toBe(true);
    expect(overTotalLimit([{ qty: 1_000_000, price: 1_000_000 }])).toBe(true);
  });
  it("cuts a price at the limit and a quantity at a million", () => {
    const [i] = cleanItems([{ id: "a", title: "x", qty: 5_000_000, price: 9e15 }]);
    expect(i.qty).toBe(INVOICE_LIMITS.qty);
    expect(i.price).toBe(INVOICE_LIMITS.total);
  });
  it("cuts a long description and still reads older invoices with many lines", () => {
    const many = Array.from({ length: 55 }, (_, n) => ({ id: `i${n}`, title: "y".repeat(300), qty: 1, price: 1 }));
    const out = cleanItems(many);
    expect(out).toHaveLength(55);
    expect(out[0].title).toHaveLength(INVOICE_LIMITS.title);
    expect(cleanItems(Array.from({ length: 90 }, () => ({}))).length).toBe(INVOICE_LIMITS.itemsRead);
  });
  it("keeps at most twelve ways to pay and trims their words", () => {
    const pay = cleanPay(Array.from({ length: 20 }, (_, n) => ({ id: `p${n}`, kind: "bank", label: "L".repeat(200), details: "D".repeat(500) })));
    expect(pay).toHaveLength(INVOICE_LIMITS.payMethods);
    expect(pay[0].label).toHaveLength(INVOICE_LIMITS.payLabel);
    expect(pay[0].details).toHaveLength(INVOICE_LIMITS.payDetails);
  });
  it("totals stay exact at the biggest allowed amount", () => {
    const t = totals({ items: [{ id: "a", title: "x", qty: 1, price: INVOICE_LIMITS.total }], discount: 0, tax_percent: 0, deposit_percent: 0 });
    expect(t.total).toBe(INVOICE_LIMITS.total);
  });
});

import { cleanLook, lines, word } from "./invoices";
describe("wording and line breaks", () => {
  it("keeps one break, drops blank lines and edges", () => {
    expect(lines("  Shoot\n\n\n  full day \n")).toBe("Shoot\nfull day");
  });
  it("uses the owner's word, else the usual one", () => {
    const look = cleanLook({ labels: { doc: "  Quote ", qty: "Qty", amount: "", bogus: "x" } });
    expect(look.labels).toEqual({ doc: "Quote" });
    expect(word(look, "doc")).toBe("Quote");
    expect(word(look, "qty")).toBe("Qty");
    expect(cleanLook({}).labels).toBeUndefined();
  });
});
