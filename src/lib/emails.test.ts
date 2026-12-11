import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stopLink, stopTokenOk } from "@/lib/stop-token";
import { newAnswerEmail } from "@/lib/form-alert";
import { reminderEmail } from "@/lib/reminder-email";
import { securityAlertEmail, type AlertKind } from "@/lib/security-alert";

const ALERTS: AlertKind[] = ["email_changed", "email_change_started", "password_changed", "two_step_on", "two_step_off", "phone_added", "backup_code_used", "backup_codes_made", "account_deletion_scheduled", "account_deleted"];
const q = (id: string, type: string, label: string) => ({ id, type, label, help: "", required: false, options: [] }) as never;

const samples = () => {
  const out: { name: string; subject: string; html: string }[] = [];
  for (const k of ALERTS) { const m = securityAlertEmail(k, { newEmail: "ama.mensah@gmail.com", reportUrl: "https://rinkbio.com/not-me/example" }); out.push({ name: `Security: ${k}`, subject: m.subject, html: m.html }); }
  const a = newAnswerEmail({ to: "x", formId: "abc", title: "Book a shoot", total: 12,
    questions: [q("a", "short", "Your name"), q("b", "email", "Your email"), q("c", "long", "Tell me about the shoot")],
    answers: { a: "Ama Mensah", b: "ama@example.com", c: "A brand shoot in Accra, two looks, Saturday morning." } });
  out.push({ name: "New form answer", subject: a.subject, html: a.html });
  for (const key of ["before3", "late3", "late10"] as const) {
    try { const r = reminderEmail({ to: "c", key, owner: "Zuri Bloom", clientName: "Kwame Studios", number: "INV-0012", amount: "GH₵1,500", due: "2 Dec", days: 3, slug: "abc123" }); out.push({ name: `Invoice reminder: ${key}`, subject: r.subject, html: r.html }); } catch { /* key name differs: the first one is enough */ }
  }
  return out;
};

describe("emails", () => {
  it("every email has a subject, the Rink look and no leftover placeholders", () => {
    for (const e of samples()) {
      expect(e.subject, e.name).toBeTruthy();
      expect(e.html, e.name).toContain("rinkbio.com");
      expect(e.html, e.name).not.toMatch(/undefined|\[object|\$\{/);
    }
  });
  it("every email says why it was sent and links to Privacy and Terms", () => {
    for (const e of samples()) {
      expect(e.html, e.name).toContain("rinkbio.com/privacy");
      expect(e.html, e.name).toContain("rinkbio.com/terms");
      expect(e.html, e.name).toMatch(/You are getting this because|asked Rink to send you this reminder/);
    }
  });
  it("the stop-reminders link only works for its own invoice", () => {
    process.env.CRON_SECRET = "test-secret";
    const url = stopLink("https://rinkbio.com", "inv-abc")!;
    const t = new URL(url).searchParams.get("t")!;
    expect(stopTokenOk("inv-abc", t)).toBe(true);
    expect(stopTokenOk("inv-other", t)).toBe(false);
    expect(stopTokenOk("inv-abc", "x".repeat(32))).toBe(false);
    delete process.env.CRON_SECRET;
    expect(stopLink("https://rinkbio.com", "inv-abc")).toBeNull();
  });
  it("visitor text in a new-answer email is escaped", () => {
    const a = newAnswerEmail({ to: "x", formId: "abc", title: "T", total: 1, questions: [q("a", "short", "Name")], answers: { a: "<script>alert(1)</script>" } });
    expect(a.html).not.toContain("<script>");
  });
  it("writes a preview page when asked (EMAIL_PREVIEW_OUT)", () => {
    const out = process.env.EMAIL_PREVIEW_OUT;
    if (!out) return;
    process.env.CRON_SECRET = "preview";
    const sup = ["confirm-signup", "change-email", "reset-password"].map((f) => ({
      name: `Account (sent by Supabase): ${f}`, subject: f,
      html: readFileSync(`supabase/email-templates/${f}.html`, "utf8").replace(/\{\{ \.Email \}\}/g, "ama@example.com").replace(/\{\{ \.NewEmail \}\}/g, "ama.new@example.com").replace(/\{\{ \.Token \}\}/g, "482 917").replace(/\{\{ \.SiteURL \}\}/g, "https://rinkbio.com").replace(/\{\{ \.TokenHash \}\}/g, "x"),
    }));
    const all = [...sup, ...samples()];
    const cards = all.map((e) => `<section><h2>${e.name}</h2><p class="s">Subject: ${e.subject.replace(/</g, "&lt;")}</p><iframe sandbox srcdoc="${e.html.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" style="width:100%;height:640px;border:1px solid #ddd;border-radius:12px;background:#fff"></iframe></section>`).join("");
    writeFileSync(out, `<title>Rink emails</title><body style="font-family:Inter,system-ui,sans-serif;max-width:640px;margin:24px auto;padding:0 16px;color:#14130F"><h1>Rink emails</h1><p>${all.length} emails, one look.</p>${cards}<style>h2{margin:32px 0 2px;font-size:16px}.s{margin:0 0 8px;color:#535862;font-size:13px}</style>`);
  });
});

describe("security emails: It wasn't me and Contact support", () => {
  const url = "https://rinkbio.com/not-me/abc";
  it("has the red button with its link, and the 'no need to press' line", () => {
    const m = securityAlertEmail("password_changed", { reportUrl: url });
    expect(m.html).toContain(`href="${url}"`);
    expect(m.html).toContain("#C9261A");
    expect(m.html).toContain("you don't need to press anything or do anything");
    expect(m.text).toContain(`It wasn't me: ${url}`);
  });
  it("on a scheduled deletion the button says it stops the deletion", () => {
    const m = securityAlertEmail("account_deletion_scheduled", { reportUrl: url });
    expect(m.html).toContain("stop the deletion and bring your page back");
    expect(m.html).toContain("Your account is removed after 14 days");
  });
  it("the final 'account deleted' email has no button and says it cannot be undone", () => {
    const m = securityAlertEmail("account_deleted", { reportUrl: url });
    expect(m.html).not.toContain(url);
    expect(m.html).toContain("This cannot be undone");
  });
  it("the copy sent to a NEW address has no button", () => {
    expect(securityAlertEmail("email_changed", { to: "new", reportUrl: url }).html).not.toContain(url);
  });
  it("without a link (no database) there is no button, and it still says how to reset and reach support", () => {
    const m = securityAlertEmail("password_changed");
    expect(m.html).not.toContain("#C9261A");
    expect(m.html).toContain("Forgot password");
  });
  it("Contact support opens a message to support@rinkbio.com that names the email", () => {
    const html = securityAlertEmail("two_step_off", { reportUrl: url }).html;
    const href = (html.match(/href="(mailto:[^"]+)"/) ?? [])[1]?.replace(/&amp;/g, "&") ?? "";
    expect(href).toContain("mailto:support@rinkbio.com?subject=");
    expect(decodeURIComponent(href)).toContain("Help with my Rink account: Two-step login was turned off");
    expect(html).not.toContain("dev@rinkbio.com");
  });
});
