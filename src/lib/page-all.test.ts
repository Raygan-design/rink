import { describe, expect, it } from "vitest";
import { readAllRows } from "@/lib/page-all";

const source = (n: number) => (from: number, to: number) => Promise.resolve({ data: Array.from({ length: Math.max(0, Math.min(n - 1, to) - from + 1) }, (_, i) => from + i), error: null });

describe("readAllRows", () => {
  it("reads past 1,000 rows", async () => {
    const r = await readAllRows(source(2500), 10_000);
    expect(r.data.length).toBe(2500);
    expect(r.capped).toBe(false);
  });
  it("stops at the cap and says so", async () => {
    const r = await readAllRows(source(5000), 2000);
    expect(r.data.length).toBe(2000);
    expect(r.capped).toBe(true);
  });
  it("is not capped when the list ends exactly at a page", async () => {
    const r = await readAllRows(source(1000), 5000);
    expect(r.data.length).toBe(1000);
    expect(r.capped).toBe(false);
  });
  it("hands back an error", async () => {
    const r = await readAllRows(() => Promise.resolve({ data: null, error: { message: "boom" } }), 5000);
    expect(r.error?.message).toBe("boom");
  });
});
