import { describe, expect, it } from "vitest";
import { cleanAddress, clipRich, pieces, plainText } from "@/lib/rich-link";

describe("rich-link", () => {
  it("reads marked words as links", () => {
    expect(pieces("Read [the brief](https://a.com/x) first")).toEqual([
      { text: "Read " }, { text: "the brief", href: "https://a.com/x" }, { text: " first" },
    ]);
  });
  it("leaves other brackets and non-web addresses alone", () => {
    expect(pieces("[x](javascript:alert(1)) and [y]")).toEqual([{ text: "[x](javascript:alert(1)) and [y]" }]);
  });
  it("counts only what people read", () => {
    expect(plainText("Hi [there](https://example.com/a/very/long/address)")).toBe("Hi there");
  });
  it("never cuts a link in half", () => {
    const raw = "Hi [there](https://example.com) friend";
    expect(clipRich(raw, 8)).toBe("Hi [there](https://example.com)");
    expect(plainText(clipRich(raw, 5))).toBe("Hi th");
  });
  it("makes typed addresses safe", () => {
    expect(cleanAddress("example.com/a")).toBe("https://example.com/a");
    expect(cleanAddress("javascript:alert(1)")).toBeNull();
    expect(cleanAddress("not an address")).toBeNull();
    expect(cleanAddress("https://e.com/a_(b)")).toBe("https://e.com/a_%28b%29");
  });
});
