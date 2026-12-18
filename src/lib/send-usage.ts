import type { SupabaseClient } from "@supabase/supabase-js";
import { limitWindow, windowLabel } from "@/lib/plan-window";

/** What the screens and the "can I send / publish?" checks read: slots used in this window, and when the window began and ends. One number, from the database. */
export interface SendUsage { used: number; start: Date; end: Date; resets: string }

/**
 * Invoices SENT (kind "invoice") or forms PUBLISHED (kind "form") in the current window, counted by the database trigger
 * (migration 0066). The same function the trigger uses decides the window, so the screen never says "7 of 10" while the database says full.
 * If the database does not have 0066 yet, the count is 0 and the window is worked out here from the subscription.
 */
export async function sendUsage(supabase: SupabaseClient, userId: string, kind: "invoice" | "form", now = new Date()): Promise<SendUsage> {
  const { data, error } = await supabase.rpc("my_send_usage", { kind });
  const r = data as { used?: number; win_start?: string; win_end?: string } | null;
  if (!error && r?.win_start && r.win_end) return { used: Number(r.used ?? 0), start: new Date(r.win_start), end: new Date(r.win_end), resets: windowLabel(new Date(r.win_end)) };
  const { data: sub } = await supabase.from("subscriptions").select("period_end, anchor_day").eq("user_id", userId).maybeSingle();
  const w = limitWindow(sub as { period_end: string; anchor_day: number | null } | null, now);
  return { used: 0, start: w.start, end: w.end, resets: windowLabel(w.end) };
}
