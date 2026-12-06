import { describe, expect, it } from "vitest";
import { cleanClaim, isOpenStatus, shownStatus, type InvoiceRow } from "@/lib/invoices";
import { inPeriod, lateFromOtherPeriods, listRows, summarizePeriod } from "@/lib/invoice-summary";
import { planReminder } from "@/lib/reminders";

const TODAY = "2026-12-06";
const base = {
  owner: "o", client_id: "c", number: "INV-1", slug: "x-abc", status: "sent", currency: "GHS", issue_date: "2026-12-01", due_date: "2026-12-20",
  items: [{ id: "i", title: "Shoot", qty: 1, price: 1000 }], discount: 0, tax_percent: 0, deposit_percent: 0, note: "", pay_ids: [],
  sent_at: "2026-12-01T10:00:00Z", first_seen_at: null, views: 0, paid_at: null, cancelled_at: null, client_says_paid_at: null, created_at: "2026-12-01T10:00:00Z",
  client: { id: "c", name: "Ama", email: "ama@x.com", phone: "" }, payments: [],
} as unknown as InvoiceRow;
const inv = (o: Partial<InvoiceRow>): InvoiceRow => ({ ...base, ...o } as InvoiceRow);
const pay = (amount: number) => ({ id: `p${amount}`, invoice_id: "x", amount, paid_on: "2026-12-03", method: "mobile_money" as const, note: "", created_at: "" });

describe("part paid", () => {
  it("shows when some, not all, of a sent invoice is paid", () => {
    expect(shownStatus(inv({ payments: [pay(400)] }), TODAY)).toBe("part");
    expect(shownStatus(inv({ payments: [] }), TODAY)).toBe("sent");
    expect(shownStatus(inv({ payments: [pay(1000)], status: "paid" }), TODAY)).toBe("paid");
  });
  it("stays overdue when late, even with money paid", () => {
    expect(shownStatus(inv({ due_date: "2026-12-01", payments: [pay(400)] }), TODAY)).toBe("overdue");
  });
  it("counts as open, and the list says what is left", () => {
    expect(isOpenStatus("part")).toBe(true);
    const row = listRows([inv({ payments: [pay(400)] })], TODAY)[0];
    expect(row.status).toBe("part");
    expect(row.left).toBe(600);
    expect(row.due).toMatch(/600 left/);
  });
});

describe("overdue always shows", () => {
  const october = inv({ id: "old", issue_date: "2026-10-05", due_date: "2026-10-19" });
  const thisMonth = inv({ id: "new" });
  const paidOld = inv({ id: "paid", issue_date: "2026-10-05", due_date: "2026-10-19", status: "paid", payments: [pay(1000)] });
  it("keeps a late invoice from another month in the list", () => {
    const ids = inPeriod([october, thisMonth, paidOld], "this-month", TODAY).map((i) => i.id);
    expect(ids).toContain("old");
    expect(ids).toContain("new");
    expect(ids).not.toContain("paid");
    expect(lateFromOtherPeriods([october, thisMonth, paidOld], "this-month", TODAY)).toBe(1);
  });
  it("counts it in the overdue number whatever the month", () => {
    const s = summarizePeriod([october, thisMonth], "GHS", "this-month", TODAY);
    expect(s.overdueCount).toBe(1);
    expect(s.overdue).toBe(1000);
    expect(s.owed).toBe(2000);
    expect(s.oldestLate).toBeGreaterThan(40);
  });
});

describe("what a client types when they say they paid", () => {
  it("keeps a sensible amount and a short reference", () => {
    expect(cleanClaim("1,500.50", "  MTN   8841 ")).toEqual({ amount: 1500.5, ref: "MTN 8841" });
    expect(cleanClaim("", "")).toEqual({ amount: null, ref: "" });
    expect(cleanClaim("abc", "x".repeat(200)).ref).toHaveLength(60);
    expect(cleanClaim("-5", "")).toEqual({ amount: null, ref: "" });
    expect(cleanClaim("99999999999999", "").amount).toBeNull();
  });
});

describe("automatic reminders", () => {
  const on = (o: Partial<InvoiceRow>) => inv({ auto_remind: true, reminder_log: [], ...o });
  it("does nothing unless switched on, with an email, and still owed", () => {
    expect(planReminder(inv({ due_date: "2026-12-08" }), TODAY)).toBeNull();
    expect(planReminder(on({ due_date: "2026-12-08", client: { id: "c", name: "A", email: "", phone: "" } }), TODAY)).toBeNull();
    expect(planReminder(on({ due_date: "2026-12-08", payments: [pay(1000)] }), TODAY)).toBeNull();
    expect(planReminder(on({ due_date: "2026-12-08", client_says_paid_at: "2026-12-05T00:00:00Z" }), TODAY)).toBeNull();
    expect(planReminder(on({ due_date: "2026-12-08", status: "paid" }), TODAY)).toBeNull();
  });
  it("sends 3 days before the due date, once", () => {
    expect(planReminder(on({ due_date: "2026-12-08" }), TODAY)).toEqual({ send: "before3", skip: [] });
    expect(planReminder(on({ due_date: "2026-12-12" }), TODAY)).toBeNull();
    expect(planReminder(on({ due_date: "2026-12-08", reminder_log: [{ k: "before3", at: "x" }] }), TODAY)).toBeNull();
  });
  it("sends 3 and 10 days after, only the latest if it was switched on late", () => {
    expect(planReminder(on({ due_date: "2026-12-03" }), TODAY)).toEqual({ send: "late3", skip: ["before3"] });
    expect(planReminder(on({ due_date: "2026-12-03", reminder_log: [{ k: "before3", at: "x" }] }), TODAY)).toEqual({ send: "late3", skip: [] });
    expect(planReminder(on({ due_date: "2026-11-26" }), TODAY)).toEqual({ send: "late10", skip: ["before3", "late3"] });
    expect(planReminder(on({ due_date: "2026-11-26", reminder_log: [{ k: "before3", at: "x", skipped: true }, { k: "late3", at: "x" }] }), TODAY)).toEqual({ send: "late10", skip: [] });
  });
});
