import { chargeFor, DAY, subtractPeriod, type Method, type Receipt, type SubRow } from "@/lib/billing";

/**
 * Sample Plan and billing for /demo/dash/settings?bill=… . Dates are worked out from today and amounts come from
 * chargeFor, so they always match the code's prices.
 *   active  Pro monthly, renews in 20 days     ending   cancelled, ends in 20 days
 *   soon    mobile money, 2 days left          ended    mobile money ran out 2 days ago (grace days)
 *   late    a card payment failed 2 days ago
 */
export function demoBilling(bill: string | undefined, now = new Date()) {
  if (!bill) return { sub: null, methods: [] as Method[], receipts: [] as Receipt[] };
  const amount = chargeFor("pro", "GHS", "monthly");
  const end = bill === "soon" ? new Date(now.getTime() + 2 * DAY) : bill === "ended" ? new Date(now.getTime() - 2 * DAY) : new Date(now.getTime() + 20 * DAY);
  const methods: Method[] = [
    { id: "m1", kind: "momo", brand: "mtn", last4: "4567", masked: "MTN MoMo 024 *** 4567", exp_month: null, exp_year: null, nickname: "Main MoMo", is_default: true, is_backup: false },
    { id: "m2", kind: "card", brand: "visa", last4: "4242", masked: "Visa ending 4242", exp_month: 8, exp_year: now.getUTCFullYear() + 2, nickname: null, is_default: false, is_backup: true },
  ];
  const last = subtractPeriod(end, "monthly");
  const receipts: Receipt[] = [
    { id: "r1", plan: "pro", period: "monthly", currency: "GHS", amount, status: "paid", method_label: "MTN MoMo 024 *** 4567", method_kind: "momo", method_last4: "4567", receipt_no: 12, created_at: last.toISOString(), period_start: last.toISOString(), period_end: end.toISOString() },
    { id: "r2", plan: "pro", period: "monthly", currency: "GHS", amount, status: "failed", method_label: "Visa ending 4242", method_kind: "card", method_last4: "4242", receipt_no: 11, created_at: subtractPeriod(last, "monthly").toISOString() },
  ];
  const late = bill === "late", ended = bill === "ended";
  const sub: SubRow = {
    plan: "pro", period: "monthly", currency: "GHS", amount, status: late || ended ? "past_due" : "active", period_end: (late ? new Date(now.getTime() - 2 * DAY) : end).toISOString(),
    cancel_at_period_end: bill === "ending", method_id: late ? "m2" : "m1", last_failed_at: late || ended ? new Date(now.getTime() - 2 * DAY).toISOString() : null,
    past_due_reason: late ? "failed" : ended ? "momo" : null, card_fallback: false, retry_count: late ? 1 : 0,
  };
  return { sub, methods: late ? [{ ...methods[0], is_default: false, is_backup: true }, { ...methods[1], is_default: true, is_backup: false }] : methods, receipts };
}
