import { describe, expect, it } from "vitest";
import { defaultTimeZone } from "@/lib/currency";
import { negativeItemProblem, updatedLine } from "@/lib/invoices";
import { deleteWarningText } from "@/lib/delete-warning-text";
import { todayIn } from "@/lib/range";

describe("negative lines", () => {
  it("says so instead of turning them into 0", () => {
    expect(negativeItemProblem([{ title: "x", qty: -1, price: 5 }])).toBe("Quantity can’t be below 0.");
    expect(negativeItemProblem([{ title: "x", qty: 1, price: -5 }])).toBe("Price can’t be below 0.");
    expect(negativeItemProblem([{ title: "x", qty: 0, price: 0 }])).toBeNull();
    expect(negativeItemProblem(undefined)).toBeNull();
  });
});

describe("Updated on line", () => {
  it("shows only after the invoice was sent and changed", () => {
    expect(updatedLine({ edited_at: null, status: "sent" })).toBeNull();
    expect(updatedLine({ edited_at: "2026-12-10T10:00:00Z", status: "draft" })).toBeNull();
    expect(updatedLine({ edited_at: "2026-12-10T10:00:00Z", status: "sent" })).toMatch(/^Updated on 10 Dec 2026$/);
  });
});

describe("owner's today", () => {
  it("follows the zone of the money", () => {
    expect(defaultTimeZone("GHS")).toBe("Africa/Accra");
    expect(defaultTimeZone("NGN")).toBe("Africa/Lagos");
    expect(defaultTimeZone("USD")).toBe("UTC");
    // 23:30 UTC on the 1st is already the 2nd in Lagos (UTC+1) but still the 1st in Accra (UTC+0)
    const at = Date.UTC(2026, 11, 1, 23, 30);
    expect(todayIn("Africa/Lagos", at)).toBe("2026-12-02");
    expect(todayIn("Africa/Accra", at)).toBe("2026-12-01");
  });
});

describe("delete-account warning", () => {
  it("names the count, the money and the next step", () => {
    expect(deleteWarningText({ count: 3, owedText: "GH₵1,200" })).toBe("You have 3 unpaid invoices (GH₵1,200). Their links will stop working. Download your data first.");
    expect(deleteWarningText({ count: 1, owedText: "GH₵50 + ₦900" })).toBe("You have 1 unpaid invoice (GH₵50 + ₦900). Its link will stop working. Download your data first.");
    expect(deleteWarningText({ count: 0, owedText: "" })).toBe("");
  });
});
