import { describe, expect, it } from "vitest";
import { clientPrefix, nextNumber, numberForClient, shownStatus, daysBetween, addDays } from "@/lib/invoices";
import { checkDestination } from "@/lib/safe-url";
import { friendlyDbError, PLAN_LIMITS } from "@/lib/plan-limits";
import { maskEmail, maskPhone } from "@/lib/mask";
import { isPrivateSlug, privateSlug } from "@/lib/invoice-link";
import { compactNumber, readableOn } from "@/lib/utils";
import { nextLinkChange } from "@/lib/link-rule";
import { isTrusted, makeTrust } from "@/lib/trusted-device";

describe("invoice numbers", () => {
  it("nextNumber carries on from the highest", () => {
    expect(nextNumber([])).toBe("INV-0001");
    expect(nextNumber(["INV-0003", "INV-0011", "x"])).toBe("INV-0012");
  });
  it("each client counts from 001 with their own letters", () => {
    expect(numberForClient({ name: "Kwame Studios", clientId: "a", rows: [] })).toBe("KWA-001");
    const rows = [{ id: "1", number: "KWA-001", client_id: "a" }, { id: "2", number: "KWA-002", client_id: "a" }];
    expect(numberForClient({ name: "Kwame Studios", clientId: "a", rows })).toBe("KWA-003");
  });
  it("another client with the same letters gets different ones", () => {
    const rows = [{ id: "1", number: "KWA-001", client_id: "a" }];
    expect(numberForClient({ name: "Kwasi Bar", clientId: "b", rows })).not.toMatch(/^KWA-/);
  });
  it("a draft never counts itself", () => {
    const rows = [{ id: "1", number: "KWA-001", client_id: "a" }];
    expect(numberForClient({ name: "Kwame Studios", clientId: "a", rows, excludeId: "1" })).toBe("KWA-001");
  });
  it("clientPrefix skips INV and taken letters", () => {
    expect(clientPrefix("Invoice Co", new Set())).not.toBe("INV");
    expect(clientPrefix("Zenith Media", new Set(["ZEN"]))).not.toBe("ZEN");
    expect(clientPrefix("Ñandú", new Set())).toMatch(/^[A-Z0-9]{2,6}$/);
  });
});

describe("invoice status and dates", () => {
  it("is late only after the due date", () => {
    expect(shownStatus({ status: "sent", due_date: "2026-01-10" }, "2026-01-11")).toBe("overdue");
    expect(shownStatus({ status: "sent", due_date: "2026-01-10" }, "2026-01-10")).toBe("sent");
    expect(shownStatus({ status: "paid", due_date: "2026-01-01" }, "2026-02-01")).toBe("paid");
  });
  it("adds and counts days", () => {
    expect(addDays("2026-01-30", 3)).toBe("2026-02-02");
    expect(daysBetween("2026-01-01", "2026-01-31")).toBe(30);
  });
});

describe("link safety", () => {
  it("accepts normal links and rejects risky ones", () => {
    expect(checkDestination("https://example.com/a")).toBeNull();
    expect(checkDestination("javascript:alert(1)")).not.toBeNull();
    expect(checkDestination("http://127.1/")).not.toBeNull();
    expect(checkDestination("https://example.com.123")).not.toBeNull();
    expect(checkDestination("http://localhost:3000")).not.toBeNull();
    expect(checkDestination("http://192.168.0.1")).not.toBeNull();
    expect(checkDestination("https://user:pw@example.com")).not.toBeNull();
    expect(checkDestination("https://bit.ly/abc")).not.toBeNull();
    expect(checkDestination("https://xn--pple-43d.com")).not.toBeNull();
  });
  it("email links only where allowed", () => {
    expect(checkDestination("mailto:a@b.co")).not.toBeNull();
    expect(checkDestination("mailto:a@b.co", { email: true })).toBeNull();
    expect(checkDestination("mailto:nope", { email: true })).not.toBeNull();
  });
});

describe("plans", () => {
  it("free is the smallest; links and clicks are never a plan limit", () => {
    expect(PLAN_LIMITS.free.smartRules).toBeLessThan(PLAN_LIMITS.starter.smartRules!);
    expect(PLAN_LIMITS.pro.smartRules).toBeNull();
    expect(Object.keys(PLAN_LIMITS.free)).not.toContain("clicks");
    expect(Object.keys(PLAN_LIMITS.free)).not.toContain("bioLinks");
    expect(PLAN_LIMITS.free.linkProtection).toBe(false);
  });
  it("turns database limit errors into plain words", () => {
    expect(friendlyDbError("plan_limit:smart_rules")).toMatch(/Free plan includes 1 Smart page rule\./);
    expect(friendlyDbError("rate_limit:links_day")).toMatch(/300 links today/);
    expect(friendlyDbError("rate_limit:links")).toMatch(/very quickly/);
    expect(friendlyDbError("rate_limit:links")).toMatch(/quickly/);
    expect(friendlyDbError("something else")).toBeNull();
  });
});

describe("hiding emails and phone numbers", () => {
  it("masks the middle", () => {
    expect(maskEmail("teamraygan@gmail.com")).toBe("te•••••an@gmail.com");
    expect(maskEmail("ab@x.io")).toBe("a•@x.io");
    expect(maskPhone("024 123 4567")).toBe("••• ••• 4567");
    expect(maskPhone("+233241234567")).not.toContain("24123");
  });
});

describe("private invoice links", () => {
  it("are 12 characters and unique", () => {
    const a = privateSlug(), b = privateSlug();
    expect(a).toMatch(/^[a-z2-9]{12}$/);
    expect(a).not.toBe(b);
    expect(isPrivateSlug(a)).toBe(true);
    expect(isPrivateSlug("ayo-0014")).toBe(false);
  });
});

describe("numbers and colours", () => {
  it("shortens big numbers", () => {
    expect(compactNumber(99_999)).toBe("99,999");
    expect(compactNumber(100_000)).toBe("100K");
    expect(compactNumber(1_200_000)).toBe("1.2M");
  });
  it("picks readable text colour", () => {
    expect(readableOn("#FFFFFF")).toBe("#14130F");
    expect(readableOn("#000000")).toBe("#FFFFFF");
  });
});

describe("link name rule", () => {
  it("is locked for 21 days after a change", () => {
    expect(nextLinkChange(null)).toBeNull();
    expect(nextLinkChange(new Date().toISOString())).not.toBeNull();
    expect(nextLinkChange(new Date(Date.now() - 22 * 86_400_000).toISOString())).toBeNull();
  });
});

describe("trust this device (two-step)", () => {
  it("only works for the same account and authenticator, and not when tampered with", async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    const v = await makeTrust("user-1", "factor-1");
    expect(await isTrusted(v, "user-1", ["factor-1"])).toBe(true);
    expect(await isTrusted(v, "user-2", ["factor-1"])).toBe(false);
    expect(await isTrusted(v, "user-1", ["factor-2"])).toBe(false);
    expect(await isTrusted(v.slice(0, -1) + (v.endsWith("0") ? "1" : "0"), "user-1", ["factor-1"])).toBe(false);
    expect(await isTrusted(undefined, "user-1", ["factor-1"])).toBe(false);
  });
  it("expires", async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    const v = await makeTrust("user-1", "factor-1");
    const [u, f, , m] = v.split(".");
    expect(await isTrusted(`${u}.${f}.${Date.now() - 1000}.${m}`, "user-1", ["factor-1"])).toBe(false);
  });
});

import { isReservedEnding } from "@/lib/safe-url";
describe("reserved link endings", () => {
  it("keeps names for Rink and anything starting with zuribloom-", () => {
    expect(isReservedEnding("zuribloom-shop")).toBe(true);
    expect(isReservedEnding("ZuriBloom-Video")).toBe(true);
    expect(isReservedEnding("my-promo")).toBe(false);
  });
});
