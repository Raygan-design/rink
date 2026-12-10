import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { DAY, REMIND_DAYS } from "@/lib/billing";
import { syncBilling } from "@/lib/billing-server";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BATCH = 200;

/**
 * The daily billing run (see vercel.json). Vercel calls it with `Authorization: Bearer <CRON_SECRET>`; anything
 * else is refused. It brings every subscription that needs something up to date with the same code that runs
 * when Settings opens (syncBilling): renewals, ends of cancelled plans, mobile money reminders, retries in the
 * grace days and dropping to Free after them. Every change is compare-and-set with a unique payment key, so a
 * second run (or the owner opening Settings at the same moment) never charges twice. At most BATCH per run.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const given = request.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  if (given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) return NextResponse.json({ error: "no" }, { status: 401 });
  if (!hasAdmin()) return NextResponse.json({ error: "not configured" }, { status: 503 });

  const now = new Date();
  const soon = new Date(now.getTime() + REMIND_DAYS * DAY).toISOString();
  const { data, error } = await createAdmin().from("subscriptions").select("user_id")
    .or(`period_end.lte."${soon}",status.eq.past_due`).order("period_end", { ascending: true }).limit(BATCH);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    let out: string;
    try { out = await syncBilling(String(row.user_id), now); } catch (e) { console.error("[billing cron]", e); out = "error"; }
    counts[out] = (counts[out] ?? 0) + 1;
  }
  return NextResponse.json({ ok: true, at: now.toISOString(), looked: data?.length ?? 0, counts, more: (data?.length ?? 0) === BATCH });
}
