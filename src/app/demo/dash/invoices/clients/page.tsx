import { demoGate, demoPlan } from "@/lib/demo-gate";
import { ClientsScreen } from "@/components/invoices/ClientsScreen";
import { DEMO_BILLING, DEMO_CLIENTS, demoInvoices } from "@/lib/demo-invoices";
import { clientStats, listRows } from "@/lib/invoice-summary";

/** Local only: the Clients screen with sample clients. ?empty=1 shows the first-time screen. */
export default async function DemoClients({ searchParams }: { searchParams: Promise<{ c?: string; add?: string; empty?: string; plan?: string }> }) {
  const { c, add, empty, plan } = await searchParams;
  const invoices = demoInvoices();
  const stats = clientStats(DEMO_CLIENTS, invoices, DEMO_BILLING.currency);
  const pick = stats.find((s) => s.id === c) ?? stats[0];
  return (
    <>
      {/* ?empty=1 shows the first-time screen */}
      <ClientsScreen demo gate={demoGate("invoices", demoPlan(plan))} clientLimit={demoPlan(plan) === "starter" ? { used: 10, max: 10 } : undefined} clients={empty ? [] : stats} adding={add === "1"}
        selected={empty ? null : { stat: pick, rows: listRows(invoices.filter((i) => i.client_id === pick.id), undefined, "/demo/dash/invoices") }} />
    </>
  );
}
