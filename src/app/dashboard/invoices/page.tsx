import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { loadInvoicing } from "@/lib/invoice-data";
import { isPrivateSlug } from "@/lib/invoice-link";
import { inPeriod, lateFromOtherPeriods, listRows, mainCurrency, parsePeriod, saysPaidRows, summarize, summarizePeriod } from "@/lib/invoice-summary";
import { viewerTimeZone } from "@/lib/stats-load";
import { todayIn } from "@/lib/range";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { loadGate } from "@/lib/plan-gate";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Invoices" };

export default async function Invoices({ searchParams }: { searchParams: Promise<{ error?: string; period?: string }> }) {
  const sp = await searchParams;
  const error = sp.error;
  const period = parsePeriod(sp.period);
  const { supabase, page } = await requirePage();
  const [data, plan, gate] = await Promise.all([loadInvoicing(supabase), getPlan(supabase, page.owner), loadGate(supabase, page.owner, "invoices")]);
  const currency = mainCurrency(data.invoices, page.billing);
  // "today" and "overdue" follow the owner's own time zone, not the server's
  const today = todayIn(await viewerTimeZone());
  return (
    <InvoicesScreen
      summary={summarize(data.invoices, currency, today)}
      rows={listRows(inPeriod(data.invoices, period, today), today)}
      period={summarizePeriod(data.invoices, currency, period, today)}
      hasAny={data.invoices.length > 0}
      lateElsewhere={lateFromOtherPeriods(data.invoices, period, today)}
      legacyLinks={data.invoices.filter((i) => !isPrivateSlug(i.slug)).length}
      saysPaid={saysPaidRows(data.invoices)}
      error={error ?? data.error}
      notice={data.notice ?? undefined}
      limited={data.limited}
      csv={PLAN_LIMITS[plan].csvExport}
      gate={gate}
    />
  );
}
