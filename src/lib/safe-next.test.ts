import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/dashboard/forms")).toBe("/dashboard/forms");
    expect(safeNext("/dashboard/settings?changed=email")).toBe("/dashboard/settings?changed=email");
  });
  it("refuses other sites", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "https://evil.com", "evil.com", "", null, undefined]) {
      expect(safeNext(bad as string)).toBe("/dashboard");
    }
  });
  it("uses the given fallback", () => {
    expect(safeNext("//x.com", "")).toBe("");
  });
});
