import { describe, expect, it } from "vitest";
import { cleanNumberText, midSentence, whatsappDigits } from "@/lib/invoices";

describe("WhatsApp numbers on invoices", () => {
  it("adds the country code to a local number", () => {
    expect(whatsappDigits("0803 123 4567", "NGN")).toBe("2348031234567");
    expect(whatsappDigits("024 555 0192", "GHS")).toBe("233245550192");
  });
  it("keeps a number that already has its code", () => {
    expect(whatsappDigits("+233 24 555 0192", "NGN")).toBe("233245550192");
  });
  it("gives nothing for a number too short to dial", () => {
    expect(whatsappDigits("12345", "GHS")).toBe("");
  });
});

describe("invoice wording and amounts", () => {
  it("keeps the month's capital mid-sentence", () => expect(midSentence("Due 20 Dec")).toBe("due 20 Dec"));
  it("reads amounts written the French way", () => {
    expect(cleanNumberText("1.500,50")).toBe("1500.50");
    expect(cleanNumberText("1 500,5")).toBe("1500.5");
    expect(cleanNumberText("1,250.50")).toBe("1250.50");
  });
});
