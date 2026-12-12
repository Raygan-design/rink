import { describe, expect, it } from "vitest";
import { pageThrough } from "@/lib/page-through";

const source = (n: number, failAt?: number) => () => ({
  range: async (from: number, to: number) => {
    if (failAt !== undefined && from >= failAt) return { data: null, error: { message: "boom" } };
    const rows = Array.from({ length: Math.max(0, Math.min(to + 1, n) - from) }, (_, i) => from + i);
    return { data: rows, error: null };
  },
});

describe("pageThrough", () => {
  it("reads past the 1,000 row default", async () => {
    const r = await pageThrough(source(2500));
    expect(r.rows).toHaveLength(2500);
    expect(r.capped).toBe(false);
  });
  it("says so when the ceiling is reached", async () => {
    const r = await pageThrough(source(5000), 3000);
    expect(r.rows).toHaveLength(3000);
    expect(r.capped).toBe(true);
  });
  it("is not capped when the rows end exactly at a page", async () => {
    const r = await pageThrough(source(2000));
    expect(r.rows).toHaveLength(2000);
    expect(r.capped).toBe(false);
  });
  it("reports an error and keeps what it had", async () => {
    const r = await pageThrough(source(5000, 2000));
    expect(r.error).toBe("boom");
    expect(r.rows).toHaveLength(2000);
  });
});
