// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CURRENCIES, CURRENCY_LIST } from "./currency";
import { invoicesCsv } from "./csv";
import { money, paidSoFar, round2, shownStatus, totals, type InvoiceRow } from "./invoices";
import { shareText } from "./invoice-share";

const read = (f: string) => readFileSync(f, "utf8");
const actions = read("src/app/dashboard/invoices/actions.ts");

describe("money maths, one place", () => {
  it("rounds halves up and never shows a minus sign for nothing", () => {
    expect(round2(1.005)).toBe(1.01);
    expect(money("GHS", -0.004)).toBe("GH₵0");
    expect(money("GHS", 0)).toBe("GH₵0");
    expect(money("GHS", -12.5)).toBe("-GH₵12.50");
  });
  it("writes every currency the app supports with its own symbol, never NaN or undefined", () => {
    for (const c of CURRENCY_LIST) {
      for (const n of [0, 0.5, 1234.5, 999_999_999.99]) {
        const t = money(c, n);
        expect(t, `${c} ${n}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(t.startsWith(CURRENCIES[c].symbol), `${c} ${n}: ${t}`).toBe(true);
      }
    }
    expect(money("GHS", 1250)).toBe("GH₵1,250");
    expect(money("NGN", 220000)).toBe("₦220,000");
    expect(money("USD", 40.5)).toBe("US$40.50");
  });
  it("adds up lines, discount (amount or percent), tax and deposit to the cent", () => {
    const base = { items: [{ id: "a", title: "x", qty: 3, price: 33.33 }, { id: "b", title: "y", qty: 0.5, price: 10.01 }], discount: 0, tax_percent: 0, deposit_percent: 0 };
    expect(totals(base).subtotal).toBe(105.0); // 99.99 + 5.01 (5.005 rounds up)
    const pct = totals({ ...base, discount_percent: 10, tax_percent: 15, deposit_percent: 50 });
    expect(pct.discount).toBe(10.5);
    expect(pct.tax).toBe(14.18); // 94.5 x 15% = 14.175
    expect(pct.total).toBe(108.68);
    expect(pct.deposit).toBe(54.34);
    // an amount off can never take the invoice below zero; a percentage wins over an amount
    expect(totals({ ...base, discount: 9999 }).total).toBe(0);
    expect(totals({ ...base, discount: 50, discount_percent: 10 }).discount).toBe(10.5);
    expect(totals({ items: [], discount: 0, tax_percent: 0, deposit_percent: 0 }).total).toBe(0);
    expect(totals({ items: [{ id: "a", title: "", qty: 1, price: 999_999_999.99 }], discount: 0, tax_percent: 0, deposit_percent: 0 }).total).toBe(999_999_999.99);
  });
  it("an empty description still counts in the total (and the list says what is missing)", () => {
    expect(totals({ items: [{ id: "a", title: "", qty: 2, price: 10 }], discount: 0, tax_percent: 0, deposit_percent: 0 }).total).toBe(20);
  });
});

describe("status after a payment is undone", () => {
  const inv = (o: Partial<InvoiceRow>) => ({ status: "sent", due_date: "2026-12-30", items: [{ id: "a", title: "x", qty: 1, price: 100 }], discount: 0, tax_percent: 0, deposit_percent: 0, payments: [], ...o }) as unknown as InvoiceRow;
  const pay = (amount: number) => ({ id: "p", invoice_id: "1", amount, paid_on: "2026-12-05", method: "cash" as const, note: "", created_at: "" });
  it("goes back to sent (or overdue by its due date), never stays part paid with nothing paid", () => {
    expect(shownStatus(inv({ payments: [pay(40)] }), "2026-12-18")).toBe("part");
    expect(shownStatus(inv({ payments: [] }), "2026-12-18")).toBe("sent");
    expect(shownStatus(inv({ payments: [] }), "2027-01-02")).toBe("overdue");
    expect(paidSoFar(inv({ payments: [pay(40), pay(60)] }))).toBe(100);
  });
});

const base = {
  owner: "o", client_id: null, slug: "s", currency: "GHS", issue_date: "2026-12-01", due_date: "2026-12-30", discount: 0, tax_percent: 0, deposit_percent: 0,
  note: "", pay_ids: [], sent_at: null, first_seen_at: null, views: 0, paid_at: null, cancelled_at: null, client_says_paid_at: null, created_at: "2026-12-01T10:00:00Z",
} as const;
const row = (o: Partial<InvoiceRow>) => ({ ...base, id: "1", number: "INV-1", status: "sent", items: [{ id: "a", title: "Logo", qty: 1, price: 10 }], ...o }) as unknown as InvoiceRow;

describe("CSV: nothing starting like a formula runs in a spreadsheet", () => {
  const cells = (o: Partial<InvoiceRow>) => invoicesCsv([row(o)], "Africa/Accra", "2026-12-16").split("\r\n")[1];
  it("neutralises = + - @ in a number, a client, an email and a line description", () => {
    const l = cells({ number: "=1+1", client: { id: "c", name: "@SUM(A1)", email: "-cmd|x@y.co", phone: "" }, items: [{ id: "a", title: "+HYPERLINK(\"http://x\")", qty: 1, price: 10 }] });
    expect(l).toContain("'=1+1");
    expect(l).toContain("'@SUM(A1)");
    expect(l).toContain("'-cmd|x@y.co");
    expect(l).toContain("'+HYPERLINK");
    expect(l).not.toMatch(/(^|,)[=+\-@]/);
  });
  it("keeps a real phone number as it is", () => {
    expect(cells({ client: { id: "c", name: "Ama", email: "", phone: "+233 24 123 4567" } })).toContain(",+233 24 123 4567,");
  });
});

describe("link previews and the public page use the day where the money is from", () => {
  it("a share line for a late invoice follows the day it is given, not the server's", () => {
    const i = row({ status: "sent", due_date: "2026-12-17" });
    expect(shareText(i, "Zuri", "2026-12-17").when).toBe("Due today");
    expect(shareText(i, "Zuri", "2026-12-18").when).toBe("1 day late");
  });
  it("the invoice page, its link preview and the PDF all read today from the currency's zone", () => {
    const page = read("src/app/i/[slug]/page.tsx");
    expect(page).toMatch(/const today = todayIn\(defaultTimeZone\(inv\.currency\)\)/);
    expect(page).toMatch(/shownStatus\(inv, today\)/);
    expect(read("src/components/invoices/PublicInvoice.tsx")).toMatch(/cancelled_at: cancelledAt \}, today\)/);
  });
  it("the link preview picture hides an account waiting to be deleted, like the page does", () => {
    expect(read("src/app/i/[slug]/opengraph-image.tsx")).toMatch(/delete_requested_at/);
  });
});

describe("actions that used to do nothing quietly", () => {
  it("recording money answers the client's 'I have paid this', so an undo never brings the notice back", () => {
    expect(actions).toMatch(/client_says_paid_at: null \}\)\.eq\("id", input\.invoice_id\)/);
  });
  it("Open it again only works on a cancelled invoice and says why when the database refuses (10 drafts)", () => {
    const reopen = actions.slice(actions.indexOf("export async function reopenInvoice"), actions.indexOf("export async function deleteInvoice("));
    expect(reopen).toMatch(/data\?\.status === "cancelled"/);
    expect(reopen).toMatch(/\.eq\("status", "cancelled"\)/);
    expect(reopen).toMatch(/if \(error\) redirect/);
  });
  it("deleting a sent invoice from the list without the warning says so instead of 'deleted'", () => {
    const del = actions.slice(actions.indexOf("export async function deleteInvoice("), actions.indexOf("export async function deleteInvoices("));
    expect(del).toMatch(/\.select\("id"\)/);
    expect(del).toMatch(/!gone\?\.length/);
  });
  it("Make a copy tries the next number when two clicks pick the same one", () => {
    const dup = actions.slice(actions.indexOf("export async function duplicateInvoice"), actions.indexOf("export async function suggestInvoiceNumber"));
    expect(dup).toMatch(/23505/);
    expect(dup).toMatch(/taken\.push/);
  });
});

describe("reminders: a slow mail service never sends the same reminder twice", () => {
  it("gives the claim back only when the mail service said no, not when it did not answer in time", () => {
    const cron = read("src/app/api/cron/invoice-reminders/route.ts");
    expect(cron).toMatch(/if \(delivered === false\) await admin/);
    expect(cron).toMatch(/resolve\(null\)/);
  });
});

describe("words", () => {
  it("removing a client from the table says the same as the Clients screen: sent invoices keep who they went to", () => {
    const t = read("src/components/invoices/ClientsTable.tsx");
    expect(t).not.toMatch(/will no longer show who they are for/);
    expect(t).toMatch(/Sent ones keep the name, email and phone they went out with/);
  });
  it("a draft's Send window does not offer a PDF it cannot make", () => {
    const s = read("src/components/invoices/SendSheet.tsx");
    expect(s).toMatch(/draft\s*\n?\s*\? <span aria-disabled="true"/);
  });
});
