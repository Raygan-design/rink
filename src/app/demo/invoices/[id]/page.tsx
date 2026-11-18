import { notFound, redirect } from "next/navigation";
import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";
import { DEMO_BILLING, DEMO_CLIENTS, DEMO_OWNER, demoInvoices } from "@/lib/demo-invoices";
import { switchItemsFor } from "@/lib/invoice-data";
import { clientStats } from "@/lib/invoice-summary";
import { payFor } from "@/lib/invoices";

/** Local only: one sample invoice after it was sent. */
export default async function DemoInvoice({ params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { id } = await params;
  const invoices = demoInvoices();
  const inv = invoices.find((i) => i.id === id);
  if (!inv) notFound();
  if (inv.status === "draft") redirect(`/demo/invoices/${id}/edit`);
  const client = DEMO_CLIENTS.find((c) => c.id === inv.client_id)!;
  return (
    <div className="min-h-dvh px-5 pb-28 pt-8 md:px-10 md:pb-12 md:pt-11">
      <InvoiceDetail demo base="/demo/invoices" inv={inv} owner={DEMO_OWNER} pay={payFor(inv, DEMO_BILLING.pay)} look={DEMO_BILLING.look}
        switchItems={switchItemsFor(invoices, "/demo/invoices")} publicUrl={`/demo/i?id=${inv.id}`}
        clientStat={clientStats([client], invoices, DEMO_BILLING.currency)[0]} />
    </div>
  );
}
