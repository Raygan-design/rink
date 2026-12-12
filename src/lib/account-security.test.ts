import { afterEach, describe, expect, it } from "vitest";
import { isTrusted, makeTrust, trustEpochOf } from "@/lib/trusted-device";
import { hashCandidates, hashCode } from "@/lib/backup-codes";
import { addPending, hasPending } from "@/lib/pending-link";
import { deviceWords } from "@/lib/security-alert";
import { authSecret, requireAuthSecret } from "@/lib/auth-secret";
import { attemptKey } from "@/lib/attempts";

const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });

describe("trusted devices and the trust epoch", () => {
  it("a cookie made before the epoch stops working, one made after keeps working", async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "svc"; delete process.env.AUTH_SECRET;
    const old = await makeTrust("u1", "f1", 30, Date.now() - 60_000);
    const epoch = Date.now() - 30_000;
    expect(await isTrusted(old, "u1", ["f1"])).toBe(true);
    expect(await isTrusted(old, "u1", ["f1"], epoch)).toBe(false);
    const fresh = await makeTrust("u1", "f1");
    expect(await isTrusted(fresh, "u1", ["f1"], epoch)).toBe(true);
  });
  it("an older cookie without a made-at time only works while no epoch is set", async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
    const v = await makeTrust("u1", "f1");
    const [u, f, stamp, mac] = v.split(".");
    expect(stamp).toContain("_");
    // a legacy-shaped value cannot reuse the new signature
    expect(await isTrusted(`${u}.${f}.${stamp.split("_")[0]}.${mac}`, "u1", ["f1"])).toBe(false);
  });
  it("cookies signed with the service key still work once AUTH_SECRET is added; new ones use AUTH_SECRET", async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "svc"; delete process.env.AUTH_SECRET;
    const before = await makeTrust("u1", "f1");
    process.env.AUTH_SECRET = "auth";
    expect(await isTrusted(before, "u1", ["f1"])).toBe(true);
    const after = await makeTrust("u1", "f1");
    delete process.env.AUTH_SECRET;
    expect(await isTrusted(after, "u1", ["f1"])).toBe(false);
  });
  it("reads the epoch from app_metadata", () => {
    expect(trustEpochOf({ app_metadata: { trust_epoch: 123 } })).toBe(123);
    expect(trustEpochOf({ app_metadata: {} })).toBe(0);
    expect(trustEpochOf(null)).toBe(0);
  });
});

describe("backup-code hashes with AUTH_SECRET", () => {
  it("finds codes hashed with the old key as well as the new one", () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "svc"; delete process.env.AUTH_SECRET;
    const old = hashCode("u1", "K7QX2-M9HPD");
    process.env.AUTH_SECRET = "auth";
    const now = hashCode("u1", "K7QX2-M9HPD");
    expect(now).not.toBe(old);
    expect(hashCandidates("u1", "k7qx2 m9hpd")).toEqual([now, old]);
  });
});

describe("email-link cookie", () => {
  it("only matches the emails this browser asked a link for, until it runs out", () => {
    const now = 1_000_000;
    let v = addPending(undefined, "Ama@Gmail.com", "k", now);
    v = addPending(v, "kofi@x.com", "k", now);
    expect(hasPending(v, ["ama@gmail.com"], ["k"], now)).toBe(true);
    expect(hasPending(v, [null, "KOFI@x.com"], ["k"], now)).toBe(true);
    expect(hasPending(v, ["someone@else.com"], ["k"], now)).toBe(false);
    expect(hasPending(v, ["ama@gmail.com"], ["other-key"], now)).toBe(false);
    expect(hasPending(v, ["ama@gmail.com"], ["k"], now + 3 * 3_600_000)).toBe(false);
    expect(hasPending(undefined, ["ama@gmail.com"], ["k"], now)).toBe(false);
  });
});

describe("device words in alerts", () => {
  it.each([
    ["Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36", "Chrome on Android"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605 Version/17 Mobile Safari/604.1", "Safari on iPhone or iPad"],
    ["Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120 Safari/537.36 Edg/120", "Edge on Windows"],
    ["", ""],
  ])("%s", (ua, want) => expect(deviceWords(ua)).toBe(want));
});

describe("the server's own key", () => {
  it("is AUTH_SECRET when set", () => {
    process.env.AUTH_SECRET = "auth"; process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
    expect(authSecret()).toBe("auth");
  });
  it("never quietly falls back to the service key on the live site, and requireAuthSecret refuses", () => {
    delete process.env.AUTH_SECRET; process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
    (process.env as Record<string, string>).NODE_ENV = "production";
    expect(authSecret()).toBe("");
    expect(() => requireAuthSecret()).toThrow(/AUTH_SECRET/);
  });
  it("still works for local work outside production", () => {
    delete process.env.AUTH_SECRET; process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
    (process.env as Record<string, string>).NODE_ENV = "development";
    expect(authSecret()).toBe("svc");
  });
});

describe("attempt keys", () => {
  it("hide the email, ignore case and spaces, and differ by kind", () => {
    expect(attemptKey("pw", " Ama@Gmail.com ")).toBe(attemptKey("pw", "ama@gmail.com"));
    expect(attemptKey("pw", "ama@gmail.com")).not.toBe(attemptKey("mfa", "ama@gmail.com"));
    expect(attemptKey("pw", "ama@gmail.com")).not.toContain("ama");
  });
});
