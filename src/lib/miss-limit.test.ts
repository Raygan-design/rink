import { beforeEach, describe, expect, it, vi } from "vitest";

let ip = "1.1.1.1";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": ip }) }));

describe("guess limit", () => {
  beforeEach(() => { vi.resetModules(); });
  it("lets real traffic through and blocks an address that keeps missing", async () => {
    const { guessingBlocked, noteMiss } = await import("./miss-limit");
    expect(await guessingBlocked()).toBe(false);
    for (let i = 0; i < 40; i++) await noteMiss();
    expect(await guessingBlocked()).toBe(true);
    ip = "2.2.2.2";
    expect(await guessingBlocked()).toBe(false); // another address is not affected
  });
});
