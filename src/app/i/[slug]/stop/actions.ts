"use server";

import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { stopTokenOk } from "@/lib/stop-token";

/** The client pressed "Stop reminders": turns the automatic reminders off for that one invoice. Nothing else changes. */
export async function stopReminders(slug: string, token: string): Promise<{ ok: boolean }> {
  if (!hasAdmin() || !/^[a-z0-9-]{3,60}$/.test(slug) || !stopTokenOk(slug, token)) return { ok: false };
  const { error } = await createAdmin().from("invoices").update({ auto_remind: false }).eq("slug", slug);
  return { ok: !error };
}
