import { ClientsScreen } from "@/components/invoices/ClientsScreen";
import { loadInvoicing } from "@/lib/invoice-data";
import { clientStats, listRows, mainCurrency } from "@/lib/invoice-summary";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Clients" };

export default async function Clients({ searchParams }: { searchParams: Promise<{ c?: string; add?: string; error?: string }> }) {
  const { c, add, error } = await searchParams;
  const { supabase, page } = await requirePage();
  const data = await loadInvoicing(supabase);
  const currency = mainCurrency(data.invoices, page.billing);
  const stats = clientStats(data.clients, data.invoices, currency);
  const pick = stats.find((s) => s.id === c) ?? stats[0] ?? null;
  return (
    <ClientsScreen
      clients={stats}
      selected={pick ? { stat: pick, rows: listRows(data.invoices.filter((i) => i.client_id === pick.id)) } : null}
      adding={add === "1"}
      error={error ?? data.error}
      notice={data.notice ?? undefined}
    />
  );
}
