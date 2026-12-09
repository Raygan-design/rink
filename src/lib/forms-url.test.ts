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
