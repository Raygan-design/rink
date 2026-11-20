import { notFound } from "next/navigation";
import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { DEMO_BILLING, demoInvoices } from "@/lib/demo-invoices";
import { inPeriod, listRows, parsePeriod, saysPaidRows, summarize, summarizePeriod } from "@/lib/invoice-summary";

/** Local only: the Invoices screen with sample invoices. ?empty=1 shows the first-time screen. Saving does nothing here. */
export default async function DemoInvoices({ searchParams }: { searchParams: Promise<{ empty?: string; period?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { empty, period: p } = await searchParams;
  const period = parsePeriod(p);
  const invoices = empty ? [] : demoInvoices();
  return (
    <>
      <InvoicesScreen demo summary={summarize(invoices, DEMO_BILLING.currency)} rows={listRows(inPeriod(invoices, period), undefined, "/demo/dash/invoices")}
        period={summarizePeriod(invoices, DEMO_BILLING.currency, period)} hasAny={invoices.length > 0} saysPaid={saysPaidRows(invoices, "/demo/dash/invoices")} />
    </>
  );
}
