import { notFound } from "next/navigation";
import { InvoicesScreen } from "@/components/invoices/InvoicesScreen";
import { DEMO_BILLING, demoInvoices } from "@/lib/demo-invoices";
import { listRows, saysPaidRows, summarize } from "@/lib/invoice-summary";

/** Local only: the Invoices screen with sample invoices. ?empty=1 shows the first-time screen. Saving does nothing here. */
export default async function DemoInvoices({ searchParams }: { searchParams: Promise<{ empty?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { empty } = await searchParams;
  const invoices = empty ? [] : demoInvoices();
  return (
    <div className="min-h-dvh px-5 pb-28 pt-8 md:px-10 md:pb-12 md:pt-11">
      <InvoicesScreen demo summary={summarize(invoices, DEMO_BILLING.currency)} rows={listRows(invoices, undefined, "/demo/invoices")} saysPaid={saysPaidRows(invoices, "/demo/invoices")} />
    </div>
  );
}
