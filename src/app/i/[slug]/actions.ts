"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { decideClaim } from "@/lib/invoice-claim";
import { cleanClaim } from "@/lib/invoices";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

const COOKIE = "rk_cv";

/**
 * The client tapped "I have paid this". It only lets the owner know to check; it never marks the invoice
 * as paid. They may add how much they sent and a reference (both optional), which help the owner find the
 * money. At most 5 taps an hour per invoice; the first claim is kept, and only the same visitor (same browser)
 * can replace it with a newer one (src/lib/invoice-claim.ts).
 */
export async function clientSaysPaid(slug: string, details?: { amount?: string; ref?: string }): Promise<{ ok: boolean }> {
  if (!hasAdmin() || !/^[a-z0-9-]{3,60}$/.test(slug)) return { ok: false };
  const admin = createAdmin();
  const claim = cleanClaim(details?.amount, details?.ref);
  const now = new Date();
  const jar = await cookies();
  let visitor = jar.get(COOKIE)?.value ?? "";
  if (!/^[a-f0-9]{32}$/.test(visitor)) {
    visitor = randomBytes(16).toString("hex");
    jar.set(COOKIE, visitor, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/i", maxAge: 60 * 60 * 24 * 90 });
  }

  const { data: inv, error: readErr } = await admin.from("invoices")
    .select("id,client_says_paid_at,client_claim_count,client_claim_window,client_claim_visitor").eq("slug", slug).eq("status", "sent").maybeSingle();
  if (readErr && /client_claim/.test(readErr.message)) return firstTapOnly(slug, claim, now); // before migration 0045
  if (readErr || !inv) return { ok: false };

  const d = decideClaim({ at: inv.client_says_paid_at, count: Number(inv.client_claim_count ?? 0), window: inv.client_claim_window, visitor: inv.client_claim_visitor }, visitor, now);
  if (!d.ok) return { ok: false };
  const patch: Record<string, unknown> = { client_claim_count: d.count, client_claim_window: d.window };
  if (d.write !== "keep") Object.assign(patch, { client_says_paid_at: now.toISOString(), client_paid_amount: claim.amount, client_paid_ref: claim.ref, client_claim_visitor: visitor });
  // compare-and-set on the count, so two taps at the same moment can't both slip past the limit
  const { error } = await admin.from("invoices").update(patch).eq("id", inv.id).eq("status", "sent").eq("client_claim_count", Number(inv.client_claim_count ?? 0));
  return { ok: !error };
}

async function firstTapOnly(slug: string, claim: { amount: unknown; ref: unknown }, now: Date): Promise<{ ok: boolean }> {
  const admin = createAdmin();
  const base = { client_says_paid_at: now.toISOString() };
  const run = (patch: Record<string, unknown>) =>
    admin.from("invoices").update(patch).eq("slug", slug).eq("status", "sent").is("client_says_paid_at", null).select("id");
  let { error } = await run({ ...base, client_paid_amount: claim.amount, client_paid_ref: claim.ref });
  // an older database has no amount or reference columns yet (migration 0028): still tell the owner
  if (error && /client_paid/.test(error.message)) ({ error } = await run(base));
  return { ok: !error };
}
