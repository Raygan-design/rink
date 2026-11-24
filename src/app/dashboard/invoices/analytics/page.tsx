import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { loadInvoicing } from "@/lib/invoice-data";
import { isPrivateSlug } from "@/lib/invoice-link";
import { inPeriod, listRows, mainCurrency, parsePeriod, summarize, summarizePeriod } from "@/lib/invoice-summary";
import { todayIn } from "@/lib/range";
import { requirePage } from "@/lib/session";
import { viewerTimeZone } from "@/lib/stats-load";

export const metadata = { title: "Invoice analytics" };

/** The Analytics tab of Invoices: what came in, what is still owed, and who owes it. */
export default async function InvoiceAnalytics({ searchParams }: { searchParams: Promise<{ error?: string; period?: string }> }) {
  const sp = await searchParams;
  const period = parsePeriod(sp.period);
  const { supabase, page } = await requirePage();
  const data = await loadInvoicing(supabase);
  const currency = mainCurrency(data.invoices, page.billing);
  // "today" and "overdue" follow the owner's own time zone
  const today = todayIn(await viewerTimeZone());
  return (
    <InvoicesScreen
      view="analytics"
      summary={summarize(data.invoices, currency, today)}
      rows={listRows(inPeriod(data.invoices, period, today), today)}
      period={summarizePeriod(data.invoices, currency, period, today)}
      hasAny={data.invoices.length > 0}
      legacyLinks={data.invoices.filter((i) => !isPrivateSlug(i.slug)).length}
      error={sp.error ?? data.error}
      notice={data.notice ?? undefined}
    />
  );
}
