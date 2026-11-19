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

/** Seven numbers, oldest first: clicks per day for the last week. */
export function lastWeek(ts: string[]) {
  const out = [0, 0, 0, 0, 0, 0, 0];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (const t of ts) {
    const d = new Date(t); d.setHours(0, 0, 0, 0);
    const ago = Math.round((today.getTime() - d.getTime()) / 86_400_000);
    if (ago >= 0 && ago < 7) out[6 - ago]++;
  }
  return out;
}

export function linkItem(l: LinkRow & { clicks?: { count: number }[] }, onPage: boolean, week: string[]): LinkItem {
  const expired = !!(l.expires_at && new Date(l.expires_at).getTime() < Date.now());
  return {
    id: l.id, title: l.title || hostOf(l.destination), dest: destLabel(l.destination), short: shortUrl(l.slug), slug: l.slug,
    clicks: l.clicks?.[0]?.count ?? 0, spark: lastWeek(week), status: expired ? "Expired" : l.active ? "Active" : "Paused",
    locked: !!l.password_hash, onPage, destination: l.destination,
  };
}
