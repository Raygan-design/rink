"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Check, Download, Loader2 } from "lucide-react";
import { clientSaysPaid } from "@/app/i/[slug]/actions";
import { InvoicePaper, type PaperClient, type PaperInvoice, type PaperOwner } from "@/components/invoices/InvoicePaper";
import { dueText, money, totals, type InvoiceLook, type PayMethod, type ShownStatus } from "@/lib/invoices";
import { cx } from "@/lib/utils";

/** What the client sees at rinkbio.com/i/... */
export function PublicInvoice({
  slug, inv, status, client, owner, pay, look, paid, saidPaid, preview, autoPrint, paidAt, cancelledAt, demo,
}: {
  slug: string; inv: PaperInvoice; status: ShownStatus; client: PaperClient | null; owner: PaperOwner; pay: PayMethod[];
  look: InvoiceLook; paid: number; saidPaid: boolean; preview: boolean; autoPrint: boolean; paidAt: string | null; cancelledAt: string | null; demo?: boolean;
}) {
  const [said, setSaid] = useState(saidPaid);
  const [busy, setBusy] = useState(false);

  /* The browser's print box is what saves the PDF, and it names the file after
     the page title, so give it a proper name while printing. */
  const savePdf = useCallback(() => {
    const was = document.title;
    document.title = `Invoice ${inv.number} — ${owner.name}`;
    const back = () => { document.title = was; window.removeEventListener("afterprint", back); };
    window.addEventListener("afterprint", back);
    window.print();
    setTimeout(back, 60_000);
  }, [inv.number, owner.name]);

  useEffect(() => {
    if (!autoPrint) return;
    const t = setTimeout(savePdf, 600);
    return () => clearTimeout(t);
  }, [autoPrint, savePdf]);

  const total = totals(inv).total;
  const left = Math.max(0, total - paid);
  const due = dueText({ status: inv.status, due_date: inv.due_date, paid_at: paidAt, cancelled_at: cancelledAt });
  const canSay = inv.status === "sent" && !preview;

  const tell = async () => {
    if (demo) { setSaid(true); return; }
    setBusy(true);
    const r = await clientSaysPaid(slug);
    setBusy(false);
    if (r.ok) setSaid(true);
  };

  return (
    <main className="min-h-dvh bg-app px-4 pb-14 pt-6 print:min-h-0 print:bg-white print:p-0 md:pt-10">
      <div className="mx-auto w-full max-w-[660px] space-y-4 print:space-y-0">
        {preview && (
          <p className="rounded-xl bg-[#FFF4D6] px-4 py-3 text-[13px] font-medium text-[#7A5A00] print:hidden">
            Only you can see this. {inv.status === "draft" ? "It’s a draft until you send it." : "This is what your client sees."}
          </p>
        )}
        {inv.status === "cancelled" ? (
          <p className="rounded-xl bg-subtle px-4 py-3 text-center text-sm font-semibold text-muted print:hidden">This invoice was cancelled. There’s nothing to pay.</p>
        ) : inv.status === "paid" ? (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-ok-soft px-4 py-3 text-sm font-semibold text-ok print:hidden"><Check size={16} /> Paid in full. Thank you!</p>
        ) : inv.status === "sent" && (
          <p className={cx("text-center text-sm font-semibold print:hidden", status === "overdue" ? "text-danger" : "text-muted")}>
            {money(inv.currency, left)} to pay · {due}
          </p>
        )}

        <InvoicePaper inv={inv} client={client} owner={owner} pay={pay} look={look} paid={paid} copyable className="print-sheet" />

        <div className="space-y-3 print:hidden">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            {canSay && (
              said ? (
                <p className="flex flex-1 items-center justify-center gap-2 rounded-[13px] bg-ok-soft px-5 py-3.5 text-[15px] font-semibold text-ok"><BellRing size={17} /> {owner.name} has been told. Thank you!</p>
              ) : (
                <button type="button" onClick={tell} disabled={busy}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-[13px] bg-accent px-5 py-3.5 text-[15px] font-semibold text-white hover:brightness-95 disabled:opacity-60">
                  {busy ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />} I have paid this
                </button>
              )
            )}
            {look.pdf && (
              <button type="button" onClick={savePdf}
                className={cx("inline-flex items-center justify-center gap-2 rounded-[13px] border border-line bg-surface px-5 py-3.5 text-[15px] font-semibold hover:bg-subtle", !canSay && "flex-1")}>
                <Download size={17} /> Download PDF
              </button>
            )}
          </div>
          <p className="text-center text-[11px] leading-relaxed text-muted">
            {canSay && !said && <>Tapping “I have paid this” lets {owner.name} know to check. It doesn’t move any money.<br /></>}
            {look.pdf && <>To save a copy, pick <b className="font-semibold">Save as PDF</b> in the box that opens.</>}
          </p>
          <p className="pt-2 text-center text-[11px] text-muted">Made with Rink · <a href="/" className="font-semibold text-accent hover:underline">Make your own invoice</a></p>
        </div>
      </div>
    </main>
  );
}
