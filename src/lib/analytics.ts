import type { EventRow } from "@/lib/types";

// mirrors isOwnSource in lib/track (kept here so this file stays free of server-only imports)
const OWN = /(^|\.)rinkbio\.com$|\.vercel\.app$|^localhost$/;
const source = (r: EventRow) => (r.referrer && !OWN.test(r.referrer.toLowerCase()) ? r.referrer : null);

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

export function parseRange(v: string | undefined): Range {
  const n = Number(v);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : 7;
}

export const sinceIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

function top(rows: EventRow[], pick: (r: EventRow) => string | null, limit = 6): [string, number][] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = pick(r) ?? "Direct or unknown";
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

export interface Rollup {
  total: number;
  unique: number;
  byDay: { date: string; label: string; count: number }[];
  sources: [string, number][];
  countries: [string, number][];
  devices: [string, number][];
}

export function rollup(rows: EventRow[], days: number): Rollup {
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    buckets.set(new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10), 0);
  }
  for (const r of rows) {
    const d = r.ts.slice(0, 10);
    if (buckets.has(d)) buckets.set(d, (buckets.get(d) ?? 0) + 1);
  }
  const byDay = [...buckets.entries()].map(([date, count]) => ({
    date, count,
    label: new Date(date + "T12:00:00Z").toLocaleDateString("en", { month: "short", day: "numeric" }),
  }));
  return {
    total: rows.length,
    unique: new Set(rows.map((r) => r.visitor_hash).filter(Boolean)).size,
    byDay,
    sources: top(rows, source),
    countries: top(rows, (r) => r.country),
    devices: top(rows, (r) => (r.device ? r.device[0].toUpperCase() + r.device.slice(1) : null)),
  };
}

export function pct(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}
