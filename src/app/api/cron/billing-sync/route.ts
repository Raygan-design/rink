import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { DAY, REMIND_DAYS } from "@/lib/billing";
import { syncBilling } from "@/lib/billing-server";
import { plansEnforced } from "@/lib/plan-switch-server";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BATCH = 200;
const MAX_PER_RUN = 1000; // most subscriptions looked at in one run; the rest are picked up tomorrow
const MAX_PASSES = 10;
const BUDGET_MS = 50_000; // of the 60 seconds this function may run

/**
 * The daily billing run (see vercel.json). Vercel calls it with `Authorization: Bearer <CRON_SECRET>`; anything
 * else is refused. It brings every subscription that needs something up to date with the same code that runs
 * when Settings opens (syncBilling): renewals, ends of cancelled plans, mobile money reminders, retries in the
 * grace days and dropping to Free after them. Every change is compare-and-set with a unique payment key, so a
 * second run (or the owner opening Settings at the same moment) never charges twice. It works in batches of BATCH and keeps going while there is more, until MAX_PER_RUN or the time budget is reached.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const given = request.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  if (given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) return NextResponse.json({ error: "no" }, { status: 401 });
  if (!hasAdmin()) return NextResponse.json({ error: "not configured" }, { status: 503 });

  await plansEnforced(); // logs an error line when the app switch and the database flag disagree
  const startedAt = Date.now();
  const now = new Date();
  const soon = new Date(now.getTime() + REMIND_DAYS * DAY).toISOString();
  const counts: Record<string, number> = {};
  const seen = new Set<string>();
  let stopped: "cap" | "time" | null = null;
  // keep asking while there is more, until the cap or the time budget is reached. Each pass skips the ones already done in this run
  // (a subscription that failed stays at the front of the line, so the page is made bigger by how many were already tried)
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const { data, error } = await createAdmin().from("subscriptions").select("user_id")
      .or(`period_end.lte."${soon}",status.eq.past_due`).order("period_end", { ascending: true }).limit(Math.min(1000, BATCH + seen.size));
    if (error) return NextResponse.json({ error: error.message, counts }, { status: 500 });
    const fresh = (data ?? []).map((r) => String(r.user_id)).filter((id) => !seen.has(id)).slice(0, BATCH);
    if (!fresh.length) break;
    for (const id of fresh) {
      if (seen.size >= MAX_PER_RUN) { stopped = "cap"; break; }
      if (Date.now() - startedAt > BUDGET_MS) { stopped = "time"; break; }
      seen.add(id);
      let out: string;
      try { out = await syncBilling(id, now); } catch (e) { console.error("[billing cron]", e); out = "error"; }
      counts[out] = (counts[out] ?? 0) + 1;
    }
    if (stopped) break;
    if (fresh.length < BATCH) break;
  }
  return NextResponse.json({ ok: true, at: now.toISOString(), looked: seen.size, counts, more: stopped !== null, stopped });
}
