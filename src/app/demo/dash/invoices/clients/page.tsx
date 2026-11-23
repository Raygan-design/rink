import { notFound } from "next/navigation";
import { ClientsScreen } from "@/components/invoices/ClientsScreen";
import { DEMO_BILLING, DEMO_CLIENTS, demoInvoices } from "@/lib/demo-invoices";
import { clientStats, listRows } from "@/lib/invoice-summary";

/** Local only: the Clients screen with sample clients. ?empty=1 shows the first-time screen. */
export default async function DemoClients({ searchParams }: { searchParams: Promise<{ c?: string; add?: string; empty?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { c, add, empty } = await searchParams;
  const invoices = demoInvoices();
  const stats = clientStats(DEMO_CLIENTS, invoices, DEMO_BILLING.currency);
  const pick = stats.find((s) => s.id === c) ?? stats[0];
  return (
    <>
      {/* ?empty=1 shows the first-time screen */}
      <ClientsScreen demo clients={empty ? [] : stats} adding={add === "1"}
        selected={empty ? null : { stat: pick, rows: listRows(invoices.filter((i) => i.client_id === pick.id), undefined, "/demo/dash/invoices") }} />
    </>
  );
}
