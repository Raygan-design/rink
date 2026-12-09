import { timingSafeEqual } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { NextResponse, type NextRequest } from "next/server";
import { daysBetween, money, niceDate, shapeInvoice, totals, paidSoFar, round2, type ReminderLogEntry } from "@/lib/invoices";
import { sendReminderEmail } from "@/lib/reminder-email";
import { CLIENT_REMINDER_EMAILS, planReminder } from "@/lib/reminders";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const MAX_PER_RUN = 150; // what is left is picked up tomorrow
const OWNER_DAILY_CAP = 25; // one account can never make Rink email more than this many people a day (stops misuse as a mail cannon)

/**
 * The daily run for automatic invoice reminders (see vercel.json). Vercel calls it with
 * `Authorization: Bearer <CRON_SECRET>`; anything else is refused, so nobody can trigger it by visiting.
 * For every sent invoice that has reminders switched on it works out what is due today (src/lib/reminders.ts),
 * emails the client, and writes what it sent into the invoice's reminder_log so it never repeats.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const given = request.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  if (given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) return NextResponse.json({ error: "no" }, { status: 401 });
  if (!hasAdmin()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  if (!CLIENT_REMINDER_EMAILS) return NextResponse.json({ ok: true, off: "automatic client reminders are switched off for version 1" });

  const admin = createAdmin();
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await admin.from("invoices")
    .select("*, client:invoice_clients(id,name,email,phone), payments:invoice_payments(amount,paid_on)")
    .eq("auto_remind", true).eq("status", "sent");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rows = (data ?? []).map((r) => shapeInvoice(r as Record<string, unknown>));
  const owners = [...new Set(rows.map((r) => r.owner))];
  const { data: pages } = owners.length ? await admin.from("pages").select("owner,display_name,username,created_at,delete_requested_at").in("owner", owners) : { data: [] };
  const nameOf = new Map((pages ?? []).map((p) => [String(p.owner), String(p.display_name || p.username)]));

  // accounts waiting to be deleted, and brand-new accounts (a throwaway account could otherwise email strangers on day one), send nothing
  const NEW_ACCOUNT_DAYS = 3;
  const blocked = new Set((pages ?? []).filter((p) => p.delete_requested_at || (p.created_at && Date.now() - new Date(String(p.created_at)).getTime() < NEW_ACCOUNT_DAYS * 86_400_000)).map((p) => String(p.owner)));
  let sent = 0, skipped = 0, failed = 0, tried = 0, capped = 0;
  const perOwner = new Map<string, number>();
  for (const inv of rows) {
    try {
      const plan = planReminder(inv, today);
      if (!plan || !inv.due_date || !inv.client?.email) continue;
      if (blocked.has(inv.owner)) continue;
      if (tried >= MAX_PER_RUN) break;
      if ((perOwner.get(inv.owner) ?? 0) >= OWNER_DAILY_CAP) { capped++; continue; }
      tried++;
      const left = Math.max(0, round2(totals(inv).total - paidSoFar(inv)));
      // 1. claim it first: the log is written BEFORE the email, and only if this reminder is not in it yet,
      //    so a retried or overlapping run can never send the same reminder twice
      const now = new Date().toISOString();
      const before = inv.reminder_log ?? [];
      const log: ReminderLogEntry[] = [...before, ...plan.skip.map((k) => ({ k, at: now, skipped: true })), { k: plan.send, at: now }];
      const { data: claimed, error: claimError } = await admin.from("invoices").update({ reminder_log: log }).eq("id", inv.id)
        .not("reminder_log", "cs", JSON.stringify([{ k: plan.send }])).select("id");
      if (claimError || !claimed?.length) { if (claimError) console.error("[cron] claim failed:", claimError.message); continue; }
      perOwner.set(inv.owner, (perOwner.get(inv.owner) ?? 0) + 1);
      // 2. send; if it fails, give the claim back so tomorrow tries again
      const ok = await sendReminderEmail({
        to: inv.client.email, key: plan.send, owner: nameOf.get(inv.owner) ?? "Your supplier", clientName: inv.client.name,
        number: inv.number, amount: money(inv.currency, left), due: niceDate(inv.due_date), days: Math.abs(daysBetween(inv.due_date, today)), slug: inv.slug,
      });
      if (!ok) {
        failed++;
        await admin.from("invoices").update({ reminder_log: before }).eq("id", inv.id);
        continue;
      }
      sent++; skipped += plan.skip.length;
    } catch (e) {
      failed++;
      console.error("[cron] reminder failed for one invoice:", e instanceof Error ? e.message : e);
      Sentry.captureException(e);
    }
  }
  if (failed) console.error(`[cron] invoice reminders: ${failed} failed, ${sent} sent`);
  if (capped) console.error(`[cron] invoice reminders: ${capped} held back by the daily per-account cap of ${OWNER_DAILY_CAP}`);
  return NextResponse.json({ ok: true, today, sent, skipped, failed, capped, left: Math.max(0, rows.length - tried) });
}
