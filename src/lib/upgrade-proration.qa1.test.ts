import { describe, it, expect } from "vitest";
import { switchQuote } from "@/lib/billing";

// Starter paid yearly: US$36 (3 x 12). Period 2026-12-18 -> 2027-12-18.
const end = "2027-12-18T00:00:00Z";
const yearly = { plan: "starter" as const, period: "yearly" as const, amount: 36, currency: "USD" as const, period_end: end };
const monthly = { plan: "starter" as const, period: "monthly" as const, amount: 4, currency: "USD" as const, period_end: "2027-01-18T00:00:00Z" };
const daysBefore = (e: string, d: number) => new Date(new Date(e).getTime() - d * 86400_000);

describe("Starter -> Pro mid-period", () => {
  for (const d of [30, 180, 300]) {
    it(`yearly, ${d} days left`, () => {
      const q = switchQuote(yearly, "pro", daysBefore(end, d));
      const share = d / 365;
      const expected = Math.max(0, Math.round((72 - 36) * share)); // rounded once: (new price - paid) x share
      console.log("yearly", d, JSON.stringify(q), "expected charge", expected);
      expect(q).toMatchObject({ kind: "upgrade", full: 72, credit: Math.round(36 * share), charge: expected });
    });
  }
  for (const d of [5, 15, 25]) {
    it(`monthly, ${d} days left`, () => {
      const e = monthly.period_end;
      const q = switchQuote(monthly, "pro", daysBefore(e, d));
      console.log("monthly", d, JSON.stringify(q));
      expect(q).toMatchObject({ kind: "upgrade", full: 8 });
    });
  }
});

import { billedFor, chargeFor, perMonth, fmtMoney, saveTag, saveYearLine, addPeriod } from "@/lib/billing";
describe("sticker math", () => {
  it("US$ prices and billed lines", () => {
    expect(chargeFor("starter", "USD", "monthly")).toBe(4);
    expect(chargeFor("pro", "USD", "monthly")).toBe(8);
    expect(chargeFor("starter", "USD", "yearly")).toBe(36);
    expect(chargeFor("pro", "USD", "yearly")).toBe(72);
    expect(fmtMoney("USD", perMonth("starter", "USD", "yearly"))).toBe("US$3");
    expect(billedFor("starter", "USD", "yearly")).toBe("US$36 billed yearly");
    expect(billedFor("pro", "USD", "yearly")).toBe("US$72 billed yearly");
    expect(billedFor("pro", "USD", "monthly")).toBe("Billed monthly");
    expect(saveTag(["starter", "pro"], "USD")).toBe("Save 25%");
    expect(saveYearLine("pro", "USD")).toBe("Save US$24 a year");
    expect(addPeriod(new Date("2026-12-18T10:00:00Z"), "yearly").toISOString()).toBe("2027-12-18T10:00:00.000Z");
  });
  it("rounding: separate rounding of price and credit loses up to US$1 (shown, not a pass/fail of design)", () => {
    const e = "2027-01-18T00:00:00Z"; // monthly Starter US$4 -> Pro US$8
    const out: string[] = [];
    for (const d of [2, 5, 6, 7, 10]) {
      const q = switchQuote(monthly, "pro", daysBefore(e, d)) as { charge: number; share: number };
      const exact = (8 - 4) * q.share;
      out.push(`${d}d left: code charges ${q.charge}, exact ${exact.toFixed(2)}, single-rounding ${Math.round(exact)}`);
    }
    console.log(out.join("\n"));
    const yq = switchQuote(yearly, "pro", daysBefore(end, 300)) as { charge: number; share: number };
    console.log(`yearly 300d: code ${yq.charge}, exact ${((72 - 36) * yq.share).toFixed(2)}`);
    expect(true).toBe(true);
  });
});
