import type { LinkItem } from "@/components/links/LinksList";
import { shortUrl } from "@/lib/brand";
import type { LinkRow } from "@/lib/types";
import { hostOf } from "@/lib/utils";

/** "youtube.com/watch?v=…" for the list: the website and the start of the path. */
export function destLabel(url: string) {
  try {
    const u = new URL(url);
    const rest = `${u.pathname}${u.search}`.replace(/\/$/, "");
    return `${hostOf(url)}${rest ? rest.slice(0, 14) + (rest.length > 14 ? "…" : "") : ""}`;
  } catch { return url; }
}

/**
 * Seven numbers, oldest first: clicks per day for the last week, days counted in the given time zone
 * (the same one Insights uses). Fallback only, for when the database overview (migration 0030) is not installed.
 */
export function lastWeek(ts: string[], tz = "UTC", now = Date.now()) {
  const out = [0, 0, 0, 0, 0, 0, 0];
  const day = (t: number) => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(t)); } catch { return new Date(t).toISOString().slice(0, 10); } };
  const idx = new Map<string, number>();
  for (let i = 0; i < 7; i++) idx.set(day(now - i * 86_400_000), 6 - i);
  for (const t of ts) { const k = idx.get(day(new Date(t).getTime())); if (k !== undefined) out[k]++; }
  return out;
}

/** `week` is either seven daily counts from the database or raw click times (older way); `total` is the running total when known. */
export function linkItem(l: LinkRow & { clicks?: { count: number }[] }, onPage: boolean, week: string[] | number[], opts: { total?: number; tz?: string } = {}): LinkItem {
  const expired = !!(l.expires_at && new Date(l.expires_at).getTime() < Date.now());
  return {
    id: l.id, title: l.title || hostOf(l.destination), dest: destLabel(l.destination), short: shortUrl(l.slug), slug: l.slug,
    clicks: opts.total ?? l.clicks?.[0]?.count ?? 0, spark: typeof week[0] === "number" ? (week as number[]) : lastWeek(week as string[], opts.tz), status: expired ? "Expired" : l.active ? "Active" : "Paused",
    locked: !!l.password_hash, onPage, destination: l.destination,
  };
}
