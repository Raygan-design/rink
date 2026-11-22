import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { loadInvoicing } from "@/lib/invoice-data";
import { isPrivateSlug } from "@/lib/invoice-link";
import { inPeriod, listRows, mainCurrency, parsePeriod, saysPaidRows, summarize, summarizePeriod } from "@/lib/invoice-summary";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Invoices" };

export default async function Invoices({ searchParams }: { searchParams: Promise<{ error?: string; period?: string }> }) {
  const sp = await searchParams;
  const error = sp.error;
  const period = parsePeriod(sp.period);
  const { supabase, page } = await requirePage();
  const data = await loadInvoicing(supabase);
  const currency = mainCurrency(data.invoices, page.billing);
  return (
    <InvoicesScreen
      summary={summarize(data.invoices, currency)}
      rows={listRows(inPeriod(data.invoices, period))}
      period={summarizePeriod(data.invoices, currency, period)}
      hasAny={data.invoices.length > 0}
      legacyLinks={data.invoices.filter((i) => !isPrivateSlug(i.slug)).length}
      saysPaid={saysPaidRows(data.invoices)}
      error={error ?? data.error}
      notice={data.notice ?? undefined}
    />
  );
}
