"use server";

import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/**
 * The client tapped "I have paid this". It only lets the owner know to check;
 * it never marks the invoice as paid. Only the first tap is kept.
 */
export async function clientSaysPaid(slug: string): Promise<{ ok: boolean }> {
  if (!hasAdmin() || !/^[a-z0-9-]{3,60}$/.test(slug)) return { ok: false };
  const admin = createAdmin();
  const { error } = await admin.from("invoices")
    .update({ client_says_paid_at: new Date().toISOString() })
    .eq("slug", slug).eq("status", "sent").is("client_says_paid_at", null);
  return { ok: !error };
}
