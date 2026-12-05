import { describe, expect, it } from "vitest";
import { hidesNotice, parseConsent } from "./consent";

describe("cookie choice", () => {
  it("reads only the two known answers", () => {
    expect(parseConsent("a=1; rink_consent=all")).toBe("all");
    expect(parseConsent("rink_consent=essential; b=2")).toBe("essential");
    expect(parseConsent("rink_consent=maybe")).toBeNull();
    expect(parseConsent("")).toBeNull();
    expect(parseConsent("x_rink_consent=all")).toBeNull();
  });
  it("stays out of signed-in tools", () => {
    expect(hidesNotice("/dashboard")).toBe(true);
    expect(hidesNotice("/dashboard/invoices")).toBe(true);
    expect(hidesNotice("/onboarding")).toBe(true);
    expect(hidesNotice("/")).toBe(false);
    expect(hidesNotice("/privacy")).toBe(false);
    expect(hidesNotice("/dashboardx")).toBe(false);
  });
});
