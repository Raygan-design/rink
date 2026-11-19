import { notFound, redirect } from "next/navigation";
import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";
import { invoiceUrl, loadInvoicing, ownerOf, switchItemsFor } from "@/lib/invoice-data";
import { clientStats, mainCurrency } from "@/lib/invoice-summary";
import { cleanBilling, payFor } from "@/lib/invoices";
import { requirePage } from "@/lib/session";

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
  const client = data.clients.find((c) => c.id === inv.client_id);
  return (
    <InvoiceDetail record={record === "1"} error={error}
      inv={inv} owner={ownerOf(page)} pay={payFor(inv, billing.pay)} look={billing.look}
      switchItems={switchItemsFor(data.invoices)} publicUrl={invoiceUrl(inv.slug)}
      clientStat={client ? clientStats([client], data.invoices, mainCurrency(data.invoices, page.billing))[0] : null}
    />
  );
}
