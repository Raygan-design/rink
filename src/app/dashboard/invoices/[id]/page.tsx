import { notFound, redirect } from "next/navigation";
import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";
import { invoiceUrl, loadInvoicing, ownerOf, switchItemsFor } from "@/lib/invoice-data";
import { clientStats, mainCurrency, summarize } from "@/lib/invoice-summary";
import { cleanBilling, lookOf, payFor } from "@/lib/invoices";
import { viewerTimeZone } from "@/lib/stats-load";
import { todayIn } from "@/lib/range";
import { requirePage } from "@/lib/session";
import { plansEnforced } from "@/lib/plan-switch-server";

export const metadata = { title: "Invoice" };

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ record?: string; error?: string }> }) {
  const [{ id }, { record, error }] = await Promise.all([params, searchParams]);
  const { supabase, page } = await requirePage();
  const data = await loadInvoicing(supabase);
  if (data.notice) redirect("/dashboard/invoices");
  const inv = data.invoices.find((i) => i.id === id);
  if (!inv) notFound();
  if (inv.status === "draft") redirect(`/dashboard/invoices/${id}/edit`);
  const billing = cleanBilling(page.billing);
  const tz = await viewerTimeZone();
  const today = todayIn(tz);
  const client = data.clients.find((c) => c.id === inv.client_id);
  const sum = summarize(data.invoices, mainCurrency(data.invoices, page.billing), today);
  return (
    <InvoiceDetail canUnsend={!(await plansEnforced())} today={today} tz={tz} record={record === "1"} error={error} sums={{ currency: sum.currency, allTime: sum.allTime, paidThisMonth: sum.paidThisMonth }}
      inv={inv} owner={{ ...ownerOf(page), tagline: lookOf(inv, billing).tagline ?? billing.tagline }} pay={payFor(inv, billing.pay)} look={lookOf(inv, billing)}
      switchItems={switchItemsFor(data.invoices, undefined, today)} publicUrl={invoiceUrl(inv.slug)}
      clientStat={client ? clientStats([client], data.invoices, mainCurrency(data.invoices, page.billing), today)[0] : null}
    />
  );
}
