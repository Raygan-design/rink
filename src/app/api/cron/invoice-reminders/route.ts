import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { daysBetween, money, niceDate, shapeInvoice, totals, paidSoFar, round2, type ReminderLogEntry } from "@/lib/invoices";
import { sendReminderEmail } from "@/lib/reminder-email";
import { planReminder } from "@/lib/reminders";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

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

  const admin = createAdmin();
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await admin.from("invoices")
    .select("*, client:invoice_clients(id,name,email,phone), payments:invoice_payments(amount,paid_on)")
    .eq("auto_remind", true).eq("status", "sent");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rows = (data ?? []).map((r) => shapeInvoice(r as Record<string, unknown>));
  const owners = [...new Set(rows.map((r) => r.owner))];
  const { data: pages } = owners.length ? await admin.from("pages").select("owner,display_name,username").in("owner", owners) : { data: [] };
  const nameOf = new Map((pages ?? []).map((p) => [String(p.owner), String(p.display_name || p.username)]));

  let sent = 0, skipped = 0, failed = 0;
  for (const inv of rows) {
    const plan = planReminder(inv, today);
    if (!plan || !inv.due_date || !inv.client?.email) continue;
    const left = Math.max(0, round2(totals(inv).total - paidSoFar(inv)));
    const ok = await sendReminderEmail({
      to: inv.client.email, key: plan.send, owner: nameOf.get(inv.owner) ?? "Your supplier", clientName: inv.client.name,
      number: inv.number, amount: money(inv.currency, left), due: niceDate(inv.due_date), days: Math.abs(daysBetween(inv.due_date, today)), slug: inv.slug,
    });
    if (!ok) { failed++; continue; } // tried again tomorrow
    const now = new Date().toISOString();
    const log: ReminderLogEntry[] = [...(inv.reminder_log ?? []), ...plan.skip.map((k) => ({ k, at: now, skipped: true })), { k: plan.send, at: now }];
    await admin.from("invoices").update({ reminder_log: log }).eq("id", inv.id);
    sent++; skipped += plan.skip.length;
  }
  return NextResponse.json({ ok: true, today, sent, skipped, failed });
}
