import { describe, expect, it } from "vitest";
import { cleanBilling, cleanTemplates, DEFAULT_LOOK, lookOf, startingLook, TEMPLATE_LIMIT } from "./invoices";

const billing = (o: object = {}) => cleanBilling({ tagline: "Photographer · Accra", look: { ...DEFAULT_LOOK, colour: "#2563EB", font: "playfair", labels: { item: "Quote" } }, ...o });

describe("invoice templates", () => {
  it("an invoice uses its own look; an old one falls back to the page's, with the page's line under the name", () => {
    const b = billing();
    expect(lookOf({ look: { ...DEFAULT_LOOK, labels: { qty: "Hours" } } }, b).labels).toEqual({ qty: "Hours" });
    expect(lookOf({ look: undefined }, b).colour).toBe("#2563EB");
    expect(lookOf({ look: undefined }, b).tagline).toBe("Photographer · Accra");
    expect(lookOf({ look: { ...DEFAULT_LOOK, tagline: "" } }, b).tagline).toBe("");
  });

  it("a new invoice keeps your colour, font and logo but not your words", () => {
    const l = startingLook(billing(), "side");
    expect(l.layout).toBe("side");
    expect(l.colour).toBe("#2563EB");
    expect(l.font).toBe("playfair");
    expect(l.labels).toBeUndefined();
    expect(l.tagline).toBe("Photographer · Accra");
  });

  it("a saved template brings back everything it saved", () => {
    const b = billing({ templates: [{ id: "abc", name: "Quotes", look: { ...DEFAULT_LOOK, colour: "#1F9D6B", labels: { item: "Quote", qty: "Hours" } } }] });
    const l = startingLook(b, "t:abc");
    expect(l.colour).toBe("#1F9D6B");
    expect(l.labels).toEqual({ item: "Quote", qty: "Hours" });
    expect(startingLook(b, "t:missing").labels).toBeUndefined();
  });

  it("templates are cleaned: named, at most the limit, one default", () => {
    const raw = Array.from({ length: TEMPLATE_LIMIT + 4 }, (_, i) => ({ id: `t${i}`, name: ` Name ${i} `, isDefault: true, look: {} }));
    const out = cleanTemplates([...raw, { id: "x", name: "", look: {} }]);
    expect(out).toHaveLength(TEMPLATE_LIMIT);
    expect(out.filter((t) => t.isDefault)).toHaveLength(1);
    expect(out[0].name).toBe("Name 0");
    expect(cleanTemplates("nope")).toEqual([]);
  });
});
