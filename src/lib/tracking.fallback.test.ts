// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Counting must keep working before the newest migration is run, and must never skip the checks on a real error. */
const calls: { fn: string; args: Record<string, unknown> }[] = [];
const inserts: { table: string; row: Record<string, unknown> }[] = [];
let behave: (fn: string, args: Record<string, unknown>) => { error: { code?: string; message: string } | null } = () => ({ error: null });

vi.mock("@/lib/supabase/admin", () => ({
  hasAdmin: () => true,
  createAdmin: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => { calls.push({ fn, args }); return behave(fn, args); },
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { plan: "studio" } }) }) }),
      insert: async (row: Record<string, unknown>) => { inserts.push({ table, row }); return { error: null }; },
    }),
  }),
}));

const meta = { country: "GH", city: "Accra", device: "mobile", browser: "Safari", os: "iOS", referrer: null, bio_tag: null, visitor_hash: "v", via: "link" as const, net: "n", smart: "r1" };
beforeEach(() => { calls.length = 0; inserts.length = 0; behave = () => ({ error: null }); });

describe("counting before and after the newest migration", () => {
  it("uses the newest counting function when it is there", async () => {
    const { logClick } = await import("@/lib/track");
    await logClick("link-1", meta, "owner-1");
    const c = calls.filter((x) => x.fn === "record_click");
    expect(c).toHaveLength(1);
    expect(c[0].args).toMatchObject({ p_link: "link-1", p_net: "n", p_smart: "r1" });
    expect(inserts).toHaveLength(0);
  });
  it("falls back to the earlier counting function, still with its checks", async () => {
    behave = (fn, args) => (fn === "record_click" && "p_net" in args ? { error: { code: "PGRST202", message: "Could not find the function public.record_click(...) in the schema cache" } } : { error: null });
    const { logClick } = await import("@/lib/track");
    await logClick("link-1", meta, "owner-1");
    const c = calls.filter((x) => x.fn === "record_click");
    expect(c).toHaveLength(2);
    expect("p_net" in c[1].args).toBe(false);
    expect(inserts).toHaveLength(0);
  });
  it("only when no counting function exists at all does it insert plainly", async () => {
    behave = (fn) => (fn === "record_click" ? { error: { code: "PGRST202", message: "Could not find the function" } } : { error: null });
    const { logClick } = await import("@/lib/track");
    await logClick("link-1", meta, "owner-1");
    expect(inserts).toHaveLength(1);
    expect(inserts[0].table).toBe("clicks");
    expect(inserts[0].row).not.toHaveProperty("net");
  });
  it("any other error is never a way around the checks: no insert, and the failure is logged", async () => {
    behave = (fn) => (fn === "record_click" ? { error: { code: "42501", message: "permission denied for function record_click" } } : { error: null });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { logClick } = await import("@/lib/track");
    await logClick("link-1", meta, "owner-1");
    expect(inserts).toHaveLength(0);
    expect(calls.some((x) => x.fn === "log_tracking_failure" && x.args.p_link === "link-1")).toBe(true);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
  it("views follow the same path", async () => {
    behave = (fn, args) => (fn === "record_view" && "p_net" in args ? { error: { code: "PGRST202", message: "Could not find the function" } } : { error: null });
    const { logView } = await import("@/lib/track");
    await logView("page-1", meta);
    expect(calls.filter((x) => x.fn === "record_view")).toHaveLength(2);
    expect(inserts).toHaveLength(0);
  });
});
