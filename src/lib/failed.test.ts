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
    expect(m).toMatch(/^We couldn’t save that because of a problem on our side/);
    expect(m).not.toMatch(/violates|relation/);
  });
  it("handles an empty message", () => {
    expect(plainError("", "copy it")).toMatch(/couldn’t copy it/);
  });
});

describe("whyFailed", () => {
  it("blames the connection only when the device is offline", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(whyFailed("save that")).toMatch(/offline/);
    vi.stubGlobal("navigator", { onLine: true });
    const m = whyFailed("save that");
    expect(m).toMatch(/on our side/);
    expect(m).not.toMatch(/connection|internet/i);
  });
});
