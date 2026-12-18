import { getPlan } from "@/lib/plan-limits";
import { plansEnforced } from "@/lib/plan-switch-server";
import { viewerTimeZone } from "@/lib/stats-load";
import { todayIn } from "@/lib/range";
import { notFound, redirect } from "next/navigation";
import { InvoiceEditor } from "@/components/invoices/InvoiceEditor";
import { clientsLite, invoiceUrl, loadInvoicing, ownerOf, switchItemsFor } from "@/lib/invoice-data";
import { cleanBilling } from "@/lib/invoices";
import { currenciesUsed } from "@/lib/invoice-summary";
import { homeCurrency } from "@/lib/home-currency";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Edit invoice" };

export default async function EditInvoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const [{ id }, { step }] = await Promise.all([params, searchParams]);
  const { supabase, page } = await requirePage();
  const data = await loadInvoicing(supabase);
  if (data.notice) redirect("/dashboard/invoices");
  const inv = data.invoices.find((i) => i.id === id);
  if (!inv) notFound();
  const s = Number(step);
  const plan = await getPlan(supabase, page.owner);
  return (
    <InvoiceEditor
      key={inv.id}
      initial={inv}
      clients={clientsLite(data.clients, data.invoices)}
      billing={cleanBilling(page.billing)}
      owner={ownerOf(page)}
      switchItems={switchItemsFor(data.invoices, undefined, todayIn(await viewerTimeZone()))}
      home={await homeCurrency(page.owner)}
      otherCurrencies={currenciesUsed(data.invoices.filter((i) => i.id !== inv.id))}
      publicUrl={invoiceUrl(inv.slug)}
      canHideCredit={plan !== "free"}
      // Free (paid plans on) keeps what it made but cannot send: the Send button asks to upgrade
      sendLocked={plan === "free" && (await plansEnforced())}
      startStep={s === 2 || s === 3 || s === 4 ? s : inv.client_id ? 2 : 1}
    />
  );
}
