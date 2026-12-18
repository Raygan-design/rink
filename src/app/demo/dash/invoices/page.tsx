import { demoGate, demoPlan } from "@/lib/demo-gate";
import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { DEMO_BILLING, demoInvoices } from "@/lib/demo-invoices";
import { inPeriod, lateFromOtherPeriods, listRows, parsePeriod, saysPaidRows, summarize, summarizePeriod } from "@/lib/invoice-summary";

/** Local only: the Invoices screen with sample invoices. ?empty=1 shows the first-time screen, ?error=... shows an error banner. Saving does nothing here. */
export default async function DemoInvoices({ searchParams }: { searchParams: Promise<{ empty?: string; period?: string; error?: string; plan?: string; full?: string }> }) {
  const { empty, period: p, error, plan, full } = await searchParams;
  const gate = demoGate("invoices", demoPlan(plan), full === "1");
  const period = parsePeriod(p);
  const invoices = empty ? [] : demoInvoices();
  return (
    <>
      <InvoicesScreen demo gate={gate} csv={demoPlan(plan) === null || demoPlan(plan) === "pro"} error={error} summary={summarize(invoices, DEMO_BILLING.currency)} rows={listRows(inPeriod(invoices, period), undefined, "/demo/dash/invoices")}
        period={summarizePeriod(invoices, DEMO_BILLING.currency, period)} hasAny={invoices.length > 0} lateElsewhere={lateFromOtherPeriods(invoices, period)} saysPaid={saysPaidRows(invoices, "/demo/dash/invoices")} />
    </>
  );
}
