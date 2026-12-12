import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/**
 * Stops link guessing (invoice links). Only MISSES count: a person opening real links is never slowed down, but an
 * address that keeps asking for links that do not exist is refused for a while, even for real ones.
 * The count lives in the database (migration 0050), so every server shares it. If the database function is not
 * there yet (or cannot answer), each server falls back to counting in its own memory.
 */
const misses = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_MISSES = 40; // a page asks twice per visit (title, then page), so this is about 20 wrong guesses

async function who() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  // an IPv6 user can change addresses freely inside their /64, so that block counts as one
  return ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
}
const hashed = (ip: string) => createHash("sha256").update(`miss|${ip}`).digest("hex").slice(0, 32);

export async function guessingBlocked(): Promise<boolean> {
  const ip = await who();
  if (hasAdmin()) {
    try {
      const { data, error } = await createAdmin().rpc("guess_blocked", { p_who: hashed(ip), p_max: MAX_MISSES });
      if (!error && typeof data === "boolean") return data;
    } catch { /* fall back to memory */ }
  }
  const now = Date.now();
  return (misses.get(ip) ?? []).filter((t) => now - t < WINDOW_MS).length >= MAX_MISSES;
}

export async function noteMiss(): Promise<void> {
  const ip = await who();
  const now = Date.now();
  // always keep the memory count too: it still works when the database function is not installed
  const list = (misses.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  misses.set(ip, list);
  if (misses.size > 5000) for (const [k, v] of misses) if (!v.some((t) => now - t < WINDOW_MS)) misses.delete(k);
  if (hasAdmin()) {
    try { await createAdmin().rpc("guess_missed", { p_who: hashed(ip) }); } catch { /* memory count above still applies */ }
  }
}
