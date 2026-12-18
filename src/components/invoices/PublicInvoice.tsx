"use client";

import { whyFailed } from "@/lib/failed";
import { useCallback, useEffect, useState } from "react";
import { BellRing, Check, Download, Loader2, Lock } from "lucide-react";
import { clientSaysPaid } from "@/app/i/[slug]/actions";
import { InvoicePaper, type PaperClient, type PaperInvoice, type PaperOwner } from "@/components/invoices/InvoicePaper";
import { cleanNumberText, typingNumber, dueText, money, totals, type InvoiceLook, type PayMethod, type ShownStatus } from "@/lib/invoices";
import { SEND_TO_DOWNLOAD } from "@/lib/plan-copy";
import { BRAND } from "@/lib/brand";
import { cx } from "@/lib/utils";

/** What the client sees at rinkbio.com/i/... */
export function PublicInvoice({
  slug, inv, status, client, owner, pay, look, paid, saidPaid, preview, autoPrint, paidAt, cancelledAt, demo, updated, today,
}: {
  slug: string; inv: PaperInvoice; status: ShownStatus; client: PaperClient | null; owner: PaperOwner; pay: PayMethod[];
  look: InvoiceLook; paid: number; saidPaid: boolean; preview: boolean; autoPrint: boolean; paidAt: string | null; cancelledAt: string | null; demo?: boolean; updated?: string | null;
  /** today (YYYY-MM-DD) where the money is from, worked out on the server so the page reads the same everywhere */ today?: string;
}) {
  const [said, setSaid] = useState(saidPaid);
  const [busy, setBusy] = useState(false);
  // "I have paid this" opens two optional boxes first: how much, and a reference to look up
  const [askDetails, setAskDetails] = useState(false);
  const [sentAmount, setSentAmount] = useState("");
  const [sentRef, setSentRef] = useState("");
  const [tellError, setTellError] = useState("");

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
    if (!autoPrint || inv.status === "draft") return; // a draft cannot be printed or saved as a PDF until it is sent
    const t = setTimeout(savePdf, 600);
    return () => clearTimeout(t);
  }, [autoPrint, inv.status, savePdf]);

  const total = totals(inv).total;
  const left = Math.max(0, total - paid);
  const due = dueText({ status: inv.status, due_date: inv.due_date, paid_at: paidAt, cancelled_at: cancelledAt }, today);
  const canSay = inv.status === "sent" && !preview;
  // "How to pay Ama"; a name like "Kofi’s Kitchen" stays whole
  const first = /['’]s$/.test(owner.name.split(" ")[0] ?? "") ? owner.name : owner.name.split(" ")[0] || owner.name;

  const tell = async () => {
    if (demo) { setSaid(true); return; }
    setBusy(true); setTellError("");
    try {
      const r = await clientSaysPaid(slug, { amount: cleanNumberText(sentAmount), ref: sentRef });
      if (r.ok) setSaid(true);
      else setTellError("We couldn’t send your message. Please try again in a moment.");
    } catch {
      setTellError(whyFailed("send that"));
    }
    setBusy(false);
  };

  return (
    <main className="min-h-dvh bg-app px-4 pb-14 pt-6 print:min-h-0 print:bg-white print:p-0 md:pt-10">
      <div className={`mx-auto w-full ${look.layout === "side" ? "max-w-[780px]" : "max-w-[660px]"} space-y-4 print:space-y-0`}>
        <p className="flex justify-center print:hidden">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] font-semibold text-muted"><Lock size={12} /> {BRAND.host}/i/{slug}</span>
        </p>
        {preview && (
          <p className="rounded-xl bg-[#FFF4D6] px-4 py-3 text-[13px] font-medium text-[#7A5A00] print:hidden">
            Only you can see this. {inv.status === "draft" ? "It’s a draft until you send it." : "This is what your client sees."}
          </p>
        )}
        {inv.status === "cancelled" ? (
          <p className="rounded-xl bg-subtle px-4 py-3 text-center text-sm font-semibold text-muted print:hidden">This invoice was cancelled. There’s nothing to pay.</p>
        ) : inv.status === "paid" ? (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-ok-soft px-4 py-3 text-sm font-semibold text-ok-ink print:hidden"><Check size={16} /> Paid in full. Thank you!</p>
        ) : inv.status === "sent" && paid > 0 && left > 0 ? (
          <p className="rounded-xl bg-[#FFFAEB] px-4 py-3 text-center text-sm font-semibold text-[#B54708] print:hidden">Part paid. {money(inv.currency, left)} is left to pay.</p>
        ) : null}

        <InvoicePaper inv={inv} client={client} owner={owner} pay={pay} look={look} paid={paid} copyable className="print-sheet"
          badge={inv.status === "sent" && (
            <span className={cx("mt-1 inline-block rounded-full bg-white px-2 py-0.5 text-xs font-semibold print:hidden", status === "overdue" ? "text-danger" : "text-accent")}>
              {left < total && left > 0 ? `${money(inv.currency, left)} left · ` : ""}{due}{updated ? ` · ${updated}` : ""}
            </span>
          )}
          totalLabel={inv.status === "sent" ? (paid > 0 && left > 0 ? "Invoice total" : "Total to pay") : "Total"}
          hidePay={inv.status === "paid" || inv.status === "cancelled"}
          payTitle={`How to pay ${first}`}
          footer={
            <div className="space-y-3 pt-1">
              <div className={cx("flex flex-col gap-2.5 print:hidden", askDetails && !said ? "" : "sm:flex-row")}>
                {canSay && (
                  said ? (
                    <p className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-ok-soft px-5 py-3 text-sm font-semibold text-ok-ink"><BellRing size={16} /> {first} has been told. Thank you!</p>
                  ) : (
                    askDetails ? (
                      <div className="flex-1 space-y-2.5 rounded-xl border border-line p-3.5">
                        <p className="text-[13px] font-semibold">Help {first} find your payment <span className="font-normal text-muted">(optional)</span></p>
                        <label className="block">
                          <span className="mb-1 block text-xs text-muted">How much did you send?</span>
                          <input inputMode="decimal" value={sentAmount} onChange={(e) => setSentAmount(typingNumber(e.target.value))} placeholder={String(left || "")} aria-label="How much you sent"
                            className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm focus:border-ink" />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-xs text-muted">Reference, or the number you paid from</span>
                          <input value={sentRef} onChange={(e) => setSentRef(e.target.value)} maxLength={60} placeholder="MTN 8841, or 024 123 4567" aria-label="Payment reference"
                            className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm focus:border-ink" />
                        </label>
                        <button type="button" onClick={tell} disabled={busy}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60">
                          {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Tell {first}
                        </button>
                        {tellError && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2 text-[13px] font-medium text-danger">{tellError}</p>}
                        <button type="button" onClick={() => { setAskDetails(false); setTellError(""); }} className="min-h-11 w-full text-[13px] font-semibold text-muted hover:text-ink">Cancel</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setAskDetails(true)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white hover:brightness-95">
                        <Check size={16} /> I have paid this
                      </button>
                    )
                  )
                )}
                {look.pdf && inv.status === "draft" && (
                  <button type="button" disabled title={SEND_TO_DOWNLOAD} className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold opacity-50">
                    <Download size={16} /> Download PDF
                  </button>
                )}
                {look.pdf && inv.status !== "draft" && (
                  <button type="button" onClick={savePdf}
                    className={cx("inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold hover:bg-subtle", !canSay && "flex-1")}>
                    <Download size={16} /> Download PDF
                  </button>
                )}
              </div>
              {inv.status === "draft" && look.pdf && <p className="text-center text-xs text-muted print:hidden">{SEND_TO_DOWNLOAD}</p>}
              {canSay && !said && <p className="text-center text-xs text-muted print:hidden">Tapping “I have paid this” lets {first} know to check. It does not move any money.</p>}
              <p className="pt-3 text-center text-xs text-muted">{look.credit !== false && <>Made with Rink<span className="print:hidden"> · <a href="/" className="-my-3 inline-block py-3 font-semibold text-accent hover:underline">Make your own invoice</a></span></>}<span className="print:hidden">{look.credit !== false && !demo && !preview && " · "}{!demo && !preview && <><a href={`/report?invoice=${encodeURIComponent(slug)}`} rel="nofollow" className="-my-3 inline-block py-3 font-semibold text-muted hover:underline">Report</a></>}</span></p>
            </div>
          } />
      </div>
    </main>
  );
}
