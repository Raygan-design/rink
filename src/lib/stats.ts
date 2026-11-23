import { deviceWord, DIRECT, flagOf, tileFor, type BarRow, type DayCount, type InsightsData, type LinkData, type StatsExtra, type CountRow } from "@/lib/insights";
import { PLATFORMS } from "@/lib/presets";
import { countryName, fmtNumber } from "@/lib/utils";

/**
 * Turns the database's totals (link_stats and page_stats, migration 0012) into what the screens show.
 * Pure functions, so every number can be tested. The database already did the adding up, in the owner's own
 * time zone; this only names things (which place a tag is, which country a code is) and works out shares.
 */

// ───────────────────────── what the database hands back
interface N { n: number }
export interface RawSource extends N { tag: string | null; referrer: string | null; via: string | null }
interface RawCommon {
  range: number; tz: string;
  hours: number[]; weekdays: number[];
  countries: (N & { country: string | null })[];
  cities: (N & { city: string | null; country: string | null })[];
  sources: RawSource[];
  devices: (N & { label: string | null })[];
  browsers: (N & { label: string | null })[];
  systems: (N & { label: string | null })[];
}
export interface RawLinkStats extends RawCommon {
  clicks: number; previous: number; today: number; yesterday: number; lifetime: number; qr: number; people: number;
  days: { d: string; n: number }[];
  recent: { ts: string; country: string | null; city: string | null; device: string | null; tag: string | null; referrer: string | null; via: string | null }[];
}
export interface RawPageStats extends RawCommon {
  views: number; previous_views: number; taps: number; previous_taps: number; today_views: number;
  lifetime_views: number; lifetime_taps: number; qr_views: number; people: number;
  /** people who tapped a card, and the earlier period's (migration 0013; missing before it) */
  tappers?: number; previous_tappers?: number; previous_people?: number;
  days: { d: string; views: number; taps: number; people: number }[];
  top_cards: { link_id: string; n: number }[];
  tap_sources: RawSource[];
}

/** A tagged link or a place: tag → the place's name and the platform it belongs to. */
export type Places = Map<string, { label: string; platform: string }>;

/**
 * Your saved places, with the standard tags filled in underneath: rinkbio.com/you/ig is the Instagram link whether or
 * not a place was ever saved for it, so a visit from it must be named Instagram, not "Direct".
 */
export function withDefaultPlaces(saved?: Places): Places {
  const m: Places = new Map(PLATFORMS.map((p) => [p.tag, { label: p.label, platform: p.key }]));
  for (const [tag, v] of saved ?? []) m.set(tag, v);
  return m;
}

// ───────────────────────── how much data before we say something
/** A change in % only means something when there was a fair amount before to compare with (1 → 2 is not "+100%"). */
export const MIN_CHANGE_BASE = 10;
/** "Best day", "best time" and "most came from…" need about this many visits or clicks before they are more than chance. */
export const MIN_FOR_PATTERNS = 20;
/** The one-line summary needs at least this many. */
export const MIN_FOR_SUMMARY = 10;

/** What Home needs from the database: this week, this month, your places and your cards. */
export interface HomeStats { week: RawPageStats; month: RawPageStats; places: Places; cards: Map<string, { title: string }> }

// ───────────────────────── small helpers
export const pctOf = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

/** % change against the period before; null when there was nothing before to compare with. */
export const pctChange = (now: number, before: number | null | undefined) => (before && before >= MIN_CHANGE_BASE ? Math.round(((now - before) / before) * 100) : null);

const PLATFORM_NAME: Record<string, string> = {
  instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", whatsapp: "WhatsApp", x: "X", linkedin: "LinkedIn",
  facebook: "Facebook", snapchat: "Snapchat", telegram: "Telegram", threads: "Threads", twitch: "Twitch", pinterest: "Pinterest",
};

/**
 * Where one group of visits came from, in words.
 * "platform" mode merges your tagged links with the same app's referrals ("Instagram bio" and a click from
 * Instagram are both Instagram). "place" mode keeps your own tag name ("Instagram bio"), for link pages.
 */
export function sourceLabel(s: { tag: string | null; referrer: string | null; via: string | null }, places: Places, mode: "platform" | "place" = "platform") {
  if (s.via === "qr") return "QR code";
  const place = s.tag ? places.get(s.tag) : undefined;
  if (place) return mode === "place" ? place.label : PLATFORM_NAME[place.platform] ?? place.label;
  return s.referrer || DIRECT;
}

/** Groups merged by their label, biggest first. */
export function groupSources(list: RawSource[], places: Places, mode: "platform" | "place" = "platform"): { label: string; n: number }[] {
  const m = new Map<string, number>();
  for (const s of list) { const k = sourceLabel(s, places, mode); m.set(k, (m.get(k) ?? 0) + Number(s.n)); }
  return [...m.entries()].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n);
}

/** Rows with their share of `total`; beyond `keep` rows the rest become one "Other" row. */
export function countRows(list: { label: string; n: number }[], total: number, keep: number, other = "Other"): CountRow[] {
  const sorted = [...list].filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const shown = sorted.slice(0, keep).map((x) => ({ label: x.label, n: x.n, pct: pctOf(x.n, total) }));
  const rest = sorted.slice(keep).reduce((s, x) => s + x.n, 0);
  if (rest > 0) shown.push({ label: other, n: rest, pct: pctOf(rest, total) });
  return shown;
}

/** The long "Opened your link directly" is too wide for a card or a table cell: it is shown as "Direct". */
export const shortSource = (label: string) => (label === DIRECT ? "Direct" : label);

export const placeName = (city: string | null, country: string | null) => {
  const c = country && country !== "Unknown" ? countryName(country) : "";
  const t = city && city !== "Unknown" ? city : "";
  return [t, c].filter(Boolean).join(", ") || "Unknown place";
};

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** The day with the most (Monday is index 0). null when nothing happened at all. */
export function bestWeekday(counts: number[]) {
  const max = Math.max(0, ...counts);
  if (max === 0) return null;
  const i = counts.indexOf(max);
  return { label: WEEKDAYS[i] ?? "—", n: max, index: i };
}
export const hourWord = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;
export function bestHour(counts: number[]) {
  const max = Math.max(0, ...counts);
  if (max === 0) return null;
  const i = counts.indexOf(max);
  return { label: hourWord(i), n: max, index: i };
}

/** "Most came from Instagram, in Ghana, on phones." Only says what the numbers back up. */
export function summaryLine(o: { sources: CountRow[]; countries: CountRow[]; devices: CountRow[]; verb?: string }) {
  const bits: string[] = [];
  const src = o.sources[0];
  if (src && src.label !== "Other") bits.push(src.label === DIRECT ? "opened it directly" : src.label === "QR code" ? "scanned the QR code" : `from ${src.label}`);
  const ctry = o.countries[0];
  if (ctry && ctry.label !== "Unknown" && ctry.label !== "Other" && ctry.label !== "Elsewhere") bits.push(`in ${ctry.label}`);
  const dev = o.devices[0];
  if (dev && dev.label !== "Unknown") bits.push(`on ${dev.label === "Phone" ? "phones" : dev.label === "Computer" ? "computers" : dev.label === "Tablet" ? "tablets" : dev.label}`);
  if (!bits.length) return null;
  const lead = bits[0].startsWith("from ") ? `${o.verb ?? "Most came"} ${bits[0]}` : `${o.verb ?? "Most came"} ${bits[0]}`;
  return `${lead}${bits.length > 1 ? ", " + bits.slice(1).join(", ") : ""}.`;
}

const dayLabel = (iso: string, range: number, last: boolean) => {
  if (last) return range <= 7 ? "Today" : "Today";
  const d = new Date(iso + "T12:00:00Z");
  return range <= 7 ? d.toLocaleDateString("en", { weekday: "short", timeZone: "UTC" }) : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};

const countryRows = (raw: { country: string | null; n: number }[], total: number): CountRow[] =>
  countRows(raw.map((c) => ({ label: c.country && c.country !== "Unknown" ? countryName(c.country) : "Unknown", n: Number(c.n), code: c.country ?? undefined })), total, 4, "Elsewhere")
    .map((r) => ({ ...r, code: raw.find((c) => c.country && countryName(c.country) === r.label)?.country ?? undefined }));

const deviceRows = (raw: { label: string | null; n: number }[], total: number, keep = 3) => countRows(raw.map((d) => ({ label: deviceWord(d.label), n: Number(d.n) })), total, keep);
const toolRows = (raw: { label: string | null; n: number }[], total: number) => countRows(raw.map((d) => ({ label: d.label || "Unknown", n: Number(d.n) })), total, 4);

function commonExtra(raw: RawCommon, total: number, o: { canExport: boolean; exportHref: string }) {
  return {
    hours: raw.hours ?? [], weekdays: raw.weekdays ?? [],
    enough: total >= MIN_FOR_PATTERNS,
    bestDay: total >= MIN_FOR_PATTERNS ? bestWeekday(raw.weekdays ?? []) : null, bestHour: total >= MIN_FOR_PATTERNS ? bestHour(raw.hours ?? []) : null,
    cities: countRows(raw.cities.map((c) => ({ label: placeName(c.city, c.country), n: Number(c.n) })), total, 4),
    browsers: toolRows(raw.browsers, total), systems: toolRows(raw.systems, total),
    canExport: o.canExport, exportHref: o.exportHref, tz: raw.tz,
  };
}

// ───────────────────────── one short link
export function mapLinkStats(raw: RawLinkStats, ctx: { places: Places; ago: (iso: string) => string; canExport: boolean; exportHref: string }): Omit<LinkData, "id" | "title" | "tile" | "short" | "slug" | "line" | "status" | "maxDays" | "range"> {
  const total = Number(raw.clicks);
  const howRaw = countRows(groupSources(raw.sources, ctx.places, "place"), total, 4);
  const how = howRaw.map((r) => ({ ...r, label: shortSource(r.label) }));
  const devices = deviceRows(raw.devices, total);
  const where = countRows(raw.cities.map((c) => ({ label: placeName(c.city, c.country), n: Number(c.n) })), total, 4);
  const countries = countryRows(raw.countries, total);
  const days: DayCount[] = raw.days.map((x, i) => ({ label: dayLabel(x.d, raw.range, i === raw.days.length - 1), visits: 0, taps: Number(x.n) }));
  const extra: StatsExtra = {
    ...commonExtra(raw, total, ctx),
    lifetime: { total: Number(raw.lifetime), qr: Number(raw.qr), link: Math.max(0, total - Number(raw.qr)), views: undefined, taps: undefined, rate: null },
    qr: Number(raw.qr), via: [{ label: "Link", n: total - Number(raw.qr), pct: pctOf(total - Number(raw.qr), total) }, { label: "QR code", n: Number(raw.qr), pct: pctOf(Number(raw.qr), total) }],
    people: Number(raw.people),
    line: total >= MIN_FOR_SUMMARY ? summaryLine({ sources: howRaw, countries, devices, verb: "Most clicks came" }) : null,
  };
  return {
    clicks: total,
    change: pctChange(total, raw.previous),
    today: Number(raw.today),
    todayChange: pctChange(Number(raw.today), raw.yesterday),
    topSource: how[0] ? { label: shortSource(how[0].label), pct: how[0].pct } : null,
    topDevice: devices[0] ? { label: devices[0].label, pct: devices[0].pct } : null,
    days,
    where, how, devices,
    recent: raw.recent.map((r, i) => ({ id: `${r.ts}-${i}`, when: `${ctx.ago(r.ts)} ago`, where: placeName(r.city, r.country), how: shortSource(sourceLabel(r, ctx.places, "place")), device: deviceWord(r.device) })),
    extra,
  };
}

// ───────────────────────── the bio page
export function mapPageStats(raw: RawPageStats, ctx: {
  places: Places; cards: Map<string, { title: string; tile: string | null }>; maxDays: number; canExport: boolean; exportHref: string;
}): InsightsData {
  const views = Number(raw.views), taps = Number(raw.taps);
  // tap rate = people who tapped out of people who visited (each person once a day). Before migration 0013 it falls back to taps per view.
  const exact = typeof raw.tappers === "number";
  const people = Number(raw.people), prevPeople = Number(raw.previous_people ?? 0);
  const rate = exact ? (people ? Math.min(100, Math.round((Number(raw.tappers) / people) * 100)) : null)
    : (views ? Math.min(100, Math.round((taps / views) * 100)) : null);
  const prevRate = exact ? (prevPeople ? Math.min(100, Math.round((Number(raw.previous_tappers ?? 0) / prevPeople) * 100)) : null)
    : (Number(raw.previous_views) ? Math.min(100, Math.round((Number(raw.previous_taps) / Number(raw.previous_views)) * 100)) : null);
  const sources = countRows(groupSources(raw.sources, ctx.places, "platform"), views, 4).map((r) => ({ label: r.label, pct: r.pct, n: r.n, tile: r.label === DIRECT || r.label === "QR code" || r.label === "Other" ? null : tileFor(r.label) } as BarRow));
  const tapSources = countRows(groupSources(raw.tap_sources, ctx.places, "platform"), taps, 4).map((r) => ({ ...r, label: shortSource(r.label) }));
  const countries = countryRows(raw.countries, views);
  const devices = deviceRows(raw.devices, views);
  const top = raw.top_cards.map((c) => ({ id: c.link_id, title: ctx.cards.get(c.link_id)?.title ?? "A card", tile: ctx.cards.get(c.link_id)?.tile ?? null, taps: Number(c.n) })).slice(0, 4);
  const words = raw.range === 7 ? { now: "This week", before: "last week" } : { now: `In the last ${raw.range} days`, before: `the ${raw.range} days before` };
  const change = { views: pctChange(views, raw.previous_views), taps: pctChange(taps, raw.previous_taps), rate: rate !== null && prevRate !== null ? rate - prevRate : null };
  const has = views + taps > 0;
  const sourceRows = countRows(groupSources(raw.sources, ctx.places, "platform"), views, 4);
  const line = views >= MIN_FOR_SUMMARY ? summaryLine({ sources: sourceRows, countries, devices }) : null;
  const parts: string[] = [];
  if (change.views !== null) parts.push(change.views > 0 ? `Up ${change.views}% on ${words.before}.` : change.views < 0 ? `Down ${-change.views}% on ${words.before}.` : `The same as ${words.before}.`);
  if (line) parts.push(line);
  const extra: StatsExtra = {
    ...commonExtra(raw, views, ctx),
    lifetime: { total: Number(raw.lifetime_views), views: Number(raw.lifetime_views), taps: Number(raw.lifetime_taps), qr: 0, rate: Number(raw.lifetime_views) ? Math.min(100, Math.round((Number(raw.lifetime_taps) / Number(raw.lifetime_views)) * 100)) : null },
    qr: Number(raw.qr_views), via: [], people: Number(raw.people), line,
    tapSources,
  };
  return {
    range: raw.range, maxDays: ctx.maxDays,
    headline: has ? `${words.now} ${fmtNumber(views)} ${views === 1 ? "person" : "people"} opened your page and ${fmtNumber(taps)} tapped a card.` : null,
    summary: has ? parts.join(" ") || null : null,
    views, taps, people: Number(raw.people), rate, change,
    days: raw.days.map((x, i) => ({ label: dayLabel(x.d, raw.range, i === raw.days.length - 1), visits: Number(x.views), taps: Number(x.taps), people: Number(x.people) })),
    top, sources, countries: countries.map((c) => ({ label: c.label, pct: c.pct, n: c.n, code: c.code })), devices: devices.map((d) => ({ label: d.label, pct: d.pct, n: d.n })),
    extra,
  };
}

export { flagOf };

/** The time zone the browser told us about (a cookie set by the dashboard). Anything odd means UTC; the database checks it again. */
export function tzFromCookie(v: string | undefined | null) {
  return v && /^[A-Za-z][A-Za-z0-9_+\-]*(\/[A-Za-z0-9_+\-]+){0,2}$/.test(v) && v.length <= 40 ? v : "UTC";
}
