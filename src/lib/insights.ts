import { BRAND } from "@/components/BrandIcon";
import { rollup } from "@/lib/analytics";
import type { EventRow } from "@/lib/types";
import { countryName, fmtNumber } from "@/lib/utils";

/**
 * Turns raw visits and taps into what the Insights screens show (Figma D4, D5).
 * Kept free of server-only imports so the sample-data screens can use the types.
 */

/** One line in a "Where they came from" style list. */
export interface BarRow {
  label: string;
  /** share of the total, 0–100 */
  pct: number;
  /** brand tile to show before the label, when there is one */
  tile?: string | null;
  /** small note under the bar */
  note?: string;
  /** two-letter country code, for its flag */
  code?: string;
  /** how many, when known (the share is rounded; this is exact) */
  n?: number;
}

export interface DayCount { label: string; visits: number; taps: number; people?: number; /** different people who tapped a card that day (the range functions from migration 0017) */ tappers?: number; /** the longer words for a tooltip ("Week of 10 Nov") */ title?: string }

/**
 * One day's tap rate, in %: the people who tapped a card out of the people who visited that day (the same
 * definition as the headline). Without per-day tappers (before migration 0017) it falls back to taps per visit.
 */
export function dayRate(d: Pick<DayCount, "visits" | "taps" | "people" | "tappers">): number {
  if (d.tappers !== undefined && d.people) return Math.min(100, Math.round((d.tappers / d.people) * 100));
  return d.visits ? Math.min(100, Math.round((d.taps / d.visits) * 100)) : 0;
}

/** The period a screen shows, in words, and how its bars are drawn. */
export interface PeriodInfo {
  key: string;
  /** "Last 7 days", "November", "12 – 23 Nov" */
  label: string;
  /** "17 – 23 Nov" */
  sub: string;
  /** "This week" / "In the last 30 days" */
  now: string;
  /** "last week" / "the 30 days before"; null when there is nothing to compare with (all time) */
  before: string | null;
  gran: "day" | "week" | "month";
  days: number | null;
  endsToday: boolean;
}
/** How one Smart rule did: who was shown it and how many of them tapped a card. */
export interface SmartResult { id: string; label: string; views: number; people: number; taps: number; tappers: number; /** % of people who tapped a card */ rate: number | null }
export interface Idea { id: string; title: string; body: string; cta?: { label: string; href: string } }
export interface FilterOpt { value: string; label: string; n: number }
/** The filters on a screen: what is on, what can be chosen, and how many of the whole period they leave. */
export interface Filtering {
  active: { key: "src" | "country" | "device" | "city" | "browser" | "os"; label: string }[];
  options: { sources: FilterOpt[]; countries: FilterOpt[]; devices: FilterOpt[]; cities: FilterOpt[]; browsers: FilterOpt[]; systems: FilterOpt[] };
  shown: number;
  of: number;
}

/** A list line with its count and share, for the panels that show "38 · 60%". */
export interface CountRow { label: string; n: number; pct: number; code?: string; tile?: string | null }

/** What the newer analytics add to both screens (see src/lib/stats.ts). Missing when the old numbers are shown. */
export interface StatsExtra {
  /** all time: `total` is views for a page and clicks for a link */
  lifetime: { total: number; views?: number; taps?: number; rate: number | null; qr: number; link?: number };
  hours: number[];
  weekdays: number[];
  /** enough visits or clicks for "best day" and "best time" to mean something */
  enough?: boolean;
  bestDay: { label: string; n: number; index: number } | null;
  bestHour: { label: string; n: number; index: number } | null;
  cities: CountRow[];
  browsers: CountRow[];
  systems: CountRow[];
  /** scans of the printed QR code in this period */
  qr: number;
  /** a link's clicks split into "Link" and "QR code" */
  via: CountRow[];
  /** each person counted once a day */
  people: number;
  /** "Most came from Instagram, in Ghana, on phones." */
  line: string | null;
  /** where card taps came from (a page only) */
  tapSources?: CountRow[];
  canExport: boolean;
  exportHref: string;
  tz: string;
}

/** 🇬🇭 from "GH". */
export const flagOf = (code?: string) => code && /^[A-Za-z]{2}$/.test(code)
  ? String.fromCodePoint(...code.toUpperCase().split("").map((c) => 127397 + c.charCodeAt(0))) : "";

/** "This week" / "In the last 30 days" and the period before it. */
export function periodWords(range: number) {
  return range === 7
    ? { now: "This week", before: "last week" }
    : { now: `In the last ${range} days`, before: `the ${range} days before` };
}

export const DIRECT = "Opened your link directly";
/** The short name shown on cards, rings and filters (YouTube says the same: "Direct or unknown"). */
export const DIRECT_SHORT = "Direct or unknown";
export const DIRECT_NOTE = "Typed or pasted it, opened a saved link, or came from an app that does not say where.";

/** "Instagram" → "instagram", so the row gets the real logo. */
export function tileFor(name: string) {
  const k = name.toLowerCase().replace(/\s+/g, "-");
  if (k === "twitter") return "x";
  return BRAND[k] ? k : null;
}

/** "mobile" → "Phone", as Figma says it. */
export function deviceWord(d: string | null | undefined) {
  if (!d) return "Unknown";
  const k = d.toLowerCase();
  return k === "mobile" ? "Phone" : k === "desktop" ? "Computer" : k === "tablet" ? "Tablet" : d[0].toUpperCase() + d.slice(1);
}

/** Counts → rows with a share of the total. `keep` rows are shown; the rest go into `rest` when given. */
export function shares(entries: [string, number][], total: number, keep: number, rest?: string): [string, number][] {
  const sorted = [...entries].sort((a, b) => b[1] - a[1]);
  const shown = sorted.slice(0, keep);
  const others = sorted.slice(keep).reduce((s, [, n]) => s + n, 0);
  if (rest && others > 0) shown.push([rest, others]);
  return total ? shown : [];
}

export const pctOf = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

function count<T>(rows: T[], pick: (r: T) => string) {
  const m = new Map<string, number>();
  for (const r of rows) { const k = pick(r); m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m.entries()];
}

const weekday = (date: string, style: "short" | "long") =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en", { weekday: style, timeZone: "UTC" });

/** Bars per day: weekday names for a week, dates for longer. */
export function perDay(views: EventRow[], clicks: EventRow[], range: number): DayCount[] {
  const v = rollup(views, range).byDay, c = rollup(clicks, range).byDay;
  // different people each day: one visitor counted once a day
  const seen = new Map<string, Set<string>>();
  for (const r of views) {
    const d = r.ts.slice(0, 10);
    if (!seen.has(d)) seen.set(d, new Set());
    seen.get(d)!.add(r.visitor_hash ?? `${r.ts}`);
  }
  return v.map((d, i) => ({
    label: range <= 7 ? weekday(d.date, "short") : new Date(d.date + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
    visits: d.count, taps: c[i]?.count ?? 0, people: seen.get(d.date)?.size ?? 0,
  }));
}

export interface InsightsData {
  range: number;
  maxDays: number;
  headline: string | null;
  summary: string | null;
  views: number;
  taps: number;
  people: number;
  /** people who tapped a card, out of people who visited, in % (null when nobody visited) */
  rate?: number | null;
  /** the different people who tapped a card in the period, each counted once a day (exact; missing before migration 0013) */
  tappers?: number;
  /** against the period before: % for views and taps, points for the tap rate; null when there's nothing to compare */
  change?: { views: number | null; taps: number | null; rate: number | null };
  days: DayCount[];
  top: { id: string; title: string; tile: string | null; taps: number }[];
  sources: BarRow[];
  countries: BarRow[];
  devices: BarRow[];
  extra?: StatsExtra;
  period?: PeriodInfo;
  filtering?: Filtering;
  /** how each Smart rule did (a page with Smart rules) */
  smart?: SmartResult[];
  /** things worth doing, from the numbers (see ideas.ts) */
  ideas?: Idea[];
  /** the tip under the sources ring (the biggest named source): "Make a rule" when the plan has Smart rules, otherwise "put your best card first" */
  ruleTip?: { label: string; href: string; kind?: "rule" | "card" };
}

/** Everything on Insights (D4), from this period's events and the period before. */
export function buildInsights({ range, maxDays, views, clicks, prevViews, prevClicks = 0, links }: {
  range: number; maxDays: number;
  views: EventRow[]; clicks: (EventRow & { link: { id: string } | null })[]; prevViews: number; prevClicks?: number;
  links: { id: string; title: string; destination: string; tile: string | null }[];
}): InsightsData {
  const v = rollup(views, range), c = rollup(clicks, range);
  const perLink = new Map<string, number>();
  for (const r of clicks) if (r.link) perLink.set(r.link.id, (perLink.get(r.link.id) ?? 0) + 1);
  const top = links.map((l) => ({ id: l.id, title: l.title, tile: l.tile, taps: perLink.get(l.id) ?? 0 }))
    .filter((l) => l.taps > 0).sort((a, b) => b.taps - a.taps).slice(0, 4);

  // where they came from, where they are and what they use: counted over visits to the page
  const base = views.length ? views : clicks;
  const total = base.length;
  const src = shares(count(base, (r) => r.referrer ?? DIRECT), total, 4);
  const where = shares(count(base, (r) => (r.country && /^[A-Za-z]{2}$/.test(r.country) ? r.country.toUpperCase() : countryName(r.country))), total, 4, "Elsewhere");
  const used = shares(count(base, (r) => deviceWord(r.device)), total, 3);

  const words = periodWords(range);
  const has = v.total + c.total > 0;
  let summary: string | null = null;
  if (has) {
    const parts: string[] = [];
    if (prevViews > 0) {
      const d = Math.round(((v.total - prevViews) / prevViews) * 100);
      parts.push(d > 0 ? `Up ${d}% on ${words.before}.` : d < 0 ? `Down ${-d}% on ${words.before}.` : `The same as ${words.before}.`);
    }
    const most: string[] = [];
    if (src[0]) most.push(src[0][0] === DIRECT ? "most opened your link directly" : `most came from ${src[0][0]}`);
    if (where[0] && where[0][0] !== "Unknown" && where[0][0] !== "Elsewhere") most.push(`most are in ${where[0][0]}`);
    if (top[0]) most.push(`“${top[0].title}” is the most tapped`);
    if (most.length) {
      const s = most.length > 1 ? `${most.slice(0, -1).join(", ")}, and ${most[most.length - 1]}` : most[0];
      parts.push(s[0].toUpperCase() + s.slice(1) + ".");
    }
    summary = parts.join(" ") || null;
  }

  const rows = (list: [string, number][], tiles = false): BarRow[] => list.map(([label, n]) => ({
    label, pct: pctOf(n, total), tile: tiles && label !== DIRECT ? tileFor(label) : null, note: label === DIRECT ? DIRECT_NOTE : undefined,
  }));

  const pctChange = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
  const rateNow = v.total ? (c.total / v.total) * 100 : 0, rateBefore = prevViews ? (prevClicks / prevViews) * 100 : 0;
  return {
    range, maxDays,
    change: { views: pctChange(v.total, prevViews), taps: pctChange(c.total, prevClicks), rate: prevViews && v.total ? Math.round(rateNow - rateBefore) : null },
    headline: has ? `${words.now} ${fmtNumber(v.total)} ${v.total === 1 ? "person" : "people"} opened your page and ${fmtNumber(c.total)} tapped a link.` : null,
    summary,
    views: v.total, taps: c.total, people: v.unique,
    days: perDay(views, clicks, range),
    top,
    sources: rows(src, true),
    countries: where.map(([k, n]) => ({ label: /^[A-Z]{2}$/.test(k) ? countryName(k) : k, code: /^[A-Z]{2}$/.test(k) ? k : undefined, pct: pctOf(n, total) })),
    devices: rows(used),
  };
}

// ───────────────────────── one short link (Figma "One link · data")
export interface LinkDataRow { label: string; n: number; pct: number }
export interface LinkData {
  id: string;
  title: string;
  tile: string | null;
  short: string;
  slug: string;
  /** "Goes to tickets.example.com/dec · Made 12 Nov" */
  line: string;
  status: "Active" | "Paused" | "Expired";
  /** asks for a password before it opens */
  protected?: boolean;
  range: number;
  maxDays: number;
  clicks: number;
  /** % against the period before; null when there is nothing to compare */
  change: number | null;
  /** clicks today; null for a period that ended earlier */
  today: number | null;
  /** % against yesterday; null when yesterday had none */
  todayChange: number | null;
  /** average clicks a day over the period (shown when "today" does not apply) */
  perDay?: number | null;
  topSource: { label: string; pct: number } | null;
  topDevice: { label: string; pct: number } | null;
  days: DayCount[];
  where: LinkDataRow[];
  how: LinkDataRow[];
  devices: LinkDataRow[];
  recent: { id: string; when: string; where: string; how: string; device: string }[];
  extra?: StatsExtra;
  period?: PeriodInfo;
  filtering?: Filtering;
}

/** The numbers and lists on one short link's own page. */
export function buildLinkData({ clicks, range, prevClicks, places, ago }: {
  clicks: EventRow[]; range: number; prevClicks: number | null;
  /** bio tag → place name, e.g. "ig" → Instagram bio */
  places: Map<string, { label: string }>;
  ago: (iso: string) => string;
}) {
  const total = clicks.length;
  const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);
  const today = clicks.filter((r) => r.ts.slice(0, 10) === day(0)).length;
  const yesterday = clicks.filter((r) => r.ts.slice(0, 10) === day(1)).length;
  const pct = (now: number, before: number | null) => (before && before > 0 ? Math.round(((now - before) / before) * 100) : null);
  const placeOf = (r: EventRow) => {
    const c = r.country && r.country !== "Unknown" ? countryName(r.country) : "";
    return [r.city && r.city !== "Unknown" ? r.city : "", c].filter(Boolean).join(", ") || "Unknown place";
  };
  const howOf = (r: EventRow) => (r.bio_tag && places.get(r.bio_tag)?.label) || r.referrer || DIRECT_SHORT;
  const rows = (list: [string, number][]): LinkDataRow[] => list.map(([label, n]) => ({ label, n, pct: pctOf(n, total) }));
  const where = rows(shares(count(clicks, placeOf), total, 4));
  const how = rows(shares(count(clicks, howOf), total, 4));
  const devices = rows(shares(count(clicks, (r) => deviceWord(r.device)), total, 3));
  return {
    clicks: total,
    change: pct(total, prevClicks),
    today,
    todayChange: pct(today, yesterday),
    topSource: how[0] ? { label: how[0].label, pct: how[0].pct } : null,
    topDevice: devices[0] ? { label: devices[0].label, pct: devices[0].pct } : null,
    days: perDay([], clicks, range),
    where, how, devices,
    recent: clicks.slice(0, 5).map((r, i) => ({ id: `${r.ts}-${i}`, when: `${ago(r.ts)} ago`, where: placeOf(r), how: howOf(r), device: deviceWord(r.device) })),
  };
}
