import type { SupabaseClient } from "@supabase/supabase-js";
import { monthKey, monthStartInstant, mayChangeZone, validTimeZone } from "@/lib/invoice-tz";

/**
 * The owner's saved time zone (accounts.time_zone, migration 0062). "UTC" when it was never saved or the database does not have the column yet.
 */
export async function ownerTz(supabase: SupabaseClient, userId: string): Promise<string> {
  const { data, error } = await supabase.from("accounts").select("time_zone").eq("user_id", userId).maybeSingle();
  if (error) return "UTC";
  return validTimeZone((data as { time_zone?: string } | null)?.time_zone);
}

/**
 * How many invoices count against this month: the bigger of the invoices made this month and the counter that deleting
 * does not lower (migration 0057). The month is the owner's month. One sum, used by the screen and by the "can I make one?" check.
 */
export async function invoicesThisMonth(supabase: SupabaseClient, userId: string, tz: string, now = Date.now()): Promise<number> {
  const start = monthStartInstant(tz, now).toISOString();
  const { count } = await supabase.from("invoices").select("id", { count: "exact", head: true }).eq("owner", userId).gte("created_at", start);
  let used = count ?? 0;
  const { hasAdmin, createAdmin } = await import("@/lib/supabase/admin");
  if (hasAdmin()) {
    const { data } = await createAdmin().from("invoice_usage").select("n").eq("owner", userId).eq("month", monthKey(tz, now)).maybeSingle();
    used = Math.max(used, (data as { n?: number } | null)?.n ?? 0);
  }
  return used;
}

/**
 * Remembers the zone the viewer is in as the owner's own (from the rink_tz cookie the dashboard sets, or the request).
 * Changes at most once a week. Needs the service key: nobody can write to their own account from the browser.
 * Returns the zone now in force.
 */
export async function syncOwnerTimeZone(supabase: SupabaseClient, userId: string, viewerTz: string): Promise<string> {
  const { hasAdmin, createAdmin } = await import("@/lib/supabase/admin");
  const { data, error } = await supabase.from("accounts").select("time_zone, time_zone_at").eq("user_id", userId).maybeSingle();
  if (error) return "UTC"; // the column is not there yet (migration 0062 not run)
  const saved = validTimeZone((data as { time_zone?: string } | null)?.time_zone);
  const want = validTimeZone(viewerTz);
  const at = (data as { time_zone_at?: string | null } | null)?.time_zone_at ?? null;
  if (want === saved || !hasAdmin()) return saved;
  // never set (still the default) or set more than a week ago
  if (at && !mayChangeZone(at)) return saved;
  const { error: e } = await createAdmin().from("accounts").update({ time_zone: want, time_zone_at: new Date().toISOString() }).eq("user_id", userId);
  return e ? saved : want;
}
