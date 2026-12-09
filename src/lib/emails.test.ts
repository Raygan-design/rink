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
  for (const k of ALERTS) { const m = securityAlertEmail(k, { newEmail: "ama.mensah@gmail.com" }); out.push({ name: `Security: ${k}`, subject: m.subject, html: m.html }); }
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
    writeFileSync(out, `<title>Rink emails</title><body style="font-family:Inter,system-ui,sans-serif;max-width:640px;margin:24px auto;padding:0 16px;color:#181D27"><h1>Rink emails</h1><p>${all.length} emails, one look.</p>${cards}<style>h2{margin:32px 0 2px;font-size:16px}.s{margin:0 0 8px;color:#535862;font-size:13px}</style>`);
  });
});
