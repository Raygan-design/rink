"use client";

import { useState } from "react";
import { Download, Mail, MessageCircle, X } from "lucide-react";
import { markSent } from "@/app/dashboard/invoices/actions";
import { CopyButton } from "@/components/CopyButton";
import { cx } from "@/lib/utils";

export interface SendInfo {
  id: string;
  number: string;
  url: string;
  total: string;
  due: string;
  status: string;
  ownerName: string;
  client: { name: string; email: string; phone: string } | null;
  /** things to fix first, in plain words */
  warnings: string[];
}

/** Send the invoice link: copy it, WhatsApp, email or PDF. Sending marks a draft as sent unless that's switched off. */
export function SendSheet({ info, onClose, onSent, demo }: { info: SendInfo; onClose: () => void; onSent?: () => void; demo?: boolean }) {
  const draft = info.status === "draft";
  const [mark, setMark] = useState(draft);
  const [done, setDone] = useState(false);

  const sent = async () => {
    if (!mark || !draft || done || demo) return;
    setDone(true);
    const r = await markSent(info.id);
    if (r.ok) onSent?.();
  };

  const who = info.client?.name ? `Hi ${info.client.name}, h` : "H";
  const text = `${who}ere is invoice ${info.number} for ${info.total}${info.due ? `, ${info.due.toLowerCase()}` : ""}. You can see it and how to pay here: ${info.url}\n\nThank you,\n${info.ownerName}`;
  const digits = (info.client?.phone ?? "").replace(/\D/g, "");
  const wa = `https://wa.me/${digits.length >= 11 ? digits : ""}?text=${encodeURIComponent(text)}`;
  const mail = `mailto:${encodeURIComponent(info.client?.email ?? "")}?subject=${encodeURIComponent(`Invoice ${info.number} from ${info.ownerName}`)}&body=${encodeURIComponent(text)}`;
  const tile = "flex flex-1 flex-col items-center justify-center gap-2 rounded-[14px] px-3 py-4 text-[13px] font-semibold";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={`Send invoice ${info.number}`}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/35" />
      <div className="relative w-full max-w-[640px] space-y-[18px] rounded-[22px] bg-surface p-6 shadow-2xl md:p-7">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[22px] font-bold">Send invoice {info.number}</h2>
            <p className="mt-0.5 text-[13px] text-muted">{[info.client?.name, info.total, info.due].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-[10px] bg-app p-2 hover:bg-subtle"><X size={16} /></button>
        </div>

        {info.warnings.length > 0 && (
          <div className="rounded-xl bg-[#FFF4D6] px-4 py-3 text-[13px] text-[#7A5A00]">
            <p className="font-semibold">Before you send it</p>
            <ul className="mt-1 list-disc pl-5">{info.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        )}

        <div className="flex items-center gap-2.5 rounded-[13px] bg-app py-2 pl-3.5 pr-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{info.url.replace(/^https?:\/\//, "")}</span>
          <span onClick={sent}><CopyButton text={info.url} label="Copy link" className="inline-flex items-center gap-1.5 rounded-[11px] bg-ink px-3.5 py-2 text-white" /></span>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <a href={wa} target="_blank" rel="noopener noreferrer" onClick={sent} className={cx(tile, "bg-[#25D366] text-white hover:brightness-95")}><MessageCircle size={20} /> WhatsApp</a>
          <a href={mail} onClick={sent} className={cx(tile, "border border-line bg-surface hover:bg-subtle")}><Mail size={20} /> Email</a>
          <a href={`${info.url}?print=1`} target="_blank" rel="noopener noreferrer" onClick={sent} className={cx(tile, "border border-line bg-surface hover:bg-subtle")}><Download size={20} /> Download PDF</a>
        </div>

        {draft && (
          <label className="flex cursor-pointer items-center gap-3 rounded-[13px] bg-app px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold">Mark it as sent</span>
              <span className="block text-[11px] text-muted">It leaves Drafts and starts counting down to the due date.</span>
            </span>
            <Toggle on={mark} onChange={setMark} label="Mark it as sent" />
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-xs text-muted">Your client does not need an account. The link shows the invoice and how to pay you.</p>
          <button type="button" onClick={() => { sent(); onClose(); }} className="rounded-xl border border-line px-4 py-2.5 text-[13px] font-semibold hover:bg-subtle">Done</button>
        </div>
      </div>
    </div>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={(e) => { e.preventDefault(); onChange(!on); }}
      className={cx("relative h-5 w-[34px] shrink-0 rounded-full transition disabled:opacity-40", on ? "bg-ok" : "bg-line")}>
      <i className={cx("absolute top-0.5 block h-4 w-4 rounded-full bg-white shadow-sm transition-all", on ? "left-4" : "left-0.5")} />
    </button>
  );
}
