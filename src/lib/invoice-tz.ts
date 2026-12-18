/**
 * "This month" for the invoice count is the owner's own month: it starts at THEIR midnight on the 1st
 * (Lagos, Nairobi, Accra, anywhere), not at UTC midnight. Pure, so it is tested. The database does the same sum
 * with the account's time_zone (supabase/migrations/0062_invoice_fixes.sql, enforce_invoice_limit).
 */

/** Is this a time zone name the browser and the database both know? "UTC" when it is not. */
export function validTimeZone(tz: unknown): string {
  if (typeof tz !== "string" || !/^[A-Za-z][A-Za-z0-9_+\-]*(\/[A-Za-z0-9_+\-]+){0,2}$/.test(tz)) return "UTC";
  try { new Intl.DateTimeFormat("en-CA", { timeZone: tz }); return tz; } catch { return "UTC"; }
}

/** The date and clock in a time zone at a moment, as numbers. */
function parts(tz: string, ms: number) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ms))) if (p.type !== "literal") o[p.type] = Number(p.value);
  return o as { year: number; month: number; day: number; hour: number; minute: number; second: number };
}

/** How far ahead of UTC a time zone is at a moment (milliseconds). */
function offsetMs(tz: string, ms: number): number {
  const p = parts(tz, ms);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** The year and month it is right now in the owner's time zone. */
export function localMonth(tz: string, now = Date.now()): { year: number; month: number } {
  const p = parts(validTimeZone(tz), now);
  return { year: p.year, month: p.month };
}

/** The moment (UTC) the owner's current month began. */
export function monthStartInstant(tz: string, now = Date.now()): Date {
  const z = validTimeZone(tz);
  const { year, month } = localMonth(z, now);
  const guess = Date.UTC(year, month - 1, 1);
  let at = guess - offsetMs(z, guess);
  at = guess - offsetMs(z, at); // once more: the offset can differ at the 1st itself (a clock change)
  return new Date(at);
}

/** "2026-12-01": the key the monthly counter uses (the first day of the owner's month). */
export function monthKey(tz: string, now = Date.now()): string {
  const { year, month } = localMonth(tz, now);
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

/** "1 January": when the owner's next month starts, in words. */
export function nextMonthLabel(tz: string, now = Date.now()): string {
  const { year, month } = localMonth(tz, now);
  return `1 ${new Date(Date.UTC(year, month, 1)).toLocaleString("en-GB", { month: "long", timeZone: "UTC" })}`;
}

/** A saved time zone may change at most once a week, so nobody can flip between two zones to pick which month an invoice counts in. */
export const TZ_CHANGE_DAYS = 7;
export function mayChangeZone(savedAt: string | null | undefined, now = Date.now()): boolean {
  if (!savedAt) return true;
  return now - new Date(savedAt).getTime() >= TZ_CHANGE_DAYS * 86_400_000;
}
