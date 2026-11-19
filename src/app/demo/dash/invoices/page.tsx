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
    <>
      <InvoicesScreen demo summary={summarize(invoices, DEMO_BILLING.currency)} rows={listRows(invoices, undefined, "/demo/dash/invoices")} saysPaid={saysPaidRows(invoices, "/demo/dash/invoices")} />
    </>
  );
}
