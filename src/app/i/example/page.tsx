import { PublicInvoice } from "@/components/invoices/PublicInvoice";
import { DEMO_BILLING, DEMO_OWNER, demoInvoices } from "@/lib/demo-invoices";
import { paidSoFar, payFor, shownStatus } from "@/lib/invoices";

export const metadata = { title: "An example invoice", robots: { index: false } };

/** "Look at an example" on the first Invoices screen (Figma F1): a sample invoice, as a client sees it. Buttons do nothing. */
export default function ExampleInvoice() {
  const inv = demoInvoices().find((i) => i.id === "inv11")!;
  return (
    <PublicInvoice demo slug={inv.slug} inv={inv} status={shownStatus(inv)} client={inv.client ?? null} owner={DEMO_OWNER}
      pay={payFor(inv, DEMO_BILLING.pay)} look={DEMO_BILLING.look} paid={paidSoFar(inv)} saidPaid={false}
      preview={false} autoPrint={false} paidAt={inv.paid_at} cancelledAt={inv.cancelled_at} />
  );
}
