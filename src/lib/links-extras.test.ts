import { describe, expect, it } from "vitest";
import { lastWeek } from "@/lib/link-items";
import { checkDestination, isReservedEnding } from "@/lib/safe-url";

describe("short link checks", () => {
  it("catches own links by subdomain and %-encoded path", () => {
    for (const u of ["https://rinkbio.com/l/x", "https://www.rinkbio.com/l/x", "https://a.rinkbio.com/l/x", "https://rinkbio.com/%6c/x", "https://%72inkbio.com/l/x"]) expect(checkDestination(u)).toMatch(/can't point/);
    expect(checkDestination("https://rinkbio.com/zuribloom")).toBe(null);
  });
  it("caps length and words mailto for the public shortener", () => {
    expect(checkDestination(`https://example.com/${"a".repeat(2000)}`)).toMatch(/too long/);
    expect(checkDestination("mailto:a@b.com")).toBe("Paste a web address, not an email address.");
  });
  it("reserves names", () => { expect(isReservedEnding("API")).toBe(true); expect(isReservedEnding("december-show")).toBe(false); });
  it("counts days in the given zone", () => {
    const now = Date.parse("2026-12-10T23:30:00Z"); // already 11 Dec in Lagos
    expect(lastWeek(["2026-12-10T23:10:00Z"], "Africa/Lagos", now)[6]).toBe(1);
    expect(lastWeek(["2026-12-10T23:10:00Z"], "UTC", now)[6]).toBe(1);
    expect(lastWeek(["2026-12-10T22:10:00Z", "2026-12-09T12:00:00Z"], "Africa/Lagos", now)).toEqual([0, 0, 0, 0, 1, 1, 0]);
  });
});
