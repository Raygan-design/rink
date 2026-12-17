import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { loadInvoicing } from "@/lib/invoice-data";
import { isPrivateSlug } from "@/lib/invoice-link";
import { parseCurrency } from "@/lib/currency";
import { currenciesUsed, inPeriod, listRows, mainCurrency, parsePeriod, summarize, summarizePeriod } from "@/lib/invoice-summary";
import { todayIn } from "@/lib/range";
import { loadGate } from "@/lib/plan-gate";
import { requirePage } from "@/lib/session";
import { viewerTimeZone } from "@/lib/stats-load";

export const metadata = { title: "Invoice analytics" };

/** The Analytics tab of Invoices: what came in, what is still owed, and who owes it. */
export default async function InvoiceAnalytics({ searchParams }: { searchParams: Promise<{ error?: string; period?: string; currency?: string }> }) {
  const sp = await searchParams;
  const period = parsePeriod(sp.period);
  const { supabase, page } = await requirePage();
  const [data, gate] = await Promise.all([loadInvoicing(supabase), loadGate(supabase, page.owner, "invoices")]);
  // the numbers are in one currency at a time; the owner picks which (the one used most is the first choice)
  const used = currenciesUsed(data.invoices);
  const main = used[0] ?? mainCurrency(data.invoices, page.billing);
  const asked = parseCurrency(sp.currency);
  const currency = asked && used.includes(asked) ? asked : main;
  // "today" and "overdue" follow the owner's own time zone
  const today = todayIn(await viewerTimeZone());
  return (
    <InvoicesScreen
      view="analytics"
      summary={summarize(data.invoices, currency, today)}
      rows={listRows(inPeriod(data.invoices, period, today), today)}
      period={summarizePeriod(data.invoices, currency, period, today)}
      currencies={used.length > 1 ? used.map((c) => ({ currency: c, moneyIn: summarizePeriod(data.invoices, c, period, today).moneyIn })) : undefined}
      alsoIn={used.length > 1 ? used.filter((c) => c !== currency).map((c) => ({ currency: c, period: summarizePeriod(data.invoices, c, period, today) })) : undefined}
      defaultCurrency={main}
      hasAny={data.invoices.length > 0}
      legacyLinks={data.invoices.filter((i) => !isPrivateSlug(i.slug)).length}
      error={sp.error ?? data.error}
      notice={data.notice ?? undefined}
      limited={data.limited}
      gate={gate}
    />
  );
}
