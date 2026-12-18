// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/billing-server", () => ({ syncBilling: async () => "none", testPayments: () => false }));
vi.mock("@/lib/plan-switch-server", () => ({ plansEnforced: async () => true }));
vi.mock("@/lib/supabase/admin", () => ({ hasAdmin: () => true, createAdmin: () => ({ from: () => ({ select: () => ({ or: () => ({ order: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }), limit: async () => ({ data: [], error: null }) }) }) }) }) }) }));

/* ───────── the cron endpoint ───────── */
describe("cron endpoint auth", () => {
  beforeEach(() => { vi.unstubAllEnvs(); });
  const req = async (auth?: string) => {
    const { GET } = await import("../app/api/cron/billing-sync/route");
    const { NextRequest } = await import("next/server");
    return GET(new NextRequest("http://localhost/api/cron/billing-sync", { headers: auth === undefined ? {} : { authorization: auth } }));
  };
  it("BLOCKED: CRON_SECRET unset -> 503, never open", async () => { expect((await req("Bearer ")).status).toBe(503); expect((await req()).status).toBe(503); });
  it("BLOCKED: no header, wrong secret, wrong length, no 'Bearer ', secret alone -> 401", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    for (const h of [undefined, "Bearer nope", "Bearer s3cretX", "s3cret", "bearer s3cret", "Bearer  s3cret", "Bearer "]) expect((await req(h)).status).toBe(401);
  });
  it("BLOCKED: the right secret passes the gate (mocked admin returns no rows)", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect((await req("Bearer s3cret")).status).toBe(200);
  });
  it("WRONG (ops): with CRON_SECRET unset EVERY daily run returns 503 and nothing ever ends or renews: accounts.plan then stays paid for ever for anyone who does not open Settings", async () => {
    expect((await req("Bearer anything")).status).toBe(503);
  });
});
