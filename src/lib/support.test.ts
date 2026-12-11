import { describe, expect, it } from "vitest";
import { SUPPORT_FROM, supportFromEmail, supportMailto } from "@/lib/support";

describe("support links", () => {
  it("writes to support@rinkbio.com with the subject and first line already filled in", () => {
    const u = supportMailto(SUPPORT_FROM.login.subject, SUPPORT_FROM.login.body);
    expect(u.startsWith("mailto:support@rinkbio.com?subject=")).toBe(true);
    expect(decodeURIComponent(u)).toContain("Help logging in to Rink");
    expect(decodeURIComponent(u)).toContain("I am having trouble logging in.");
  });
  it("keeps quotes and ampersands safe", () => {
    const f = supportFromEmail('Your "Rink" & more');
    expect(decodeURIComponent(supportMailto(f.subject, f.body))).toContain('Help with my Rink account: Your "Rink" & more');
    expect(supportMailto(f.subject, f.body)).not.toContain(" ");
  });
});
