import { describe, expect, it, vi } from "vitest";

const update = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/session", () => ({
  requirePage: async () => ({
    supabase: { from: () => ({ update: (v: unknown) => { update(v); return { eq: () => ({ eq: async () => ({ error: null }) }) }; } }) },
    user: { id: "u" }, page: { id: "p", owner: "u", email_prefs: { form_answers: true, junk: 1 } },
  }),
}));
vi.mock("@/app/onboarding/actions", () => ({ checkUsername: vi.fn() }));
vi.mock("@/lib/email-change-flow", () => ({}));
vi.mock("@/lib/auth-limit", () => ({ tooMany: vi.fn() }));
vi.mock("@/lib/security-alert", () => ({ sendSecurityAlert: vi.fn() }));
vi.mock("@/lib/backup-codes-store", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdmin: vi.fn(), hasAdmin: () => false }));
vi.mock("@/lib/supabase/links", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/attempts", () => ({}));
vi.mock("@/lib/auth-secret", () => ({ authSecret: () => "x" }));
vi.mock("@/lib/trust-epoch", () => ({}));
vi.mock("@/lib/pending-link", () => ({}));

import { saveEmailPref } from "./actions";

describe("saveEmailPref", () => {
  it("refuses locked, coming-soon and unknown keys", async () => {
    for (const k of ["account_security", "billing_problems", "news", "invoice_paid", "bogus"]) {
      expect((await saveEmailPref(k, false)).error).toBeTruthy();
    }
    expect(update).not.toHaveBeenCalled();
  });
  it("merges a live key into the saved choices, dropping junk", async () => {
    expect((await saveEmailPref("billing_receipts", false)).error).toBeUndefined();
    expect(update).toHaveBeenCalledWith({ email_prefs: { form_answers: true, billing_receipts: false } });
  });
});
