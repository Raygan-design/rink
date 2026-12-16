import { describe, expect, it } from "vitest";
import { cleanNumberText, typingNumber, midSentence, whatsappDigits } from "@/lib/invoices";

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
  it("takes a comma as the decimal key while typing", () => {
    const typed = (keys: string) => { let t = ""; for (const k of keys) t = typingNumber(t + k); return cleanNumberText(t); };
    expect(typed("12,5")).toBe("12.5");
    expect(typed("12,50")).toBe("12.50");
    expect(typed("0,75")).toBe("0.75");
    expect(typed("12,")).toBe("12.");
    expect(typed("12.50")).toBe("12.50");
    expect(typed("1,500")).toBe("1500");
    expect(typed("1,250.50")).toBe("1250.50");
    expect(typed("12abc")).toBe("12");
  });
});
