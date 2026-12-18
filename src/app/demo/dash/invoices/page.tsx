import { DRAFTS_FULL } from "@/lib/plan-limits";
import { demoGate, demoPlan } from "@/lib/demo-gate";
import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { DEMO_BILLING, demoInvoices } from "@/lib/demo-invoices";
import { inPeriod, lateFromOtherPeriods, listRows, parsePeriod, saysPaidRows, summarize, summarizePeriod } from "@/lib/invoice-summary";

/** Local only: the Invoices screen with sample invoices. ?empty=1 shows the first-time screen, ?error=... shows an error banner. Saving does nothing here. */
export default async function DemoInvoices({ searchParams }: { searchParams: Promise<{ empty?: string; period?: string; error?: string; plan?: string; full?: string; sent?: string; drafts?: string }> }) {
  const { empty, period: p, error: err, plan, full, sent, drafts } = await searchParams;
  const gate = demoGate("invoices", demoPlan(plan), full === "1", sent ? Number(sent) : undefined, drafts ? Number(drafts) : undefined);
  // ?drafts=10: what the 11th "New invoice" says (the real one sends you back here with this message)
  const error = err ?? (drafts && Number(drafts) >= 10 ? DRAFTS_FULL : undefined);
  const period = parsePeriod(p);
  const invoices = empty ? [] : demoInvoices();
  return (
    <>
      <InvoicesScreen demo gate={gate} csv={demoPlan(plan) === null || demoPlan(plan) === "pro"} error={error} summary={summarize(invoices, DEMO_BILLING.currency)} rows={listRows(inPeriod(invoices, period), undefined, "/demo/dash/invoices")}
        period={summarizePeriod(invoices, DEMO_BILLING.currency, period)} hasAny={invoices.length > 0} lateElsewhere={lateFromOtherPeriods(invoices, period)} saysPaid={saysPaidRows(invoices, "/demo/dash/invoices")} />
    </>
  );
}
