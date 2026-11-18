import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { loadInvoicing } from "@/lib/invoice-data";
import { listRows, mainCurrency, saysPaidRows, summarize } from "@/lib/invoice-summary";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Invoices" };

export default async function Invoices({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, page } = await requirePage();
  const data = await loadInvoicing(supabase);
  const currency = mainCurrency(data.invoices, page.billing);
  return (
    <InvoicesScreen
      summary={summarize(data.invoices, currency)}
      rows={listRows(data.invoices)}
      saysPaid={saysPaidRows(data.invoices)}
      error={error ?? data.error}
      notice={data.notice ?? undefined}
    />
  );
}
