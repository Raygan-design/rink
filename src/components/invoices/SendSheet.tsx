"use client";

import { whyFailed } from "@/lib/failed";
import { track as posthogTrack } from "@/lib/posthog";
import { useRef, useState } from "react";
import { Download, Mail, MessageCircle, X } from "lucide-react";
import { markSent } from "@/app/dashboard/invoices/actions";
import { CopyButton } from "@/components/CopyButton";
import { cx } from "@/lib/utils";
import { useModal } from "@/components/useModal";
import { midSentence, whatsappDigits } from "@/lib/invoices";
import { SEND_TO_DOWNLOAD } from "@/lib/plan-copy";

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
  /** what the owner calls it ("Invoice", "Quote"); missing means "Invoice" */
  docWord?: string;
  /** "GHS", "NGN"…: gives a local phone number its country code */
  currency?: string;
}

/** Send the invoice link: copy it, WhatsApp, email or PDF. With “Mark it as sent” on, using any option or closing this marks a draft as sent. */
export function SendSheet({ info, onClose, onSent, demo }: { info: SendInfo; onClose: () => void; onSent?: () => void; demo?: boolean }) {
  const draft = info.status === "draft";
  const box = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  // with "Mark it as sent" on, closing the sheet counts as sending: nothing else to press
  const close = async () => { if (closing) return; setClosing(true); const ok = await sent(); setClosing(false); if (ok) onClose(); };
  useModal(true, box, () => { void close(); });
  const [mark, setMark] = useState(draft);
  const [done, setDone] = useState(false);
  const [sendError, setSendError] = useState("");
  const [retry, setRetry] = useState(true);

  const sent = async (): Promise<boolean> => {
    if (!mark || !draft || done || demo) return true;
    setDone(true); setSendError("");
    try {
      const r = await markSent(info.id);
      if (r.ok) { posthogTrack("invoice_sent"); onSent?.(); return true; }
      // the server said no (for example nothing to ask for yet): retrying cannot help, so switch the option off and let the sheet close
      else { setDone(false); setMark(false); setRetry(false); setSendError(`We couldn’t mark this invoice as sent. ${r.error ? `${r.error} ` : ""}It stays a draft, so your client can’t open the link yet.`); }
    } catch {
      setDone(false); setRetry(true); setSendError(whyFailed("mark this invoice as sent"));
    }
    return false;
  };
  // things to know about this client before sending (the other warnings come from the editor)
  const contact = [
    info.client && !info.client.phone?.trim() && "Your client has no phone number, so WhatsApp will ask you to pick who to send it to.",
    info.client && !info.client.email?.trim() && "Your client has no email, so your mail app will ask you who to send it to.",
  ].filter(Boolean) as string[];

  const doc = info.docWord?.trim() || "Invoice";
  const who = info.client?.name ? `Hi ${info.client.name}, h` : "H";
  const text = `${who}ere is ${doc.toLowerCase()} ${info.number} for ${info.total}${info.due ? `, ${midSentence(info.due)}` : ""}. You can see it and how to pay here: ${info.url}\n\nThank you,\n${info.ownerName}`;
  const wa = `https://wa.me/${whatsappDigits(info.client?.phone ?? "", info.currency)}?text=${encodeURIComponent(text)}`;
  const mail = `mailto:${encodeURIComponent(info.client?.email ?? "")}?subject=${encodeURIComponent(`${doc} ${info.number} from ${info.ownerName}`)}&body=${encodeURIComponent(text)}`;
  const tile = "flex flex-1 flex-col items-center justify-center gap-2 rounded-[14px] px-3 py-4 text-[13px] font-semibold";

  return (
    <div ref={box} className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={`Send ${doc.toLowerCase()} ${info.number}`}>
      <button type="button" aria-label="Close" onClick={() => { void close(); }} className="absolute inset-0 bg-ink/35" />
      <div className="relative max-h-[calc(100dvh-32px)] w-full max-w-[640px] space-y-[18px] overflow-y-auto overscroll-contain rounded-[22px] bg-surface p-6 shadow-2xl md:p-7">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[22px] font-bold">Send {doc.toLowerCase()} {info.number}</h2>
            <p className="mt-0.5 text-[13px] text-muted">{[info.client?.name, info.total, info.due].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" aria-label="Close" onClick={() => { void close(); }} className="hit rounded-[10px] bg-app p-2 hover:bg-subtle"><X size={16} /></button>
        </div>

        {draft && !mark && (
          <p role="status" className="rounded-xl bg-[#FFF4D6] px-4 py-3 text-[13px] font-medium text-[#7A5A00]">Until it is marked as sent, your client can&apos;t open this link. Switch on “Mark it as sent” below first.</p>
        )}
        {sendError && (
          <p role="alert" className="flex items-center gap-3 rounded-xl bg-[#FEF3F2] px-4 py-3 text-[13px] font-medium text-danger">
            <span className="min-w-0 flex-1">{sendError}</span>
            {retry && <button type="button" onClick={() => { void sent(); }} className="shrink-0 rounded-[10px] bg-danger px-3 py-1.5 text-xs font-semibold text-white">Try again</button>}
            {retry && <button type="button" onClick={onClose} className="shrink-0 rounded-[10px] border border-danger/40 px-3 py-1.5 text-xs font-semibold text-danger">Close anyway</button>}
          </p>
        )}

        {info.warnings.length + contact.length > 0 && (
          <div className="rounded-xl bg-[#FFF4D6] px-4 py-3 text-[13px] text-[#7A5A00]">
            <p className="font-semibold">Before you send it</p>
            <ul className="mt-1 list-disc pl-5">{[...info.warnings, ...contact].map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        )}

        <div className="flex items-center gap-2.5 rounded-[13px] bg-app py-2 pl-3.5 pr-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{info.url.replace(/^https?:\/\//, "")}</span>
          <span onClick={sent}><CopyButton text={info.url} label="Copy link" className="hit inline-flex items-center gap-1.5 rounded-[11px] bg-ink px-3.5 py-2 text-white" /></span>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <a href={wa} target="_blank" rel="noopener noreferrer" onClick={sent} className={cx(tile, "bg-[#25D366] text-white hover:brightness-95")}><MessageCircle size={20} /> WhatsApp</a>
          <a href={mail} onClick={sent} className={cx(tile, "border border-line bg-surface hover:bg-subtle")}><Mail size={20} /> Email</a>
          {/* a draft cannot be printed or saved as a PDF (its page shows the Draft stamp and the print box stays shut): send it first */}
          {draft
            ? <span aria-disabled="true" title={SEND_TO_DOWNLOAD} className={cx(tile, "cursor-not-allowed border border-line bg-surface opacity-50")}><Download size={20} /> Download PDF<span className="text-[11px] font-normal text-muted">After you send it</span></span>
            : <a href={`${info.url}?print=1`} target="_blank" rel="noopener noreferrer" className={cx(tile, "border border-line bg-surface hover:bg-subtle")}><Download size={20} /> Download PDF</a>}
        </div>

        {draft && (
          <label className="flex cursor-pointer items-center gap-3 rounded-[13px] bg-app px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold">Mark it as sent</span>
              <span className="block text-xs text-muted">It leaves Drafts and starts counting down to the due date.</span>
            </span>
            <Toggle on={mark} onChange={setMark} label="Mark it as sent" />
          </label>
        )}

        <p className="text-xs text-muted">Your client does not need an account. The link shows the invoice and how to pay you.</p>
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
