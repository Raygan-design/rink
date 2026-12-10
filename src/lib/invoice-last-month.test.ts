import { describe, expect, it } from "vitest";
import { summarize } from "@/lib/invoice-summary";
import type { InvoiceRow } from "@/lib/invoices";

/** One sent invoice with money recorded on the given days. */
const inv = (paid: [string, number][]) => ({
  id: "i1", number: "INV-0001", status: "sent", currency: "GHS", issue_date: "2026-01-01", due_date: "2027-01-01",
  items: [{ id: "a", title: "Work", qty: 1, price: 10000 }], discount: 0, tax_percent: 0, deposit_percent: 0, client_id: null, client: null,
  payments: paid.map(([paid_on, amount], n) => ({ id: "p" + n, invoice_id: "i1", amount, paid_on })),
}) as unknown as InvoiceRow;

describe("'vs last month' on the 29th to 31st", () => {
  // each pair: a day that sits on a month whose previous month is shorter, and that previous month
  it.each([["2026-03-31", "2026-02-10"], ["2026-05-31", "2026-04-10"], ["2026-12-31", "2026-11-10"], ["2026-03-29", "2026-02-10"], ["2026-10-31", "2026-09-10"]])(
    "%s compares with the month before, not with itself", (today, lastMonthDay) => {
      const s = summarize([inv([[today, 200], [lastMonthDay, 100]])], "GHS", today);
      expect(s.paidThisMonth).toBe(200);
      expect(s.change).toBe(100);
    });
  it("January looks back to December", () => {
    expect(summarize([inv([["2026-01-31", 150], ["2025-12-05", 100]])], "GHS", "2026-01-31").change).toBe(50);
  });
});
