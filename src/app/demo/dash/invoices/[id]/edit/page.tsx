import { currenciesUsed } from "@/lib/invoice-summary";
import { demoGate, demoPlan } from "@/lib/demo-gate";
import { notFound } from "next/navigation";
import { InvoiceEditor } from "@/components/invoices/InvoiceEditor";
import { DEMO_BILLING, DEMO_CLIENTS, DEMO_OWNER, demoInvoices } from "@/lib/demo-invoices";
import { clientsLite, switchItemsFor } from "@/lib/invoice-data";

/** Local only: the invoice editor with a sample draft. ?step=1..4 opens a step. Saving does nothing here. */
export default async function DemoEditInvoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string; locked?: string; err?: string; plan?: string; sent?: string }> }) {
  const [{ id }, { step, locked, err, plan, sent }] = await Promise.all([params, searchParams]);
  const invoices = demoInvoices();
  const inv = invoices.find((i) => i.id === id);
  if (!inv) notFound();
  const s = Number(step);
  return (
    <>
      <InvoiceEditor demo key={inv.id} initial={inv} clients={clientsLite(DEMO_CLIENTS, invoices)} billing={DEMO_BILLING} owner={DEMO_OWNER}
        switchItems={switchItemsFor(invoices, "/demo/dash/invoices")} publicUrl={`/demo/i?id=${inv.id}`} otherCurrencies={currenciesUsed(invoices.filter((i) => i.id !== inv.id))}
        sendLocked={locked === "1"} demoError={err === "paid" ? "money_recorded" : err === "cancelled" ? "cancelled" : undefined}
        sendGate={demoGate("invoices", demoPlan(plan), false, sent ? Number(sent) : undefined)} slotUsed={plan === "starter" && inv.status !== "draft"} startStep={s === 2 || s === 3 || s === 4 ? s : 1} />
    </>
  );
}
