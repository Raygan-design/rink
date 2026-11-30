import { daysBetween, todayIn } from "@/lib/range";

/** Words for dates on the Forms screens, in the owner's time zone (so "today" is their today). */
const dayIn = (iso: string, tz: string) => todayIn(tz, new Date(iso).getTime());
const short = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "today" or "12 Nov": for "Contact · made 12 Nov". */
export function madeLabel(iso: string, tz: string, now = Date.now()) {
  const day = dayIn(iso, tz);
  return day === todayIn(tz, now) ? "today" : short(day);
}

/** "2 hours ago", "Yesterday", "3 days ago", "12 Nov", or "No answers yet". */
export function lastAnswerLabel(iso: string | null, tz: string, now = Date.now()) {
  if (!iso) return "No answers yet";
  const day = dayIn(iso, tz);
  const ago = daysBetween(day, todayIn(tz, now));
  if (ago <= 0) {
    const m = Math.max(1, Math.floor((now - new Date(iso).getTime()) / 60_000));
    if (m < 60) return m === 1 ? "1 minute ago" : `${m} minutes ago`;
    const h = Math.floor(m / 60);
    return h === 1 ? "1 hour ago" : `${h} hours ago`;
  }
  if (ago === 1) return "Yesterday";
  if (ago < 7) return `${ago} days ago`;
  return short(day);
}

/** "Sat 28 Nov 2026, 9:14 am" for one answer's header. */
export function sentLabel(iso: string, tz: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: tz });
  const time = d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: tz }).replace(/\s?([ap])m/i, (_, x) => ` ${x.toLowerCase()}m`);
  return `${date.replace(",", "")}, ${time}`;
}
