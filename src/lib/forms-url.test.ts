import { describe, expect, it } from "vitest";
import { problemWith, webLink, type Question } from "@/lib/forms";

const q = (over: Partial<Question> = {}) => ({ id: "a", type: "url", label: "Your website", required: false, options: [], ...over }) as Question;

describe("web link questions", () => {
  it("accepts normal addresses and adds https", () => {
    expect(webLink("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(webLink("www.example.com")).toBe("https://www.example.com/");
    expect(webLink("instagram.com/ama")).toBe("https://instagram.com/ama");
    expect(problemWith(q(), "example.com")).toBeNull();
  });
  it("refuses anything that is not a web address", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,hi", "mailto:a@b.com", "ftp://x.com", "hello world", "localhost", "http://user:pw@x.com", "https://", "x".repeat(600) + ".com"]) {
      expect(webLink(bad), bad).toBeNull();
      expect(problemWith(q(), bad), bad).not.toBeNull();
    }
  });
  it("empty is fine unless required", () => {
    expect(problemWith(q(), "")).toBeNull();
    expect(problemWith(q({ required: true }), "")).not.toBeNull();
  });
});

import { amountAnswer, parseAmount, prettyAmount } from "@/lib/forms";
describe("amount questions", () => {
  const a = (over: Partial<Question> = {}) => ({ id: "m", type: "amount", label: "Budget", required: false, options: [], ...over }) as Question;
  it("takes a currency and a real amount", () => {
    expect(problemWith(a(), "GHS 500")).toBeNull();
    expect(problemWith(a(), "USD 25.50")).toBeNull();
    expect(problemWith(a(), "NGN 1,500")).toBeNull();
  });
  it("refuses bad amounts, zero and currencies not offered", () => {
    for (const bad of ["500", "GHS", "GHS 0", "GHS -5", "GHS 1.234", "GHS abc", "EUR 5", "GHS 1e9"]) expect(problemWith(a(), bad), bad).not.toBeNull();
    expect(problemWith(a({ currencies: ["GHS"] }), "USD 5")).not.toBeNull();
    expect(problemWith(a({ currencies: ["GHS"] }), "GHS 5")).toBeNull();
  });
  it("builds and shows answers", () => {
    expect(amountAnswer("GHS", " 500 ")).toBe("GHS 500");
    expect(amountAnswer("GHS", "")).toBe("");
    expect(amountAnswer("ZAR", "25,50")).toBe("ZAR 25.50");
    expect(amountAnswer("NGN", "1,500")).toBe("NGN 1500");
    expect(amountAnswer("GHS", "12.")).toBe("GHS 12");
    expect(parseAmount("USD 25.5")).toEqual({ code: "USD", value: "25.5" });
    expect(prettyAmount("GHS 1500")).toBe("GH₵1,500.00");
  });
});
