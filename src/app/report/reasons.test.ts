import { describe, expect, it } from "vitest";
import { targetFrom } from "./reasons";
import { RESERVED_USERNAMES } from "@/lib/brand";
import { randomSlug } from "@/lib/utils";

describe("report targets", () => {
  it("reads links, pages, forms and invoices", () => {
    expect(targetFrom("link", "https://rinkbio.com/l/Abc123?t=ig")).toBe("abc123");
    expect(targetFrom("link", "abc123")).toBe("abc123");
    expect(targetFrom("page", "rinkbio.com/ayo")).toBe("ayo");
    expect(targetFrom("form", "https://www.rinkbio.com/f/mini-sessions")).toBe("mini-sessions");
    expect(targetFrom("invoice", "rinkbio.com/i/k3m9x2qp4wzc")).toBe("k3m9x2qp4wzc");
  });
  it("refuses anything odd", () => {
    expect(targetFrom("link", "rinkbio.com/f/abc")).toBeNull();
    expect(targetFrom("form", "<script>")).toBeNull();
    expect(targetFrom("invoice", "ab")).toBeNull();
  });
});

describe("reserved names and slugs", () => {
  it("keeps real routes off limits", () => {
    for (const n of ["not-me", "report", "shorten", "welcome", "onboarding", "zuribloom", "check-email"]) expect(RESERVED_USERNAMES.has(n)).toBe(true);
  });
  it("makes slugs of the right length from the allowed letters", () => {
    for (let i = 0; i < 50; i++) expect(randomSlug(8)).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{8}$/);
    expect(randomSlug()).toHaveLength(6);
  });
});
