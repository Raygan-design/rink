import { timingSafeEqual } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { NextResponse, type NextRequest } from "next/server";
import { purgeAccount } from "@/lib/purge-account";
import { sendSecurityAlert } from "@/lib/security-alert";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Daily: removes accounts whose owner asked to delete them more than 14 days ago (see 0033). Same secret check as the reminder job. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const given = request.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  if (given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) return NextResponse.json({ error: "no" }, { status: 401 });
  if (!hasAdmin()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const admin = createAdmin();
  const cutoff = new Date(Date.now() - 14 * 864e5).toISOString();
  const { data, error } = await admin.from("pages").select("owner").not("delete_requested_at", "is", null).lt("delete_requested_at", cutoff).limit(20);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  let removed = 0, failed = 0;
  for (const row of data ?? []) {
    const id = String(row.owner);
    try {
      const { data: u } = await admin.auth.admin.getUserById(id);
      if (await purgeAccount(admin, id)) { removed++; sendSecurityAlert(u?.user?.email, "account_deleted"); } else failed++;
    } catch (e) { failed++; Sentry.captureException(e); }
  }
  if (failed) console.error(`[cron] purge: ${failed} failed, ${removed} removed`);
  return NextResponse.json({ ok: true, removed, failed });
}
