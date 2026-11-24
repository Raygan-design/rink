import { notFound } from "next/navigation";
import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { DEMO_BILLING, demoInvoices } from "@/lib/demo-invoices";
import { inPeriod, listRows, parsePeriod, summarize, summarizePeriod } from "@/lib/invoice-summary";

/** Local only: the Analytics tab of Invoices with sample invoices. */
export default async function DemoInvoiceAnalytics({ searchParams }: { searchParams: Promise<{ empty?: string; period?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { empty, period: p } = await searchParams;
  const period = parsePeriod(p);
  const invoices = empty ? [] : demoInvoices();
  return (
    <InvoicesScreen demo view="analytics" summary={summarize(invoices, DEMO_BILLING.currency)} rows={listRows(inPeriod(invoices, period), undefined, "/demo/dash/invoices")}
      period={summarizePeriod(invoices, DEMO_BILLING.currency, period)} hasAny={invoices.length > 0} />
  );
}
