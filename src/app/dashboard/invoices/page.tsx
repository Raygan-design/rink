import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { loadInvoicing } from "@/lib/invoice-data";
import { isPrivateSlug } from "@/lib/invoice-link";
import { inPeriod, lateFromOtherPeriods, listRows, mainCurrency, parsePeriod, saysPaidRows, summarize, summarizePeriod } from "@/lib/invoice-summary";
import { viewerTimeZone } from "@/lib/stats-load";
import { todayIn } from "@/lib/range";
import { getPlan, limitsFor } from "@/lib/plan-limits";
import { plansEnforced } from "@/lib/plan-switch-server";
import { syncOwnerTimeZone } from "@/lib/invoice-usage";
import { loadGate } from "@/lib/plan-gate";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Invoices" };

export default async function Invoices({ searchParams }: { searchParams: Promise<{ error?: string; period?: string }> }) {
  const sp = await searchParams;
  const error = sp.error;
  const period = parsePeriod(sp.period);
  const { supabase, page } = await requirePage();
  // remember the owner's time zone first: "this month" for the invoice count starts at THEIR midnight on the 1st
  await syncOwnerTimeZone(supabase, page.owner, await viewerTimeZone());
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
      csv={limitsFor(plan, await plansEnforced()).csvExport}
      gate={gate}
    />
  );
}
