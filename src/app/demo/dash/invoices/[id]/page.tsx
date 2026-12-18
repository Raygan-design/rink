import { notFound, redirect } from "next/navigation";
import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";
import { demoPlan } from "@/lib/demo-gate";
import { DEMO_BILLING, DEMO_CLIENTS, DEMO_OWNER, demoInvoices } from "@/lib/demo-invoices";
import { switchItemsFor } from "@/lib/invoice-data";
import { clientStats, summarize } from "@/lib/invoice-summary";
import { payFor } from "@/lib/invoices";

/** Local only: one sample invoice after it was sent. */
export default async function DemoInvoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ record?: string; plan?: string }> }) {
  const [{ id }, { record, plan }] = await Promise.all([params, searchParams]);
  const invoices = demoInvoices();
  const inv = invoices.find((i) => i.id === id);
  if (!inv) notFound();
  if (inv.status === "draft") redirect(`/demo/dash/invoices/${id}/edit`);
  const client = DEMO_CLIENTS.find((c) => c.id === inv.client_id)!;
  return (
    <>
      <InvoiceDetail demo canUnsend={demoPlan(plan) === null} record={record === "1"} sums={(() => { const x = summarize(invoices, DEMO_BILLING.currency); return { currency: x.currency, allTime: x.allTime, paidThisMonth: x.paidThisMonth }; })()} base="/demo/dash/invoices" inv={inv} owner={DEMO_OWNER} pay={payFor(inv, DEMO_BILLING.pay)} look={DEMO_BILLING.look}
        switchItems={switchItemsFor(invoices, "/demo/dash/invoices")} publicUrl={`/demo/i?id=${inv.id}`}
        clientStat={clientStats([client], invoices, DEMO_BILLING.currency)[0]} />
    </>
  );
}
