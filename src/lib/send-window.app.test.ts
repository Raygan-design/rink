import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { amountsLocked, EDIT_PAID_NOTE, EDIT_SENT_NOTE } from "./invoice-copy";
import { EDIT_FORM_WITH_ANSWERS } from "./form-copy";
import { formsFullLine, invoicesFullLine, SEND_TO_DOWNLOAD, slotUsedLine, windowLine } from "./plan-copy";
import { DRAFTS_FULL, friendlyDbError, planLimitMessage } from "./plan-limits";

const read = (f: string) => readFileSync(f, "utf8");

describe("the words (plain, with the date the slots come back)", () => {
  it("full-state lines", () => {
    expect(invoicesFullLine(10, "7 February")).toBe("You have sent 10 invoices this cycle. Your slots come back on 7 February. Upgrade to Pro for unlimited.");
    expect(formsFullLine(4, "7 February")).toBe("You have published 4 forms this cycle. Your slots come back on 7 February. Upgrade to Pro for unlimited.");
    expect(windowLine(10, "invoices", "7 February")).toBe("Your 10 invoices come back on 7 February, when your plan renews.");
    expect(DRAFTS_FULL).toBe("You have 10 drafts. Send or delete one to start another.");
    expect(slotUsedLine(10)).toBe("This invoice already used 1 of your 10 slots this cycle.");
    expect(SEND_TO_DOWNLOAD).toBe("Send the invoice to download or print it.");
  });
  it("database refusals map to the same plain words", () => {
    expect(planLimitMessage("plan_limit:drafts:10")).toBe(DRAFTS_FULL);
    expect(friendlyDbError("plan_limit:invoices:10", "starter")).toMatch(/sent all 10 invoices.*this cycle/);
    expect(friendlyDbError("plan_limit:forms:4", "starter")).toMatch(/published all 4 forms.*this cycle/);
    expect(friendlyDbError("plan_limit:invoices:0", "free")).toBe("Invoices are on the Starter plan. Upgrade to send them.");
  });
  it("what a change costs on their records", () => {
    expect(EDIT_SENT_NOTE("Kofi")).toBe("This invoice has been sent. Changing the items changes what Kofi sees and what is still owed.");
    expect(EDIT_PAID_NOTE("US$500")).toBe("You have recorded US$500. Changing the total changes what is still owed.");
    expect(EDIT_FORM_WITH_ANSWERS(12)).toBe("This form has 12 answers. Changing questions can make them hard to read. Make a copy instead?");
  });
  it("the locked-amounts message is complete (never cut), names the money and only offers things that exist", () => {
    const m = amountsLocked("US$500");
    expect(m).toContain("US$500 paid"); expect(m).toMatch(/undo the payment/); expect(m).not.toMatch(/…|\.\.\./);
  });
});

describe("wiring", () => {
  const actions = read("src/app/dashboard/invoices/actions.ts");
  it("the amounts-locked error carries a code and the full text; the editor wraps it and offers Undo payment", () => {
    expect(actions).toMatch(/code: "money_recorded", error: amountsLocked/);
    const ed = read("src/components/invoices/InvoiceEditor.tsx");
    expect(ed).toMatch(/data-testid="save-error"[^>]*whitespace-normal break-words/);
    expect(ed).toMatch(/Undo payment/);
    expect(ed).not.toMatch(/truncate[^\n]*Couldn’t save: \{error\}/);
  });
  it("sending checks the window first, and Free still cannot send", () => {
    const send = actions.slice(actions.indexOf("export async function markSent"), actions.indexOf("export async function unsendInvoice"));
    expect(send.indexOf("SEND_NEEDS_PLAN")).toBeLessThan(send.indexOf("sendBlockedMessage"));
    expect(send).toMatch(/counted_at \|\| full0\?\.sent_at/);
  });
  it("New invoice is refused with the drafts message, not the old month rule; the time zone code is gone", () => {
    expect(read("src/lib/plan-switch-server.ts")).toMatch(/plan_limit:drafts:10/);
    expect(actions).not.toMatch(/syncOwnerTimeZone|invoice-usage/);
  });
  it("forms: new forms start as drafts, publishing checks the window, closing never does", () => {
    const f = read("src/app/dashboard/forms/actions.ts");
    expect(f).toMatch(/a new form starts as a draft/);
    expect(f).toMatch(/row\.status === "open"[\s\S]*sendBlockedMessage\(supabase, user\.id, "forms"/);
    expect(f).not.toMatch(/status: "open",\n/);
  });
  it("drafts carry a Draft stamp, and print / PDF wait for sending", () => {
    expect(read("src/components/invoices/InvoicePaper.tsx")).toMatch(/props\.inv\.status !== "draft"[\s\S]*DraftStamp/);
    const pub = read("src/components/invoices/PublicInvoice.tsx");
    expect(pub).toMatch(/inv\.status === "draft"\) return/); expect(pub).toMatch(/SEND_TO_DOWNLOAD/);
    expect(read("src/app/i/[slug]/page.tsx")).toMatch(/inv\.status === "draft" && !isOwner\) notFound\(\)/);
  });
  it("Mark as not paid: the row button, the summary link and an Edit invoice button", () => {
    const d = read("src/components/invoices/InvoiceDetail.tsx");
    expect(d).toMatch(/Mark as not paid/); expect(d).toMatch(/Not paid\? Undo this payment/); expect(d).toMatch(/Edit invoice/);
    expect(d).toMatch(/The invoice goes back to still owed\./);
    const del = actions.slice(actions.indexOf("export async function deletePayment"));
    expect(del).toMatch(/\.eq\("invoice_id", invoiceId\)/); expect(del).toMatch(/settle\(supabase, invoiceId\)/);
    const body = del.slice(0, del.indexOf("\nexport async function") > 0 ? del.indexOf("\nexport async function", 10) : undefined);
    expect(body.replace(/\/\/.*$/gm, "")).not.toMatch(/counted_at|plan_usage|sent_at/); // never touches the slot
  });
  it("the pages no longer use the owner's time zone for limits", () => {
    for (const f of ["src/lib/plan-gate.ts", "src/lib/plan-switch-server.ts", "src/app/dashboard/invoices/page.tsx"]) expect(read(f), f).not.toMatch(/ownerTz|invoicesThisMonth|syncOwnerTimeZone/);
  });
});
