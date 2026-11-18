import { notFound } from "next/navigation";
import { PublicInvoice } from "@/components/invoices/PublicInvoice";
import { DEMO_BILLING, DEMO_OWNER, demoInvoices } from "@/lib/demo-invoices";
import { paidSoFar, payFor, shownStatus } from "@/lib/invoices";

/** Local only: what a client sees when they open an invoice link. ?id=inv11 */
export default async function DemoInvoiceLink({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { id = "inv11" } = await searchParams;
  const inv = demoInvoices().find((i) => i.id === id);
  if (!inv) notFound();
  return (
    <PublicInvoice demo slug={inv.slug} inv={inv} status={shownStatus(inv)} client={inv.client ?? null} owner={DEMO_OWNER}
      pay={payFor(inv, DEMO_BILLING.pay)} look={DEMO_BILLING.look} paid={paidSoFar(inv)} saidPaid={false}
      preview={inv.status === "draft"} autoPrint={false} paidAt={inv.paid_at} cancelledAt={inv.cancelled_at} />
  );
}
