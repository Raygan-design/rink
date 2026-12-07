import { headers } from "next/headers";

/**
 * A small per-address limit for sign-up, log-in, reset and name-check actions, so nobody can run thousands of
 * guesses a minute. It is kept in the server's memory: each server instance counts on its own, so it slows a
 * script down a lot but is not an exact global cap. Supabase's own limits still apply on top of it.
 */
const hits = new Map<string, number[]>();

export async function tooMany(action: string, max: number, windowMs = 60_000, who?: string): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const key = `${action}|${who ? who.toLowerCase() : ip}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  // only tries that are let through count, so waiting out the minute always works
  const blocked = list.length >= max;
  if (!blocked) list.push(now);
  hits.set(key, list);
  // keep the map small
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return blocked;
}

export const SLOW_DOWN = "Too many tries. Please wait a minute and try again.";
