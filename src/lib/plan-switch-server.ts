import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as Sentry from "@sentry/nextjs";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { formsFullLine, invoicesFullLine } from "@/lib/plan-copy";
import { friendlyDbError, getPlan, limitsFor, PAID_LIMITS, plansOn, switchState, type Limits, type PlanKey } from "@/lib/plan-limits";

/**
 * "Are the paid limits on?" has ONE answer on the server: the database flag app_flags.plan_limits (migration 0056),
 * because the database is what really blocks invoices, forms and clients. It is read with the service role and kept
 * for 20 seconds. The env value PLAN_LIMITS_ON is only the FALLBACK when the flag cannot be read (no service key, the
 * table is missing, or a read error). If both can be read and they differ, that is logged once a minute with
 * console.error AND sent to Sentry (reportPlanSwitchMismatch); the database value still wins.
 *
 * FOR SCREENS AND SERVER ACTIONS: never read plansOn() or PLAN_LIMITS directly. Use
 *     const on = await plansEnforced();  const limits = limitsFor(plan, on);
 * or planNow(supabase, userId) / effectiveLimits(plan) below.
 */
let cached: { at: number; db: boolean | null } | null = null;
const TTL = 20_000;
let warnedAt = 0;

export async function dbPlansFlag(): Promise<boolean | null> {
  if (cached && Date.now() - cached.at < TTL) return cached.db;
  let db: boolean | null = null;
  if (hasAdmin()) {
    try {
      const { data, error } = await createAdmin().from("app_flags").select("on_").eq("key", "plan_limits").maybeSingle();
      if (!error && data) db = (data as { on_: boolean }).on_ === true;
    } catch { /* unknown */ }
  }
  cached = { at: Date.now(), db };
  return db;
}

/** Where a person gets told the two switches disagree. Sentry is wired in (the project has @sentry/nextjs); never throws. */
export function reportPlanSwitchMismatch(message: string): void {
  console.error(message);
  try { Sentry.captureMessage(message, "error"); } catch { /* reporting must never break a page */ }
}

/** Are the paid limits in force right now? The database flag decides; the env value is the fallback. */
export async function plansEnforced(): Promise<boolean> {
  const env = plansOn();
  const db = await dbPlansFlag();
  const s = switchState(env, db);
  if (s.mismatch && Date.now() - warnedAt > 60_000) {
    warnedAt = Date.now();
    reportPlanSwitchMismatch(`[plans] The plan switches disagree: app PLAN_LIMITS_ON=${env}, database flag=${db}. The database flag wins (limits ${db ? "ON" : "OFF"}). Set PLAN_LIMITS_ON to match, or fix the flag.`);
  }
  return s.on;
}

/** The limits that apply to this plan right now (both switches considered). */
export async function effectiveLimits(plan: PlanKey): Promise<Limits> {
  return limitsFor(plan, await plansEnforced());
}

/** The signed-in person's plan, the switch state, and their limits, in one go. */
export async function planNow(supabase: SupabaseClient, userId: string): Promise<{ plan: PlanKey; on: boolean; limits: Limits }> {
  const [plan, on] = await Promise.all([getPlan(supabase, userId), plansEnforced()]);
  return { plan, on, limits: limitsFor(plan, on) };
}

/**
 * A second check, in the app, before something is created: the database blocks invoices, forms and clients with a
 * trigger, but only when its flag is on. This is the same check in the app (it follows plansEnforced(), i.e. the
 * database flag), so a message shows before the database has to refuse. Returns plain words when the person is at the limit, or null when they can go ahead.
 * Invoices: Free cannot make them, Starter keeps at most 10 open drafts. Forms: only Free is stopped here (drafts are free; publishing is counted: sendBlockedMessage).
 */
export async function createBlockedMessage(supabase: SupabaseClient, userId: string, what: "invoices" | "forms" | "clients"): Promise<string | null> {
  if (!(await plansEnforced())) return null;
  const plan = await getPlan(supabase, userId);
  const lim = what === "invoices" ? PAID_LIMITS[plan].invoicesMonth : what === "forms" ? PAID_LIMITS[plan].forms : PAID_LIMITS[plan].clients;
  if (lim === null) return null;
  if (lim === 0) return friendlyDbError(`plan_limit:${what}:0`, plan);
  if (what === "invoices") {
    const { count } = await supabase.from("invoices").select("id", { count: "exact", head: true }).eq("owner", userId).eq("status", "draft");
    return (count ?? 0) >= DRAFT_CAP ? friendlyDbError("plan_limit:drafts:10", plan) : null;
  }
  if (what === "forms") return null;
  const { count } = await supabase.from("invoice_clients").select("id", { count: "exact", head: true }).eq("owner", userId);
  return (count ?? 0) >= lim ? friendlyDbError(`plan_limit:${what}:${lim}`, plan) : null;
}

/** Open drafts a Starter may keep at once (the same number as the database's limit_of(.., 'drafts')). */
export const DRAFT_CAP = 10;

/**
 * Before an invoice is SENT or a form PUBLISHED for the first time: is this window's number used up? `alreadyCounted` is true when this very
 * invoice or form already used its slot (sent or published before): sending it again is free. Plain words with the date the slots come back, or null.
 */
export async function sendBlockedMessage(supabase: SupabaseClient, userId: string, what: "invoices" | "forms", alreadyCounted: boolean): Promise<string | null> {
  if (!(await plansEnforced()) || alreadyCounted) return null;
  const plan = await getPlan(supabase, userId);
  const lim = what === "invoices" ? PAID_LIMITS[plan].invoicesMonth : PAID_LIMITS[plan].forms;
  if (lim === null) return null;
  if (lim === 0) return friendlyDbError(`plan_limit:${what}:0`, plan);
  const { sendUsage } = await import("@/lib/send-usage");
  const u = await sendUsage(supabase, userId, what === "invoices" ? "invoice" : "form");
  if (u.used < lim) return null;
  return what === "invoices" ? invoicesFullLine(lim, u.resets) : formsFullLine(lim, u.resets);
}
