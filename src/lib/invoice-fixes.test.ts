// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { billTo, cleanTemplates, shapeInvoice } from "./invoices";
import { nearAt, removeBody, SEND_NEEDS_PLAN, SENT_STAYS } from "./invoice-copy";
import { lockTitle } from "./plan-copy";

const actions = readFileSync("src/app/dashboard/invoices/actions.ts", "utf8");
const read = (f: string) => readFileSync(f, "utf8");

describe("words and limits", () => {
  it("nudges at 8 of 10 invoices and 3 of 4 forms", () => { expect(nearAt(10)).toBe(8); expect(nearAt(4)).toBe(3); });
  it("says the plain things the owner asked for", () => {
    expect(SENT_STAYS).toBe("A sent invoice stays with its client. Make a new invoice instead.");
    expect(SEND_NEEDS_PLAN).toBe("Sending needs Starter or Pro. Everything you made is still here.");
    expect(lockTitle("clients")).toBe("Unlock saved clients");
  });
});

describe("Bill to survives deleting a client", () => {
  it("renders the copy when the client link is gone, and the live client while there is one", () => {
    expect(billTo({ client: null, bill_to: { name: "Ama", email: "a@x.co", phone: "024" } })).toEqual({ id: "", name: "Ama", email: "a@x.co", phone: "024" });
    expect(billTo({ client: { id: "c1", name: "Live", email: "", phone: "" }, bill_to: { name: "Old" } })?.name).toBe("Live");
    expect(billTo({ client: null, bill_to: null })).toBeNull();
    expect(shapeInvoice({ items: [], client: null, bill_to: { name: "Ama" } }).client?.name).toBe("Ama");
  });
  it("the delete window names how many invoices are affected", () => {
    expect(removeBody(0)).toMatch(/no invoices/);
    expect(removeBody(3, 1)).toMatch(/Their 3 invoices stay\. Sent ones keep the name, email and phone they went out with\. The draft goes back/);
  });
});

describe("templates have no cap of our own", () => {
  it("Pro keeps any number, nothing says 50", () => {
    expect(cleanTemplates(Array.from({ length: 120 }, (_, i) => ({ id: `t${i}`, name: `n${i}` })))).toHaveLength(120);
    for (const f of ["src/app/dashboard/invoices/actions.ts", "src/lib/invoices.ts", "src/lib/plan-limits.ts", "PLAN-GATES.md"]) expect(read(f), f).not.toMatch(/Up to 50|TEMPLATE_LIMIT|templates? .{0,20}\b50\b|\b50\b.{0,20}templates?/i);
  });
  it("Starter is told to update or upgrade to Pro for unlimited; saving over a template is not a new one", () => {
    expect(actions).toMatch(/replaceId/);
    expect(actions).toMatch(/TEMPLATE_FULL/);
    expect(read("src/lib/invoice-copy.ts")).toMatch(/upgrade to Pro for unlimited/);
  });
});

describe("the server checks for sent invoices and Free", () => {
  it("saveInvoice refuses a new client or number once sent", () => {
    const save = actions.slice(actions.indexOf("export async function saveInvoice"), actions.indexOf("export async function markSent"));
    expect(save).toMatch(/sentRow\?\.sent_at/); expect(save).toMatch(/SENT_STAYS/);
    // the lock only applies while paid plans are on, like the database trigger: with limits off nothing is locked
    expect(save).toMatch(/&& \(await plansEnforced\(\)\)/);
    expect(read("src/components/invoices/InvoiceEditor.tsx")).toMatch(/sentLockedClient = !!planLock\?\.enforced &&/);
  });
  it("markSent, recordPayment on a draft and reminders refuse Free; 'Back to draft' only while limits are off", () => {
    expect(actions.slice(actions.indexOf("export async function markSent"), actions.indexOf("export async function unsendInvoice"))).toMatch(/SEND_NEEDS_PLAN/);
    expect(actions.slice(actions.indexOf("export async function setAutoRemind"), actions.indexOf("export async function clearSaysPaid"))).toMatch(/SEND_NEEDS_PLAN/);
    const unsend = actions.slice(actions.indexOf("export async function unsendInvoice"), actions.indexOf("export async function cancelInvoice"));
    // with plans on it answers in words and changes nothing; the real work sits after that check (so off = as before)
    expect(unsend.indexOf("plansEnforced()")).toBeGreaterThan(-1);
    expect(unsend.indexOf("UNSEND_GONE")).toBeLessThan(unsend.indexOf('sent_at: null'));
    expect(unsend).toMatch(/if \(await plansEnforced\(\)\) redirect\([^\n]*UNSEND_GONE/);
    // the buttons show only when limits are off
    expect(read("src/components/invoices/InvoiceDetail.tsx")).toMatch(/canUnsend && inv\.status === "sent"[^\n]*Back to draft/);
    expect(read("src/components/invoices/InvoicesTable.tsx")).toMatch(/!enforced && \(r\.status === "sent"[^\n]*unsendInvoice/);
    expect(read("src/app/dashboard/invoices/[id]/page.tsx")).toMatch(/canUnsend=\{!\(await plansEnforced\(\)\)\}/);
  });
  it("New invoice carries a key so a double click makes one invoice", () => {
    expect(actions).toMatch(/create_key/);
    expect(read("src/components/invoices/ChooseTemplate.tsx")).toMatch(/name="idem"/);
  });
});

describe("screens", () => {
  it("Free with old invoices or forms sees the list (the first-time screen only when there is none)", () => {
    expect(read("src/components/invoices/InvoicesScreen.tsx")).toMatch(/!hasAny && rows\.length === 0/);
    expect(read("src/components/forms/FormsScreen.tsx")).toMatch(/if \(forms\.length === 0\) \{/);
    expect(read("src/components/plan/UsageBanner.tsx")).toMatch(/gate\.locked && hasData/);
  });
  it("Clients and the other screens read the limits in force", () => {
    for (const f of ["src/app/dashboard/invoices/clients/page.tsx", "src/app/dashboard/invoices/page.tsx"]) expect(read(f), f).not.toMatch(/PLAN_LIMITS|plansOn\(\)/);
  });
  it("a copy of a form starts as a draft; 'See an example' shows on phones", () => {
    const forms = read("src/app/dashboard/forms/actions.ts");
    expect(forms.slice(forms.indexOf("export async function duplicateForm"), forms.indexOf("async function removeFiles"))).toMatch(/status: "draft"/);
    expect(read("src/components/forms/FormsScreen.tsx")).not.toMatch(/"\/demo\/f" : "\/demo\/f"|hidden h-\[44px\]/);
  });
});
