"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trash2 } from "lucide-react";
import { deleteInvoices } from "@/app/dashboard/invoices/actions";
import type { InvoiceListRow } from "@/lib/invoice-summary";
import { money } from "@/lib/invoices";
import { useModal } from "@/components/useModal";
import type { Currency } from "@/lib/currency";

/**
 * "Delete 3 invoices?" (Figma F2 · Invoices · selecting). Says what happens to
 * each kind before anything goes: drafts just go, a sent invoice's link stops
 * working for the client, and money recorded comes off your totals, which they
 * tick to confirm.
 */
export function DeleteMany({ rows, currency, allTime, back, demo, onClose, onDone }: {
  rows: InvoiceListRow[]; currency: Currency; allTime: number; back: string; demo?: boolean;
  onClose: () => void; onDone: () => void;
}) {
  const [sure, setSure] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  useModal(mounted, box, onClose);
  const drafts = rows.filter((r) => r.status === "draft").length;
  const sent = rows.filter((r) => r.status === "sent" || r.status === "overdue" || r.status === "part");
  const cancelled = rows.filter((r) => r.status === "cancelled").length;
  const withMoney = rows.filter((r) => r.paid > 0);
  const recorded = withMoney.filter((r) => r.currency === currency).reduce((s, r) => s + r.paid, 0);
  // money in other currencies is named too, never silently left out
  const otherMoney = [...new Set(withMoney.filter((r) => r.currency !== currency).map((r) => r.currency))]
    .map((c) => money(c, withMoney.filter((r) => r.currency === c).reduce((s, r) => s + r.paid, 0)));
  const paidInvoices = rows.filter((r) => r.status === "paid").length;
  const careful = withMoney.length > 0;
  const n = rows.length;
  const names = [...new Set(sent.map((r) => r.client).filter(Boolean))];
  const line = (text: React.ReactNode) => <li className="flex gap-2.5 text-[13px]"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-muted" /><span>{text}</span></li>;
  if (!mounted) return null;
  return createPortal(
    <div ref={box} tabIndex={-1} className="fixed inset-0 z-50 grid place-items-end p-0 outline-none sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Delete ${n === 1 ? "1 invoice" : `${n} invoices`}`}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/35" />
      <form action={demo ? undefined : deleteInvoices} onSubmit={(e) => { if (demo) { e.preventDefault(); onDone(); } }}
        className="relative flex w-full max-w-[520px] flex-col gap-[18px] rounded-t-3xl bg-surface p-6 pb-[max(env(safe-area-inset-bottom),24px)] shadow-[0_16px_40px_rgba(0,0,0,0.14)] sm:rounded-3xl sm:p-7">
        {rows.map((r) => <input key={r.id} type="hidden" name="id" value={r.id} />)}
        <input type="hidden" name="sure" value="yes" />
        <input type="hidden" name="back" value={back} />
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3F2] text-danger"><Trash2 size={20} /></span>
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-[22px] font-bold">Delete {n === 1 ? "1 invoice" : `${n} invoices`}?</h2>
          <ul className="flex flex-col gap-1.5 text-muted">
            {drafts > 0 && line(<>{drafts === 1 ? "1 draft" : `${drafts} drafts`}, never sent</>)}
            {cancelled > 0 && line(<>{cancelled === 1 ? "1 cancelled invoice" : `${cancelled} cancelled invoices`}</>)}
            {sent.length > 0 && line(<>{sent.length === 1 ? "1 sent invoice" : `${sent.length} sent invoices`}: the {sent.length > 1 ? "links" : "link"} you sent to {names.length ? names.slice(0, 3).join(", ") + (names.length > 3 ? " and others" : "") : "your client"} will stop working</>)}
            {paidInvoices > 0 && line(<>{paidInvoices === 1 ? "1 paid invoice" : `${paidInvoices} paid invoices`}: your client can no longer open the receipt</>)}
            {careful && line(<>{withMoney.length === 1 ? "1 with money recorded" : `${withMoney.length} with money recorded`}: your totals go down by <b className="font-semibold text-ink">{[recorded > 0 ? money(currency, recorded) : "", ...otherMoney].filter(Boolean).join(" and ")}</b></>)}
          </ul>
          <p className="text-sm text-muted">This can&apos;t be undone.</p>
        </div>
        {careful && recorded > 0 && (
          <div className="flex flex-col gap-2 rounded-[14px] bg-app px-4 py-3.5">
            <p className="flex items-center gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate text-muted">Paid all time</span><span className="font-semibold text-danger">{money(currency, allTime)} → {money(currency, Math.max(0, allTime - recorded))}</span></p>
          </div>
        )}
        {careful && (
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="h-[18px] w-[18px] accent-ink" />
            I understand my totals will change. This can&apos;t be undone.
          </label>
        )}
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-line bg-surface px-[18px] text-sm font-semibold hover:bg-app">Keep them</button>
          <button disabled={careful && !sure} className="inline-flex min-h-11 items-center justify-center gap-[7px] rounded-xl bg-danger px-[18px] text-sm font-semibold text-white hover:brightness-95 disabled:opacity-45">
            <Trash2 size={15} /> Delete {n === 1 ? "1 invoice" : `${n} invoices`}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
