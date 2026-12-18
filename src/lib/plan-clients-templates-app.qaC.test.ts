// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanTemplates } from "./invoices";

const actions = readFileSync("src/app/dashboard/invoices/actions.ts", "utf8");
const page = readFileSync("src/app/dashboard/invoices/clients/page.tsx", "utf8");

describe("QA-C app-side behaviour of clients and templates", () => {
  it("FIXED: Pro templates are unlimited, nothing is dropped when read (no 50 cap in the app or the database)", () => {
    const raw = Array.from({ length: 80 }, (_, i) => ({ id: "t" + i, name: "n" + i }));
    expect(cleanTemplates(raw)).toHaveLength(80);
    expect(actions).not.toMatch(/TEMPLATE_LIMIT/);
  });
  it("FIXED: a taken name or a full plan offers 'Update this template' (replaceId), which never counts as a new template", () => {
    expect(actions).toMatch(/You already have a template with that name/);
    expect(actions).toMatch(/replaceId/);
    expect(actions).toMatch(/replace: \[\{ id: same\.id/);
  });
  it("Starter cap message says 'upgrade to Pro for unlimited' though Pro is capped at 50", () => {
    expect(actions).toMatch(/upgrade to Pro for unlimited/);
  });
  it("FIXED: the Clients screen reads the limits in force (both switches), not the env switch alone", () => {
    expect(page).toMatch(/limitsFor\(gate\.plan, await plansEnforced\(\)\)\.clients/);
    expect(page).not.toMatch(/plansOn\(\)|PLAN_LIMITS/);
  });
  it("addClient has no duplicate check (same email/phone/name can be added repeatedly up to the cap)", () => {
    const add = actions.slice(actions.indexOf("export async function addClient("), actions.indexOf("export async function addClientForm"));
    expect(add).not.toMatch(/ilike|\.eq\("email"|\.eq\("phone"|already/i);
  });
  it("deleteClient is a hard delete with no owner filter (RLS only); invoices lose client_id (FK on delete set null)", () => {
    expect(actions).toMatch(/from\("invoice_clients"\)\.delete\(\)\.eq\("id"/);
    expect(readFileSync("supabase/migrations/0006_invoicing.sql", "utf8")).toMatch(/client_id\s+uuid references public\.invoice_clients\(id\) on delete set null/);
  });
});
