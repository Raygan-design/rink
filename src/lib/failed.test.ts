import { afterEach, describe, expect, it, vi } from "vitest";
import { plainError, whyFailed } from "./failed";

afterEach(() => vi.unstubAllGlobals());

describe("plainError", () => {
  it("lets our own sentences through", () => {
    expect(plainError("You already have an invoice with that number.")).toBe("You already have an invoice with that number.");
  });
  it("hides database text behind a plain line", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const m = plainError('new row for relation "invoices" violates row-level security policy', "save that");
    expect(m).toMatch(/^We couldn’t save that because of a problem on our side, not yours/);
    expect(m).not.toMatch(/violates|relation/);
  });
  it("handles an empty message", () => {
    expect(plainError("", "copy it")).toMatch(/couldn’t copy it/);
  });
});

describe("whyFailed", () => {
  it("says offline only when the device is offline", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(whyFailed("save that")).toMatch(/offline/);
  });
  it("does not blame either side when it cannot tell", () => {
    vi.stubGlobal("navigator", { onLine: true });
    const m = whyFailed("save that");
    expect(m).toBe("We couldn’t save that. Try again, and if it keeps happening write to support@rinkbio.com.");
    expect(m).not.toMatch(/on our side|offline|connection|why/i);
  });
});
