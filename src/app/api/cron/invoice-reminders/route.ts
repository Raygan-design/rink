import { timingSafeEqual } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { NextResponse, type NextRequest } from "next/server";
import { defaultTimeZone } from "@/lib/currency";
import { daysBetween, money, niceDate, shapeInvoice, totals, paidSoFar, round2, type ReminderLogEntry } from "@/lib/invoices";
import { todayIn } from "@/lib/range";
import { sendReminderEmail } from "@/lib/reminder-email";
import { CLIENT_REMINDER_EMAILS, planReminder } from "@/lib/reminders";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { asPlan } from "@/lib/plan-limits";
import { plansEnforced } from "@/lib/plan-switch-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const MAX_PER_RUN = 150; // what is left is picked up tomorrow
const PAGE = 100; // invoices read per page (the database hands back at most 1,000 anyway)
const BUDGET_MS = 50_000; // of the 60 seconds this function may run
const SEND_MARGIN_MS = 6_000; // stop starting new emails when less than this is left
const SEND_TIMEOUT_MS = 12_000; // the longest one email may take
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
  // "Free = no invoicing" (owner, 18 Dec): when the paid plans are on, a Free owner's invoices never get an automatic reminder, even an old one switched on while they paid
  const enforced = await plansEnforced();
  let lapsed = 0;
  const startedAt = Date.now();
  const timeLeft = () => BUDGET_MS - (Date.now() - startedAt);
  let sent = 0, skipped = 0, failed = 0, tried = 0, capped = 0, looked = 0;
  let stopped: "cap" | "time" | null = null;
  let cursor = "";
  const perOwner = new Map<string, number>();
  const NEW_ACCOUNT_DAYS = 3;

  // invoices are read a page at a time, in id order, so a run that stops early can be picked up again tomorrow without gaps or repeats
  paging: for (;;) {
    let q = admin.from("invoices")
      .select("*, client:invoice_clients(id,name,email,phone), payments:invoice_payments(amount,paid_on)")
      .eq("auto_remind", true).eq("status", "sent").order("id", { ascending: true }).limit(PAGE);
    if (cursor) q = q.gt("id", cursor);
    const { data, error } = await q;
    if (error) return NextResponse.json({ error: error.message, sent, failed }, { status: 500 });
    if (!data?.length) break;
    cursor = String((data[data.length - 1] as { id: string }).id);
    const rows = data.map((r) => shapeInvoice(r as Record<string, unknown>));
    looked += rows.length;
    const owners = [...new Set(rows.map((r) => r.owner))];
    const { data: pages } = await admin.from("pages").select("owner,display_name,username,created_at,delete_requested_at,billing").in("owner", owners);
    const nameOf = new Map((pages ?? []).map((p) => [String(p.owner), String(p.display_name || p.username)]));
    // "today" is the owner's today: the time zone saved on their page, else the one for their money (cedis: Accra, naira: Lagos), else UTC
    const zoneOf = new Map((pages ?? []).map((p) => [String(p.owner), String((p.billing as { tz?: unknown } | null)?.tz ?? "")]));
    // accounts waiting to be deleted, and brand-new accounts (a throwaway account could otherwise email strangers on day one), send nothing
    const freeOwners = new Set<string>();
    if (enforced) {
      const { data: accts } = await admin.from("accounts").select("user_id,plan").in("user_id", owners);
      // an owner with no account row counts as Free too
      const known = new Map((accts ?? []).map((a) => [String(a.user_id), asPlan(a.plan)]));
      for (const o of owners) if ((known.get(o) ?? "free") === "free") freeOwners.add(o);
    }
    const blocked = new Set((pages ?? []).filter((p) => p.delete_requested_at || (p.created_at && Date.now() - new Date(String(p.created_at)).getTime() < NEW_ACCOUNT_DAYS * 86_400_000)).map((p) => String(p.owner)));

    for (const inv of rows) {
      if (tried >= MAX_PER_RUN) { stopped = "cap"; break paging; }
      // keep a margin for the last email and the answer: what is left is picked up tomorrow
      if (timeLeft() < SEND_MARGIN_MS) { stopped = "time"; break paging; }
      try {
        const saved = zoneOf.get(inv.owner) ?? "";
        const today = todayIn(validZone(saved) ? saved : defaultTimeZone(inv.currency));
        const plan = planReminder(inv, today);
        if (!plan || !inv.due_date || !inv.client?.email) continue;
        if (blocked.has(inv.owner)) continue;
        if (freeOwners.has(inv.owner)) { lapsed++; continue; }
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
        // 2. send, but never wait longer than SEND_TIMEOUT_MS; whatever goes wrong (a failed send, a timeout, an error thrown),
        //    the claim is given back so tomorrow tries again instead of the reminder being lost
        // true = sent, false = the mail service said no (safe to try again tomorrow), null = no answer in time: the email may
        // already be on its way, so the claim stays (one missed reminder is better than the same one sent twice)
        let delivered: boolean | null = false;
        try {
          delivered = await withTimeout(sendReminderEmail({
            to: inv.client.email, key: plan.send, owner: nameOf.get(inv.owner) ?? "Your supplier", clientName: inv.client.name,
            number: inv.number, amount: money(inv.currency, left), due: niceDate(inv.due_date), days: Math.abs(daysBetween(inv.due_date, today)), slug: inv.slug,
          }), Math.min(SEND_TIMEOUT_MS, Math.max(1000, timeLeft() - 2000)));
        } finally {
          if (delivered === false) await admin.from("invoices").update({ reminder_log: before }).eq("id", inv.id);
        }
        if (delivered) { sent++; skipped += plan.skip.length; } else failed++;
      } catch (e) {
        failed++;
        console.error("[cron] reminder failed for one invoice:", e instanceof Error ? e.message : e);
        Sentry.captureException(e);
      }
    }
    if (data.length < PAGE) break;
  }
  if (failed) console.error(`[cron] invoice reminders: ${failed} failed, ${sent} sent`);
  if (lapsed) console.error(`[cron] invoice reminders: ${lapsed} skipped because the owner is on the Free plan`);
  if (capped) console.error(`[cron] invoice reminders: ${capped} held back by the daily per-account cap of ${OWNER_DAILY_CAP}`);
  if (stopped) console.error(`[cron] invoice reminders: stopped early (${stopped}); the rest is picked up tomorrow`);
  return NextResponse.json({ ok: true, sent, skipped, failed, capped, lapsed, looked, stopped, more: stopped !== null });
}

/** Gives up waiting after `ms` and answers null (unknown), so a slow email service can't use up the whole run. */
async function withTimeout(p: Promise<boolean>, ms: number): Promise<boolean | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([p, new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); })]);
  } finally { if (timer) clearTimeout(timer); }
}

function validZone(tz: string): boolean {
  if (!tz) return false;
  try { new Intl.DateTimeFormat("en-CA", { timeZone: tz }); return true; } catch { return false; }
}
