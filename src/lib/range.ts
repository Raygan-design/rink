import { LAUNCH_LIMITS, PAID_LIMITS, PLAN_LIMITS, PLAN_NAME, type Limits, type PlanKey } from "@/lib/plan-limits";

/** The limits table for a screen: pass `on` from await plansEnforced() so the period menu matches what the database will allow. Default: the app switch alone (tests). */
export type LimitTable = Record<PlanKey, Limits>;
export const limitTable = (on: boolean): LimitTable => (on ? PAID_LIMITS : LAUNCH_LIMITS);

/**
 * Which period an analytics screen shows, and which plan may look at it. Pure functions, so every rule is tested.
 *
 * The quick chips are 7, 14 and 30 days; "More" adds 90 days, 12 months, this month, last month, this year and all
 * time; "Custom" is two dates. The period the screen opens on is always the last 7 days. How far back a plan may
 * look: Free 7 days, Starter 30, Pro all time (see PLAN_LIMITS).
 */
export type RangeKey = "7" | "14" | "30" | "90" | "365" | "month" | "lastmonth" | "year" | "all" | "custom";
export const QUICK: RangeKey[] = ["7", "14", "30"];
export const MORE: RangeKey[] = ["90", "365", "month", "lastmonth", "year", "all"];
const KEYS = new Set<string>([...QUICK, ...MORE, "custom"]);

export interface Selection {
  key: RangeKey;
  /** first day, YYYY-MM-DD; null means "all time" */
  from: string | null;
  to: string;
  /** days in the period; null for all time */
  days: number | null;
  /** "Last 7 days", "November", "12 Nov – 23 Nov" */
  label: string;
}

const MS = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const dateOf = (s: string) => new Date(s + "T12:00:00Z");
export const addDays = (s: string, n: number) => iso(new Date(dateOf(s).getTime() + n * MS));
export const daysBetween = (a: string, b: string) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / MS);
const isDate = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(dateOf(s).getTime()) && iso(dateOf(s)) === s;

/** Today's date in a time zone, as YYYY-MM-DD. */
export function todayIn(tz: string, now = Date.now()) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now)); }
  catch { return iso(new Date(now)); }
}

const short = (s: string, year = false) => dateOf(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
const monthName = (s: string) => dateOf(s).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

/** "17 – 23 Nov", "25 Oct – 23 Nov", "12 Nov 2025 – 23 Nov 2026". */
export function spanLabel(from: string, to: string) {
  if (from === to) return short(from, true);
  const fy = from.slice(0, 4), ty = to.slice(0, 4);
  if (fy !== ty) return `${short(from, true)} – ${short(to, true)}`;
  return from.slice(5, 7) === to.slice(5, 7) ? `${dateOf(from).getUTCDate()} – ${short(to)}` : `${short(from)} – ${short(to)}`;
}

/** The period for a key. `custom` needs its own two dates. null if the key or dates make no sense. */
export function resolve(key: RangeKey, today: string, custom?: { from: string; to: string }): Selection | null {
  const n = Number(key);
  if (key === "7" || key === "14" || key === "30" || key === "90" || key === "365") {
    return { key, from: addDays(today, -(n - 1)), to: today, days: n, label: key === "365" ? "Last 12 months" : `Last ${n} days` };
  }
  const y = today.slice(0, 4), m = today.slice(0, 7);
  if (key === "month") return { key, from: `${m}-01`, to: today, days: daysBetween(`${m}-01`, today) + 1, label: monthName(today) };
  if (key === "lastmonth") {
    const last = addDays(`${m}-01`, -1);
    const from = `${last.slice(0, 7)}-01`;
    return { key, from, to: last, days: daysBetween(from, last) + 1, label: monthName(last) };
  }
  if (key === "year") return { key, from: `${y}-01-01`, to: today, days: daysBetween(`${y}-01-01`, today) + 1, label: y };
  if (key === "all") return { key, from: null, to: today, days: null, label: "All time" };
  if (key === "custom" && custom && isDate(custom.from) && isDate(custom.to)) {
    let { from, to } = custom;
    if (from > to) [from, to] = [to, from];
    if (to > today) to = today;
    if (from > to) from = to;
    return { key, from, to, days: daysBetween(from, to) + 1, label: spanLabel(from, to) };
  }
  return null;
}

const ORDER: PlanKey[] = ["free", "starter", "pro"];

/** The lowest plan that may look at this period. */
export function planFor(sel: Selection, today: string, table: LimitTable = PLAN_LIMITS): PlanKey {
  if (sel.key === "custom") {
    // two dates of your own: from Starter up, and as far back as the plan allows
    const back = sel.from ? daysBetween(sel.from, today) + 1 : Infinity;
    return ORDER.find((p) => p !== "free" && table[p].historyDays >= back) ?? "pro";
  }
  if (sel.from === null) return "pro"; // all time
  const back = daysBetween(sel.from, today) + 1;
  return ORDER.find((p) => table[p].historyDays >= back) ?? "pro";
}

export function allowed(sel: Selection, plan: PlanKey, today: string, table: LimitTable = PLAN_LIMITS) {
  if (sel.from === null) return table[plan].allTime;
  if (sel.key === "custom" && plan === "free") return false;
  const back = daysBetween(sel.from, today) + 1;
  return back <= table[plan].historyDays;
}

/** "Starter", for the lock label on a period the plan cannot open. */
export const planNeeded = (sel: Selection, today: string, table: LimitTable = PLAN_LIMITS) => PLAN_NAME[planFor(sel, today, table)];

export interface Params { range?: string; from?: string; to?: string; src?: string; country?: string; device?: string; city?: string; browser?: string; os?: string; via?: string; tag?: string; ref?: string; direct?: string }

/**
 * The period asked for in the address. Anything missing or odd means the last 7 days; a period the plan may not
 * open falls back to the last 7 days too (`blocked` says which one, so the screen can explain).
 */
export function parseSelection(p: Params, plan: PlanKey, today: string, table: LimitTable = PLAN_LIMITS): { sel: Selection; blocked: Selection | null } {
  const key = (KEYS.has(p.range ?? "") ? p.range : "7") as RangeKey;
  const want = resolve(key, today, p.from && p.to ? { from: p.from, to: p.to } : undefined) ?? resolve("7", today)!;
  if (allowed(want, plan, today, table)) return { sel: want, blocked: null };
  return { sel: resolve("7", today)!, blocked: want };
}

/** What the filters in the address mean for the database (see clean_filters in migration 0014). */
export interface Filters { country?: string; device?: string; city?: string; browser?: string; os?: string; via?: "link" | "qr"; tag?: string; referrer?: string; direct?: true }
/** `qrOpen` false (Free with paid plans on): the "QR code" source is refused, so no QR numbers can be asked for by hand. */
export function parseFilters(p: Params, qrOpen = true): Filters {
  const f: Filters = {};
  if (p.country && /^[A-Za-z]{2}$/.test(p.country)) f.country = p.country.toUpperCase();
  if (p.device === "mobile" || p.device === "desktop" || p.device === "tablet") f.device = p.device;
  // a place or a browser name: letters, digits and a few marks only
  if (p.city && /^[\p{L}\p{N} .'(),-]{1,80}$/u.test(p.city)) f.city = p.city;
  if (p.browser && /^[A-Za-z0-9 .-]{1,20}$/.test(p.browser)) f.browser = p.browser;
  if (p.os && /^[A-Za-z0-9 .-]{1,20}$/.test(p.os)) f.os = p.os;
  const src = p.src ?? "";
  if (src === "qr") { if (qrOpen) f.via = "qr"; }
  else if (src === "direct") f.direct = true;
  else if (src.startsWith("tag:") && /^[a-z0-9_-]{1,20}$/.test(src.slice(4))) f.tag = src.slice(4);
  else if (src.startsWith("ref:") && src.length <= 84) f.referrer = src.slice(4);
  return f;
}
export const hasFilters = (f: Filters) => Object.keys(f).length > 0;

/** Words for "This week" / "last week" style sentences, and the period's bar size. */
export function words(sel: Selection) {
  if (sel.key === "7") return { now: "This week", before: "last week" as string | null };
  if (sel.key === "all") return { now: "Since the start", before: null };
  if (sel.key === "month") return { now: "This month so far", before: `the ${sel.days} days before` };
  const d = sel.days ?? 0;
  return { now: sel.key === "custom" ? sel.label : sel.key === "year" ? `So far in ${sel.label}` : `In the last ${d} days`, before: `the ${d} days before` };
}

/** One address for a screen with some parts changed (undefined removes a part). */
export function hrefWith(base: string, current: Params, patch: Partial<Record<keyof Params, string | undefined>>) {
  const q = new URLSearchParams();
  const merged: Record<string, string | undefined> = { ...current, ...patch };
  for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

// ───────────────────────── the menu
export interface MenuItem { key: RangeKey; label: string; href: string; /** the plan that unlocks it, when the current plan cannot open it */ lock: string | null; current: boolean }
export interface Controls {
  quick: MenuItem[];
  more: MenuItem[];
  custom: { lock: string | null; min: string; max: string; from: string; to: string; current: boolean };
  /** the address with everything except the period (to build Apply and filter addresses) */
  query: Params;
  base: string;
  /** where a locked period sends you */
  upgrade: string;
  /** Free: the Filter button is shown locked (Starter and Pro filter by country, device, source...) */
  filtersLocked?: boolean;
}

/**
 * Everything the date menu shows: the quick chips (7, 14, 30 days), the More list, and the Custom picker, each with
 * the plan that unlocks it when the current plan cannot open it. `p` is the current address, so the filters stay.
 */
export function buildControls(base: string, p: Params, sel: Selection, plan: PlanKey, today: string, upgrade = "/dashboard/settings?tab=billing", table: LimitTable = PLAN_LIMITS): Controls {
  const item = (key: RangeKey): MenuItem => {
    const r = resolve(key, today)!;
    return {
      key, label: r.label, current: sel.key === key,
      href: hrefWith(base, p, { range: key === "7" ? undefined : key, from: undefined, to: undefined }),
      lock: allowed(r, plan, today, table) ? null : planNeeded(r, today, table),
    };
  };
  const hist = table[plan].historyDays;
  const min = plan === "free" ? addDays(today, -6) : addDays(today, -(Math.min(hist, 3650) - 1));
  return {
    quick: QUICK.map(item),
    more: MORE.map(item),
    custom: {
      lock: plan === "free" ? "Starter" : null, min, max: today,
      from: sel.key === "custom" && sel.from ? sel.from : addDays(today, -6), to: sel.key === "custom" ? sel.to : today, current: sel.key === "custom",
    },
    query: p, base, upgrade,
  };
}

/** The moment a day starts in a time zone, as an ISO time (for reading rows between two days). */
export function startOfDayIso(date: string, tz: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  const offset = (t: number) => {
    try {
      const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(t));
      const g = (k: string) => Number(parts.find((p) => p.type === k)!.value);
      return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - Math.floor(t / 1000) * 1000;
    } catch { return 0; }
  };
  let start = guess - offset(guess);
  start = guess - offset(start); // once more, in case the first guess fell on the other side of a clock change
  return new Date(start).toISOString();
}
