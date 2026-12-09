import { headers } from "next/headers";

/**
 * Stops link guessing (invoice links). Only MISSES count: a person opening real links is never slowed down, but an
 * address that keeps asking for links that do not exist is refused for a while, even for real ones. Kept in the
 * server's memory (each server counts on its own), so it slows a script down a lot without being an exact global cap.
 */
const misses = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_MISSES = 40; // a page asks twice per visit (title, then page), so this is about 20 wrong guesses

async function who() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
}

export async function guessingBlocked(): Promise<boolean> {
  const now = Date.now();
  const list = (misses.get(await who()) ?? []).filter((t) => now - t < WINDOW_MS);
  return list.length >= MAX_MISSES;
}

export async function noteMiss(): Promise<void> {
  const ip = await who();
  const now = Date.now();
  const list = (misses.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  misses.set(ip, list);
  if (misses.size > 5000) for (const [k, v] of misses) if (!v.some((t) => now - t < WINDOW_MS)) misses.delete(k);
}
