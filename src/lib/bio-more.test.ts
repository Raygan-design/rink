import { describe, expect, it } from "vitest";
import { cardDestination, normalisePhone } from "@/lib/blocks";
import { embedFor } from "@/lib/embeds";
import { checkTheme } from "@/lib/theme-check";
import { DEFAULT_THEME } from "@/lib/types";
import { contrast, cssUrl, readableOn } from "@/lib/utils";

describe("bio page fixes", () => {
  it("turns local numbers into international digits", () => {
    expect(normalisePhone("0801 234 5678", "234")).toBe("2348012345678");
    expect(normalisePhone("+233 24 123 4567")).toBe("233241234567");
    expect(normalisePhone("233241234567", "233")).toBe("233241234567");
  });
  it("needs a real number for a WhatsApp card", () => {
    expect(cardDestination("whatsapp", { phone: "12" })).toBe("");
    expect(cardDestination("whatsapp", { phone: "0241234567" })).toBe("https://wa.me/233241234567");
  });
  it("only plays real YouTube hosts", () => {
    expect(embedFor("https://evilyoutube.com/watch?v=abc")).toBeNull();
    expect(embedFor("https://m.youtube.com/watch?v=abcdefghijk")).not.toBeNull();
  });
  it("refuses odd video ids", () => {
    expect(embedFor("https://www.youtube.com/watch?v=abc")).toBeNull();
    expect(embedFor("https://www.youtube.com/watch?v=a%22onload%3Dx")).toBeNull();
    expect(embedFor("https://youtu.be/dQw4w9WgXcQ")).not.toBeNull();
    expect(embedFor("https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG")).not.toBeNull();
  });
  it("picks text that reads on the brand orange", () => {
    expect(readableOn("#FF5A36")).toBe("#14130F");
    expect(contrast(readableOn("#14130F"), "#14130F")).toBeGreaterThan(4.5);
  });
  it("quotes css urls and checks the theme", () => {
    expect(cssUrl('https://a.com/x").jpg')).not.toContain('").');
    expect("error" in checkTheme({ ...DEFAULT_THEME, bgImage: "javascript:alert(1)" })).toBe(true);
    expect("theme" in checkTheme(DEFAULT_THEME)).toBe(true);
  });
});
