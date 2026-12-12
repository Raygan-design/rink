"use server";

import { CURRENCY_LIST, type Currency } from "@/lib/currency";
import { INVOICE_SELECT, money, paidSoFar, round2, shapeInvoice, totals } from "@/lib/invoices";
import { readAllRows } from "@/lib/page-all";
import { requirePage } from "@/lib/session";

export interface DeleteWarning {
  /** sent invoices that are not fully paid (drafts and cancelled ones are not counted) */
  count: number;
  /** what is still owed, one entry per currency, biggest first */
  owed: { currency: Currency; amount: number; text: string }[];
  /** the whole list in one line, "GH₵1,200 + ₦40,000" */
  owedText: string;
  /** where "Download your data first" goes */
  exportHref: string;
}

/**
 * For the "Delete account" window: how many invoices are still unpaid and how much is owed, so nobody deletes an account
 * (which switches off every invoice link) without knowing clients may still owe them. Only the signed-in owner's own invoices
 * can come back (the database's row rules). Mount it with `<DeleteAccountWarning />` (src/components/invoices/DeleteAccountWarning.tsx).
 */
export async function getDeleteWarning(): Promise<DeleteWarning> {
  const { supabase } = await requirePage();
  const empty: DeleteWarning = { count: 0, owed: [], owedText: "", exportHref: "/dashboard/settings/export" };
  const { data, error } = await readAllRows<Record<string, unknown>>(
    (from, to) => supabase.from("invoices").select(INVOICE_SELECT).eq("status", "sent").order("created_at", { ascending: false }).order("id").range(from, to),
    20_000,
  );
  // invoicing not switched on, or a hiccup: say nothing rather than something wrong
  if (error) return empty;
  const by = new Map<Currency, number>();
  let count = 0;
  for (const raw of data) {
    const inv = shapeInvoice(raw);
    const left = round2(totals(inv).total - paidSoFar(inv));
    if (left <= 0) continue;
    count++;
    by.set(inv.currency, round2((by.get(inv.currency) ?? 0) + left));
  }
  const owed = CURRENCY_LIST.filter((c) => (by.get(c) ?? 0) > 0)
    .map((c) => ({ currency: c, amount: by.get(c) ?? 0, text: money(c, by.get(c) ?? 0) }))
    .sort((a, b) => b.amount - a.amount);
  return { ...empty, count, owed, owedText: owed.map((o) => o.text).join(" + ") };
}
