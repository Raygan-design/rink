import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { friendlyDbError, getPlan, limitsFor, PAID_LIMITS, plansOn, switchState, type Limits, type PlanKey } from "@/lib/plan-limits";

/**
 * The two plan switches (app: PLAN_LIMITS_ON, database: app_flags.plan_limits) read together.
 * Rule: if EITHER says "on", the server treats the paid limits as on (the locked side). The flag is read with the
 * service role and kept for 20 seconds. A database without the flag table (the live one today) or without a service
 * key reads as "unknown": then only the app switch counts, exactly as before.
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

/** Are the paid limits in force right now? Logs (at most once a minute) when the two switches disagree. */
export async function plansEnforced(): Promise<boolean> {
  const env = plansOn();
  const s = switchState(env, await dbPlansFlag());
  if (s.mismatch && Date.now() - warnedAt > 60_000) {
    warnedAt = Date.now();
    console.error(`[plans] The two plan switches disagree (app PLAN_LIMITS_ON=${env}, database flag=${!env}). Treating the limits as ON. Turn both on, or both off.`);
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
 * trigger, but only when its flag is on. When the app switch is on and the flag is off (a mistake), the app still
 * refuses. Returns plain words when the person is at the limit, or null when they can go ahead.
 */
export async function createBlockedMessage(supabase: SupabaseClient, userId: string, what: "invoices" | "forms" | "clients"): Promise<string | null> {
  if (!(await plansEnforced())) return null;
  const plan = await getPlan(supabase, userId);
  const lim = what === "invoices" ? PAID_LIMITS[plan].invoicesMonth : what === "forms" ? PAID_LIMITS[plan].forms : PAID_LIMITS[plan].clients;
  if (lim === null) return null;
  let used = 0;
  if (what === "invoices") {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const { count } = await supabase.from("invoices").select("id", { count: "exact", head: true }).eq("owner", userId).gte("created_at", start);
    used = count ?? 0;
    // the counter that never goes down when an invoice is deleted (migration 0057)
    if (hasAdmin()) {
      const { data } = await createAdmin().from("invoice_usage").select("n").eq("owner", userId).eq("month", start.slice(0, 10)).maybeSingle();
      used = Math.max(used, (data as { n?: number } | null)?.n ?? 0);
    }
  } else {
    const { count } = await supabase.from(what === "forms" ? "forms" : "invoice_clients").select("id", { count: "exact", head: true }).eq("owner", userId);
    used = count ?? 0;
  }
  return used >= lim ? friendlyDbError(`plan_limit:${what}:${lim}`, plan) : null;
}
