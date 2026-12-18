/**
 * The "window" Starter limits are counted in: one month counted from the person's BILLING DAY, not the calendar month and not
 * their time zone. A yearly plan still gets a fresh window every month. The database does the same sum
 * (supabase/migrations/0066_limits_per_window.sql: window_edge, limit_window); this copy is only for showing dates when the
 * database cannot be asked, and for the tests that keep the two the same. All times are UTC midnight.
 */

/** The billing day of a month (0 = January) at 00:00 UTC. A short month uses its last day: day 31 gives 28 Feb. */
export function windowEdge(year: number, month0: number, anchor: number): Date {
  const y = year + Math.floor(month0 / 12);
  const m = ((month0 % 12) + 12) % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(Math.max(1, anchor), last)));
}

export interface Sub { period_end: string | Date; anchor_day?: number | null }

/** The window that contains `at`: starts on the billing day, ends on the next one. No subscription: the UTC calendar month. */
export function limitWindow(sub: Sub | null | undefined, at: Date = new Date()): { start: Date; end: Date } {
  const y = at.getUTCFullYear();
  let m = at.getUTCMonth();
  const end = sub ? new Date(sub.period_end) : null;
  if (!sub || !end || Number.isNaN(end.getTime())) return { start: new Date(Date.UTC(y, m, 1)), end: new Date(Date.UTC(y, m + 1, 1)) };
  const a = sub.anchor_day ?? end.getUTCDate();
  let start = windowEdge(y, m, a);
  if (start.getTime() > at.getTime()) { m -= 1; start = windowEdge(y, m, a); }
  return { start, end: windowEdge(y, m + 1, a) };
}

/** "7 February" (the same day-and-month wording as the rest of the app) */
export const windowLabel = (d: Date): string => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
