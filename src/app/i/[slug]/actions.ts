"use server";

import { cleanClaim } from "@/lib/invoices";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

/**
 * The client tapped "I have paid this". It only lets the owner know to check; it never marks the invoice
 * as paid. They may add how much they sent and a reference (both optional), which help the owner find the
 * money. Only the first tap is kept, so a second visitor can't change what the first one said.
 */
export async function clientSaysPaid(slug: string, details?: { amount?: string; ref?: string }): Promise<{ ok: boolean }> {
  if (!hasAdmin() || !/^[a-z0-9-]{3,60}$/.test(slug)) return { ok: false };
  const admin = createAdmin();
  const claim = cleanClaim(details?.amount, details?.ref);
  const base = { client_says_paid_at: new Date().toISOString() };
  const run = (patch: Record<string, unknown>) =>
    admin.from("invoices").update(patch).eq("slug", slug).eq("status", "sent").is("client_says_paid_at", null).select("id");
  let { error } = await run({ ...base, client_paid_amount: claim.amount, client_paid_ref: claim.ref });
  // an older database has no amount or reference columns yet (migration 0028): still tell the owner
  if (error && /client_paid/.test(error.message)) ({ error } = await run(base));
  return { ok: !error };
}
