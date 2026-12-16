"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/lib/utils";
import { useModal } from "@/components/useModal";

export type ConfirmText = {
  title: string;
  body: string;
  /** the button that goes ahead, e.g. "Cancel invoice" */
  confirm: string;
  /** the button that backs out, e.g. "Keep it" */
  keep?: string;
  /** red (cancel, remove) or neutral (take back to a draft) */
  danger?: boolean;
};

/**
 * Our own "are you sure" window, drawn like the Delete window, in place of the browser's grey pop-up.
 * It holds its own form, so it can sit anywhere (even where a menu closes itself): the page that opens
 * it only says whether it is open.
 */
export function ConfirmWindow({ open, onClose, text, action, id, fields, demo, icon }: {
  open: boolean; onClose: () => void; text: ConfirmText;
  action: (fd: FormData) => Promise<void>; id: string; /** more hidden values the action needs */ fields?: Record<string, string>; demo?: boolean; icon?: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  useModal(open && mounted, box, onClose);
  if (!open || !mounted) return null;
  return createPortal(
    <div ref={box} className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={text.title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/35" />
      <form action={demo ? undefined : action} onSubmit={(e) => { if (demo) { e.preventDefault(); onClose(); } }}
        className="relative flex w-full max-w-[520px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
        <input type="hidden" name="id" value={id} />
        {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {icon && <span className={cx("grid h-11 w-11 place-items-center rounded-full", text.danger ? "bg-[#FEF3F2] text-danger" : "bg-app text-ink")}>{icon}</span>}
        <div className="flex flex-col gap-1.5">
          <h2 className="font-display text-[22px] font-bold">{text.title}</h2>
          <p className="text-sm text-muted">{text.body}</p>
        </div>
        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="rounded-xl border border-line bg-surface px-[18px] py-[11px] text-sm font-semibold hover:bg-app">{text.keep ?? "Keep it"}</button>
          <button className={cx("inline-flex items-center gap-[7px] rounded-xl px-[18px] py-[11px] text-sm font-semibold text-white hover:brightness-95", text.danger ? "bg-danger" : "bg-ink")}>{text.confirm}</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

/** A button that asks first, in our own window. For things that are hard to undo. */
export function ConfirmButton({ text, action, id, fields, demo, icon, className, children }: {
  text: ConfirmText; action: (fd: FormData) => Promise<void>; id: string; fields?: Record<string, string>; demo?: boolean; icon?: ReactNode; className?: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      <ConfirmWindow open={open} onClose={() => setOpen(false)} text={text} action={action} id={id} fields={fields} demo={demo} icon={icon} />
    </>
  );
}
