import { describe, expect, it } from "vitest";
import { hashCode, looksLikeBackupCode, makeCode, makeCodes, normalizeCode } from "@/lib/backup-codes";

describe("backup codes", () => {
  it("makes codes that look right and never repeat", () => {
    const codes = makeCodes(10);
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[A-HJKMNP-Z2-9]{5}-[A-HJKMNP-Z2-9]{5}$/);
    expect(makeCode()).not.toMatch(/[01OIL]/);
  });
  it("reads a code however it was typed", () => {
    expect(normalizeCode(" k7qx2-m9hpd ")).toBe("K7QX2M9HPD");
    expect(looksLikeBackupCode("k7qx2 m9hpd")).toBe(true);
    expect(looksLikeBackupCode("123456")).toBe(false);
  });
  it("hashes the same code to the same value, and differently for each account", () => {
    expect(hashCode("u1", "K7QX2-M9HPD")).toBe(hashCode("u1", "k7qx2 m9hpd"));
    expect(hashCode("u1", "K7QX2-M9HPD")).not.toBe(hashCode("u2", "K7QX2-M9HPD"));
    expect(hashCode("u1", "K7QX2-M9HPD")).not.toBe(hashCode("u1", "K7QX2-M9HPE"));
  });
});
