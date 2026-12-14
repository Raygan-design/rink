import { describe, expect, it } from "vitest";
import { DEFAULT_LOOK, lookTwin, sameLook, type Billing, type InvoiceLook } from "./invoices";

const billing = { look: DEFAULT_LOOK, tagline: "Photographer · Accra", templates: [{ id: "a", name: "Photo shoot", look: { ...DEFAULT_LOOK, colour: "#2563EB" } }] } as unknown as Required<Billing>;

describe("lookTwin", () => {
  it("says so when nothing was changed from a starting layout", () => {
    expect(lookTwin({ ...DEFAULT_LOOK, layout: "band" }, billing)).toBe("our Band starting layout");
    expect(lookTwin({ ...DEFAULT_LOOK, layout: "side" }, billing)).toBe("our Side panel starting layout");
  });
  it("points at the owner's own template first", () => {
    expect(lookTwin({ ...DEFAULT_LOOK, colour: "#2563eb" }, billing)).toBe("your “Photo shoot” template");
  });
  it("finds a template saved a moment ago in the same visit", () => {
    const look: InvoiceLook = { ...DEFAULT_LOOK, colour: "#8B5CF6" };
    expect(lookTwin(look, billing)).toBeNull();
    expect(lookTwin(look, billing, [{ name: "Violet", look }])).toBe("your “Violet” template");
  });
  it("a changed word or colour or column makes it new", () => {
    const base: InvoiceLook = { ...DEFAULT_LOOK, layout: "band" };
    expect(sameLook(base, { ...base, labels: { doc: "Quote" } }, "x")).toBe(false);
    expect(sameLook(base, { ...base, labels: { doc: "Invoice" } }, "x")).toBe(true); // saying the default word is no change
    expect(sameLook(base, { ...base, columns: { qty: false } }, "x")).toBe(false);
    expect(sameLook(base, { ...base, colour: "#14130F" }, "x")).toBe(base.colour.toLowerCase() === "#14130f");
  });
});
