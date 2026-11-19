import { notFound } from "next/navigation";
import { ClientsScreen } from "@/components/invoices/ClientsScreen";
import { DEMO_BILLING, DEMO_CLIENTS, demoInvoices } from "@/lib/demo-invoices";
import { clientStats, listRows } from "@/lib/invoice-summary";

/** Local only: the Clients screen with sample clients. */
export default async function DemoClients({ searchParams }: { searchParams: Promise<{ c?: string; add?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { c, add } = await searchParams;
  const invoices = demoInvoices();
  const stats = clientStats(DEMO_CLIENTS, invoices, DEMO_BILLING.currency);
  const pick = stats.find((s) => s.id === c) ?? stats[0];
  return (
    <>
      <ClientsScreen demo clients={stats} adding={add === "1"}
        selected={{ stat: pick, rows: listRows(invoices.filter((i) => i.client_id === pick.id), undefined, "/demo/dash/invoices") }} />
    </>
  );
}
