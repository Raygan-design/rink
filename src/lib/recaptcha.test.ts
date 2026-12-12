import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyCaptcha } from "./recaptcha";

const reply = (body: unknown, ok = true) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body })));

describe("verifyCaptcha", () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.RECAPTCHA_SECRET_KEY; });

  it("checks nothing without a secret key", async () => {
    expect(await verifyCaptcha("", "shorten")).toEqual({ ok: true, skipped: true });
  });
  it("needs a token when keys are set", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "s";
    expect(await verifyCaptcha("", "shorten")).toEqual({ ok: false, reason: "missing" });
  });
  it("lets a good score through and stops a low one", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "s";
    reply({ success: true, score: 0.9, action: "shorten" });
    expect(await verifyCaptcha("tok", "shorten")).toEqual({ ok: true });
    reply({ success: true, score: 0.1, action: "shorten" });
    expect(await verifyCaptcha("tok", "shorten")).toEqual({ ok: false, reason: "low" });
  });
  it("refuses a token made for another action or a bad token", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "s";
    reply({ success: true, score: 0.9, action: "login" });
    expect(await verifyCaptcha("tok", "shorten")).toEqual({ ok: false, reason: "failed" });
    reply({ success: false, "error-codes": ["invalid-input-response"] });
    expect(await verifyCaptcha("tok", "shorten")).toEqual({ ok: false, reason: "failed" });
  });
  it("lets people through when Google or our keys are the problem", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "s";
    reply({}, false);
    expect((await verifyCaptcha("tok", "shorten")).ok).toBe(true);
    reply({ success: false, "error-codes": ["invalid-input-secret"] });
    expect((await verifyCaptcha("tok", "shorten")).ok).toBe(true);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect((await verifyCaptcha("tok", "shorten")).ok).toBe(true);
  });
  it("refuses anonymous creation in production when Google is the problem", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "s";
    vi.stubEnv("NODE_ENV", "production");
    reply({}, false);
    expect(await verifyCaptcha("tok", "shorten", undefined, { strict: true })).toEqual({ ok: false, reason: "unavailable" });
    expect((await verifyCaptcha("tok", "shorten")).ok).toBe(true);
    vi.unstubAllEnvs();
    reply({}, false);
    expect((await verifyCaptcha("tok", "shorten", undefined, { strict: true })).ok).toBe(true);
  });
});
