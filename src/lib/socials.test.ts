import { describe, expect, it } from "vitest";
import { cleanSocials, MAX_SOCIALS } from "@/lib/socials";

describe("cleanSocials", () => {
  it("lets the same app appear twice", () => {
    const list = [
      { platform: "linkedin", url: "https://linkedin.com/in/zuri" },
      { platform: "linkedin", url: "https://linkedin.com/company/zuri" },
    ];
    expect(cleanSocials(list)).toEqual(list);
  });
  it("drops unknown apps, bad links and junk, and strips extra fields", () => {
    const out = cleanSocials([
      { platform: "nope", url: "https://x.com/a" },
      { platform: "x", url: "javascript:alert(1)" },
      null,
      { platform: "x", url: "https://x.com/a", extra: 1, color: "blue", label: "Me" },
    ]);
    expect(out).toEqual([{ platform: "x", url: "https://x.com/a" }]);
  });
  it("has a high cap, not a small one", () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ platform: "website", url: `https://a${i}.com` }));
    expect(cleanSocials(many)).toHaveLength(MAX_SOCIALS);
    expect(MAX_SOCIALS).toBeGreaterThanOrEqual(30);
    expect(cleanSocials("nope")).toEqual([]);
  });
});
