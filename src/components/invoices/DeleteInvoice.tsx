"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Trash2 } from "lucide-react";
import { deleteInvoice } from "@/app/dashboard/invoices/actions";
import { cx } from "@/lib/utils";
import { useModal } from "@/components/useModal";

/**
 * Delete an invoice (Figma F14). A draft gets one plain question. One with
 * money recorded on it shows what changes in your totals, and Delete stays
 * faded until you tick that you understand.
 */
export function DeleteInvoice({ id, number, client, paidLabel, changes = [], demo, className, children, open: shown, onClose, "aria-label": label }: {
  id: string; number: string; client?: string;
  /** opened from somewhere else (a menu that closes itself): no button of its own */
  open?: boolean; onClose?: () => void;
  /** "GH₵1,200" when money was recorded on it */
  paidLabel?: string;
  /** what the totals become: [name, now, after] */
  changes?: [string, string, string][];
  demo?: boolean; className?: string; children?: ReactNode; "aria-label"?: string;
}) {
  const [own, setOwn] = useState(false);
  const controlled = shown !== undefined;
  const open = controlled ? shown : own;
  const setOpen = (v: boolean) => { if (controlled) { if (!v) onClose?.(); } else setOwn(v); };
  const [sure, setSure] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => { if (open) setSure(false); }, [open]);
  const box = useRef<HTMLDivElement>(null);
  useModal(open && mounted, box, () => setOpen(false));
  const careful = Boolean(paidLabel);
  return (
    <>
      {!controlled && <button type="button" onClick={() => setOpen(true)} aria-label={label} title={label} className={className}>{children}</button>}
      {/* drawn on top of the whole page, so menus and bars never show through */}
      {open && mounted && createPortal(
        <div ref={box} className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={`Delete ${number}`}>
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/35" />
          <form action={demo ? undefined : deleteInvoice} onSubmit={(e) => { if (demo) { e.preventDefault(); setOpen(false); } }}
            className="relative flex w-full max-w-[520px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="sure" value="yes" />
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3F2] text-danger"><Trash2 size={20} /></span>
            <div className="flex flex-col gap-1.5">
              <h2 className="font-display text-[22px] font-bold">Delete {number}?</h2>
              <p className="text-sm text-muted">
                {careful
                  ? <>This removes the invoice and the {paidLabel} you recorded on it. Your total earnings go down by {paidLabel}{client ? <>, and the link you sent {client} stops working</> : null}.</>
                  : <>This removes the invoice for good{client ? <>, and the link you sent {client} stops working</> : null}. It can&apos;t be undone.</>}
              </p>
            </div>
            {careful && changes.length > 0 && (
              <div className="flex flex-col gap-2 rounded-[14px] bg-app px-4 py-3.5">
                {changes.map(([k, a, b], i) => (
                  <p key={k} className="flex items-center gap-2 text-[13px]">
                    <span className="min-w-0 flex-1 truncate text-muted">{k}</span>
                    <span className={cx("font-semibold", i < changes.length - 1 || changes.length === 1 ? "text-danger" : "")}>{a} → {b}</span>
                  </p>
                ))}
              </div>
            )}
            {careful && (
              <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium">
                <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="h-[18px] w-[18px] accent-ink" />
                I understand my totals will change. This can&apos;t be undone.
              </label>
            )}
            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-line bg-surface px-[18px] py-[11px] text-sm font-semibold hover:bg-app">Keep it</button>
              <button disabled={careful && !sure} className="inline-flex items-center gap-[7px] rounded-xl bg-danger px-[18px] py-[11px] text-sm font-semibold text-white hover:brightness-95 disabled:opacity-45">
                <Trash2 size={15} /> Delete invoice
              </button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </>
  );
}
