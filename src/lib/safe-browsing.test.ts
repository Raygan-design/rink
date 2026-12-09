import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("safe browsing", () => {
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.SAFE_BROWSING_API_KEY; });

  it("says fine without a key and never calls Google", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    const { isUnsafeByGoogle } = await import("./safe-browsing");
    expect(await isUnsafeByGoogle("https://example.com")).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
  it("flags a match, remembers it, and says fine when Google fails", async () => {
    process.env.SAFE_BROWSING_API_KEY = "test";
    const f = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ matches: [{}] }) });
    vi.stubGlobal("fetch", f);
    const { isUnsafeByGoogle } = await import("./safe-browsing");
    expect(await isUnsafeByGoogle("https://bad.example")).toBe(true);
    expect(await isUnsafeByGoogle("https://bad.example")).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    vi.spyOn(console, "error").mockImplementation(() => {});
    f.mockRejectedValueOnce(new Error("down"));
    expect(await isUnsafeByGoogle("https://other.example")).toBe(false);
  });
});
