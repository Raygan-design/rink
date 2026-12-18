import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { demoGate, demoPlan } from "@/lib/demo-gate";
import { parseCurrency } from "@/lib/currency";
import { DEMO_BILLING, demoInvoices } from "@/lib/demo-invoices";
import { currenciesUsed, inPeriod, listRows, parsePeriod, summarize, summarizePeriod } from "@/lib/invoice-summary";

/** Local only: the Analytics tab of Invoices with sample invoices. */
export default async function DemoInvoiceAnalytics({ searchParams }: { searchParams: Promise<{ empty?: string; period?: string; currency?: string; plan?: string }> }) {
  const { empty, period: p, currency: c, plan } = await searchParams;
  const period = parsePeriod(p);
  const invoices = empty ? [] : demoInvoices();
  const used = currenciesUsed(invoices);
  const main = used[0] ?? DEMO_BILLING.currency;
  const asked = parseCurrency(c);
  const currency = asked && used.includes(asked) ? asked : main;
  return (
    <InvoicesScreen demo view="analytics" gate={demoGate("invoices", demoPlan(plan))} summary={summarize(invoices, currency)} rows={listRows(inPeriod(invoices, period), undefined, "/demo/dash/invoices")}
      period={summarizePeriod(invoices, currency, period)} hasAny={invoices.length > 0}
      currencies={used.length > 1 ? used.map((x) => ({ currency: x, moneyIn: summarizePeriod(invoices, x, period).moneyIn })) : undefined}
      alsoIn={used.length > 1 ? used.filter((x) => x !== currency).map((x) => ({ currency: x, period: summarizePeriod(invoices, x, period) })) : undefined}
      defaultCurrency={main} />
  );
}
