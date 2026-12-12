import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/**
 * A small per-address limit for sign-up, log-in, reset and name-check actions, so nobody can run thousands of
 * guesses a minute. The count is kept in the database (the code_attempts table, migration 0049), so every server
 * shares it. If the database part is not there yet or fails, each server counts on its own in memory instead:
 * that still slows a script down a lot, it is just not an exact global cap. Supabase's own limits still apply on top.
 */
const hits = new Map<string, number[]>();

function inMemory(key: string, max: number, windowMs: number): boolean {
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

export async function tooMany(action: string, max: number, windowMs = 60_000, who?: string): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const key = `${action}|${who ? who.toLowerCase() : ip}`;
  if (hasAdmin()) {
    try {
      // hashed, so no email or address is written down
      const hashed = createHash("sha256").update(key).digest("hex");
      const { data, error } = await createAdmin().rpc("rate_hit", { p_key: hashed, p_max: max, p_window_seconds: Math.max(1, Math.round(windowMs / 1000)) });
      if (!error && typeof data === "boolean") return data;
    } catch { /* fall back to memory */ }
  }
  return inMemory(key, max, windowMs);
}

export const SLOW_DOWN = "Too many tries. Please wait a minute and try again.";
