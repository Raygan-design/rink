import { ClientsScreen } from "@/components/invoices/ClientsScreen";
import { loadInvoicing } from "@/lib/invoice-data";
import { clientStats, listRows, mainCurrency } from "@/lib/invoice-summary";
import { todayIn } from "@/lib/range";
import { limitsFor } from "@/lib/plan-limits";
import { plansEnforced } from "@/lib/plan-switch-server";
import { loadGate } from "@/lib/plan-gate";
import { requirePage } from "@/lib/session";
import { viewerTimeZone } from "@/lib/stats-load";

export const metadata = { title: "Clients" };

export default async function Clients({ searchParams }: { searchParams: Promise<{ c?: string; add?: string; error?: string }> }) {
  const { c, add, error } = await searchParams;
  const { supabase, page } = await requirePage();
  const [data, tz, gate] = await Promise.all([loadInvoicing(supabase), viewerTimeZone(), loadGate(supabase, page.owner, "invoices")]);
  // "late" and "days to pay" follow the owner's own time zone, not the server's
  const today = todayIn(tz);
  const currency = mainCurrency(data.invoices, page.billing);
  // the limits in force (both switches, like the invoice gate): a Starter at 10 clients sees the Upgrade button, not "Add a client"
  const maxClients = limitsFor(gate.plan, await plansEnforced()).clients;
  const stats = clientStats(data.clients, data.invoices, currency, today);
  const pick = stats.find((s) => s.id === c) ?? stats[0] ?? null;
  return (
    <ClientsScreen
      clients={stats}
      selected={pick ? { stat: pick, rows: listRows(data.invoices.filter((i) => i.client_id === pick.id), today) } : null}
      adding={add === "1"}
      error={error ?? data.error}
      notice={data.notice ?? undefined}
      limited={data.limited}
      gate={gate}
      clientLimit={maxClients ? { used: stats.length, max: maxClients } : undefined}
    />
  );
}
