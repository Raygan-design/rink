import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClientLite } from "@/components/invoices/InvoiceEditor";
import type { PaperOwner } from "@/components/invoices/InvoicePaper";
import type { SwitchItem } from "@/components/invoices/InvoiceSwitcher";
import { BRAND } from "@/lib/brand";
import { invoiceHref } from "@/lib/invoice-summary";
import {
  cleanBilling, INVOICE_SELECT, missingTables, money, shapeInvoice, shownStatus, todayISO, totals,
  type ClientRow, type InvoiceRow,
} from "@/lib/invoices";
import type { PageRow } from "@/lib/types";

export const NOT_SWITCHED_ON =
  "Invoicing isn’t switched on yet. Run supabase/migrations/0006_invoicing.sql in the Supabase SQL editor, then refresh this page.";

/** Every invoice (newest first) and every client of the signed-in owner. */
export async function loadInvoicing(supabase: SupabaseClient): Promise<{ invoices: InvoiceRow[]; clients: ClientRow[]; notice: string | null; error?: string }> {
  const [inv, cl] = await Promise.all([
    supabase.from("invoices").select(INVOICE_SELECT).order("created_at", { ascending: false }),
    supabase.from("invoice_clients").select("*").order("name"),
  ]);
  const err = inv.error?.message || cl.error?.message;
  if (err) return { invoices: [], clients: [], notice: missingTables(err) ? NOT_SWITCHED_ON : null, error: missingTables(err) ? undefined : err };
  return { invoices: (inv.data ?? []).map((r) => shapeInvoice(r as Record<string, unknown>)), clients: (cl.data ?? []) as ClientRow[], notice: null };
}

export const invoiceUrl = (slug: string) => `${BRAND.siteUrl}/i/${slug}`;

export function ownerOf(page: Pick<PageRow, "display_name" | "username" | "avatar_url" | "billing">): PaperOwner {
  return { name: page.display_name || page.username, tagline: cleanBilling(page.billing).tagline, avatar: page.avatar_url };
}

export function switchItemsFor(invoices: InvoiceRow[], base = "/dashboard/invoices", today = todayISO()): SwitchItem[] {
  return invoices.map((i) => ({
    id: i.id, number: i.number, client: i.client?.name ?? "", amount: money(i.currency, totals(i).total),
    status: shownStatus(i, today), href: invoiceHref(i, base),
  }));
}

export function clientsLite(clients: ClientRow[], invoices: InvoiceRow[]): ClientLite[] {
  return clients.map((c) => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, invoices: invoices.filter((i) => i.client_id === c.id).length }));
}
