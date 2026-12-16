import { describe, expect, it } from "vitest";
import { invoicesCsv } from "@/lib/csv";
import type { InvoiceRow } from "@/lib/invoices";

const base = {
  owner: "o", client_id: null, slug: "s", currency: "GHS", issue_date: "2026-12-01", due_date: "2026-12-10", discount: 0, tax_percent: 0, deposit_percent: 0,
  note: "", pay_ids: [], sent_at: null, first_seen_at: null, views: 0, paid_at: null, cancelled_at: null, client_says_paid_at: null, created_at: "2026-12-01T10:00:00Z",
} as const;
const item = (title: string, qty: number, price: number) => ({ id: title, title, qty, price });
const inv = (o: Partial<InvoiceRow>): InvoiceRow => ({ ...base, id: "1", number: "INV-1", status: "sent", items: [item("Logo design", 1, 1250.75)], ...o } as unknown as InvoiceRow);

describe("invoicesCsv", () => {
  const lines = (rows: InvoiceRow[]) => invoicesCsv(rows, "Africa/Accra", "2026-12-16").split("\r\n");
  it("has a header and plain numbers a spreadsheet can add up", () => {
    const l = lines([inv({ client: { id: "c", name: "Reagan Test", email: "r@x.com", phone: "" }, sent_at: "2026-12-02T09:05:00Z" })]);
    expect(l[0]).toBe("Number,Status,Client,Client email,Client phone,Issued,Due,Sent (Africa/Accra),Paid on (Africa/Accra),Currency,What for,Subtotal,Discount,Tax,Total,Paid so far,Still owed");
    expect(l[1]).toBe("INV-1,Overdue,Reagan Test,r@x.com,,2026-12-01,2026-12-10,2026-12-02 09:05,,GHS,Logo design,1250.75,0,0,1250.75,0,1250.75");
  });
  it("owes nothing on a draft or cancelled invoice, and 0 on a paid one", () => {
    const l = lines([inv({ status: "draft" }), inv({ status: "cancelled" }), inv({ status: "paid", paid_at: "2026-12-05T10:00:00Z" })]);
    expect(l[1].endsWith(",1250.75,0,")).toBe(true);
    expect(l[2].endsWith(",1250.75,0,")).toBe(true);
    expect(l[3]).toContain(",Paid,");
    expect(l[3].endsWith(",1250.75,1250.75,0")).toBe(true);
  });
  it("counts part payments and lists every line", () => {
    const l = lines([inv({ due_date: "2026-12-30", items: [item("Logo", 1, 100), item("Poster", 2, 50)], payments: [{ id: "p", invoice_id: "1", amount: 60, paid_on: "2026-12-03", method: "cash", note: "", created_at: "" }] })]);
    expect(l[1]).toBe("INV-1,Part paid,,,,2026-12-01,2026-12-30,,,GHS,Logo; Poster,200,0,0,200,60,140");
  });
  it("keeps a formula-like name from running in a spreadsheet", () => {
    const l = lines([inv({ client: { id: "c", name: "=SUM(1,1)", email: "", phone: "" } })]);
    expect(l[1]).toContain(`"'=SUM(1,1)"`);
  });
});
