import { chargeFor, DAY, subtractPeriod, type Method, type Period, type Receipt, type SubRow } from "@/lib/billing";

/**
 * Sample Plan and billing for /demo/dash/settings . Dates are worked out from today and amounts come from
 * chargeFor, so they always match the code's prices. Nothing is saved: every button only walks the screens.
 *   ?plan=starter|pro   a running plan paid by card in US$ (add ?period=monthly|yearly, default monthly)
 *   ?bill=active        the same, renews in 20 days (Pro unless ?plan= says Starter)
 *   ?bill=ending        cancelled, ends in 20 days        ?bill=late   a card payment failed 2 days ago
 *   ?bill=soon          mobile money (cedis), 2 days left ?bill=ended  mobile money ran out 2 days ago (grace days)
 *   ?bill=pending  an active Pro plan with a switch to Starter waiting for the end of the period ("Keep Pro")
 *   ?bill=active&momo=1  a running mobile money plan ("Renew by <date>. We email you 3 days before.")
 *   ?country=NG on the settings screen: a person outside Ghana (the add-payment window shows card only)
 * With neither, the person is on Free (the first-time screens).
 */
export function demoBilling(bill: string | undefined, now = new Date(), plan?: string, periodIn?: string, momoParam?: string) {
  const paid: "starter" | "pro" | null = plan === "starter" ? "starter" : plan === "pro" ? "pro" : null;
  if (!bill && !paid) return { sub: null, methods: [] as Method[], receipts: [] as Receipt[] };
  const kind = paid ?? "pro";
  const period: Period = periodIn === "yearly" ? "yearly" : "monthly";
  const momoPlan = bill === "soon" || bill === "ended" || momoParam === "1";
  const currency = momoPlan ? "GHS" : "USD";
  const amount = chargeFor(kind, currency, period);
  const end = bill === "soon" ? new Date(now.getTime() + 2 * DAY) : bill === "ended" ? new Date(now.getTime() - 2 * DAY) : new Date(now.getTime() + 20 * DAY);
  const momo: Method = { id: "m1", kind: "momo", brand: "mtn", last4: "4567", masked: "MTN MoMo 024 *** 4567", exp_month: null, exp_year: null, nickname: "Main MoMo", is_default: true, is_backup: false };
  const visa: Method = { id: "m2", kind: "card", brand: "visa", last4: "4242", masked: "Visa ending 4242", exp_month: 8, exp_year: now.getUTCFullYear() + 2, nickname: null, is_default: true, is_backup: false };
  const late = bill === "late", ended = bill === "ended";
  // a dollar plan has a card; a cedi plan has mobile money (and a backup card)
  const methods: Method[] = momoPlan ? [momo, { ...visa, is_default: false, is_backup: true }] : [visa];
  const last = subtractPeriod(end, period);
  const mk = (id: string, n: number, status: "paid" | "failed", at: Date): Receipt => ({
    id, plan: kind, period, currency, amount, status, method_label: momoPlan ? momo.masked : visa.masked, method_kind: momoPlan ? "momo" : "card", method_last4: momoPlan ? "4567" : "4242",
    receipt_no: n, created_at: at.toISOString(), ...(status === "paid" ? { period_start: last.toISOString(), period_end: end.toISOString() } : {}),
  });
  const receipts: Receipt[] = [mk("r1", 12, "paid", last), mk("r2", 11, "failed", subtractPeriod(last, period))];
  const sub: SubRow = {
    plan: kind, period, currency, amount, status: late || ended ? "past_due" : "active", period_end: (late ? new Date(now.getTime() - 2 * DAY) : end).toISOString(),
    cancel_at_period_end: bill === "ending", ...(bill === "pending" ? { pending_plan: "starter" as const, pending_period: period } : {}), method_id: momoPlan ? "m1" : "m2", last_failed_at: late || ended ? new Date(now.getTime() - 2 * DAY).toISOString() : null,
    past_due_reason: late ? "failed" : ended ? "momo" : null, card_fallback: false, retry_count: late ? 1 : 0, anchor_day: end.getUTCDate(),
  };
  return { sub, methods, receipts };
}
