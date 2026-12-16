"use client";

import { whyFailed } from "@/lib/failed";
import { track as posthogTrack } from "@/lib/posthog";
import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { recordPayment } from "@/app/dashboard/invoices/actions";
import { CURRENCIES, type Currency } from "@/lib/currency";
import { cleanNumberText, typingNumber, money, niceDate, PAID_BY, round2, todayISO, type PaidBy } from "@/lib/invoices";
import { cx } from "@/lib/utils";
import { useModal } from "@/components/useModal";

export interface MarkPaidInfo { id: string; number: string; client: string; currency: Currency; left: number; /** what the client said they sent, and their reference: fill the boxes so the owner only checks */ claimAmount?: number | null; claimRef?: string }

/** Record money that landed. All of it marks the invoice paid; part of it keeps it open. */
export function MarkPaid({ info, onClose, demo }: { info: MarkPaidInfo; onClose: () => void; demo?: boolean }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  useModal(true, box, onClose);
  // the client said how much they sent (and a reference): start from that, and the owner checks it against the money
  const claimed = info.claimAmount && info.claimAmount > 0 && info.claimAmount < info.left ? info.claimAmount : null;
  const [amount, setAmount] = useState(String(claimed ?? info.left ?? ""));
  const [all, setAll] = useState(claimed === null);
  const [date, setDate] = useState(todayISO());
  const [by, setBy] = useState<PaidBy>("mobile_money");
  const [note, setNote] = useState(info.claimRef ? `Client’s reference: ${info.claimRef}` : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // one key per window: a double tap or a retry after a lost reply is saved once, even across two tabs
  const idem = useRef("");
  if (!idem.current) idem.current = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  const n = round2(Number(cleanNumberText(amount)));
  const full = n >= info.left;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(n > 0)) { setError("Enter how much came in."); return; }
    if (info.left > 0 && n > info.left) { setError(`That is more than the ${money(info.currency, info.left)} still owed. Check the amount.`); return; }
    if (demo) { onClose(); return; }
    setBusy(true); setError("");
    try {
      const r = await recordPayment({ invoice_id: info.id, amount: n, paid_on: date, method: by, note, idem_key: idem.current });
      if (!r.ok) { setError(r.error); setBusy(false); return; }
      posthogTrack("payment_recorded");
      router.refresh();
      onClose();
    } catch {
      setError(whyFailed("record that payment"));
      setBusy(false);
    }
  };

  const chip = (on: boolean) => cx("hit rounded-full px-3 py-2 text-xs font-semibold", on ? "bg-ink text-white" : "border border-line bg-surface hover:bg-subtle");

  return (
    <div ref={box} className="fixed inset-0 z-50 grid place-items-center !whitespace-normal p-4" role="dialog" aria-modal="true" aria-label={`Mark ${info.number} as paid`}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/35" />
      <form onSubmit={submit} className="relative max-h-[92dvh] w-full max-w-[600px] space-y-[18px] overflow-y-auto rounded-[22px] bg-surface p-6 shadow-2xl md:p-7">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[22px] font-bold">Mark {info.number} as paid</h2>
            <p className="mt-0.5 text-[13px] text-muted">{[info.client, money(info.currency, info.left)].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="hit rounded-[10px] bg-app p-2 hover:bg-subtle"><X size={16} /></button>
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-[13px] font-semibold">How much came in?</legend>
          <span className="flex items-center rounded-xl border border-line bg-surface px-3.5 py-3 text-sm focus-within:border-ink">
            <span className="mr-1 text-muted">{CURRENCIES[info.currency].symbol}</span>
            <input inputMode="decimal" value={amount} onChange={(e) => { setAmount(typingNumber(e.target.value)); setAll(false); setError(""); }}
              aria-label="Amount" className="min-w-0 flex-1 bg-transparent font-semibold outline-none" />
          </span>
          {info.left > 0 && Number(cleanNumberText(amount)) > info.left && (
            <p role="status" className="text-xs font-medium text-[#B54708]">That is more than the {money(info.currency, info.left)} still owed. Check the amount: it can&apos;t be saved as it is.</p>
          )}
          <div className="flex gap-2">
            <button type="button" className={chip(all)} onClick={() => { setAll(true); setAmount(String(info.left)); }}>All of it</button>
            <button type="button" className={chip(!all)} onClick={() => { setAll(false); setAmount(""); }}>Part of it</button>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold">When did it land?</legend>
          <div className="flex items-center gap-2">
            {/* reads "18 Nov 2026" (Figma F9); tapping it opens the calendar */}
            <span className="relative flex min-w-0 flex-1 items-center rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm focus-within:border-ink">
              {date ? niceDate(date) : "Pick a date"}
              <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} aria-label="Date"
                onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* opens by itself */ } }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            </span>
            <button type="button" className={chip(date === todayISO())} onClick={() => setDate(todayISO())}>Today</button>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold">How did they pay?</legend>
          <div className="flex flex-wrap gap-2">
            {PAID_BY.map((p) => <button key={p.value} type="button" className={chip(by === p.value)} onClick={() => setBy(p.value)}>{p.label}</button>)}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-2 block text-[13px] font-semibold">Note, just for you</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="MTN, reference 8841"
            className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm placeholder:text-muted/70 focus:border-ink" />
        </label>

        {error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{error}</p>}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <p className="min-w-[200px] flex-1 text-xs leading-relaxed text-muted max-sm:basis-full">Rink does not move money. Recording it keeps your totals right.</p>
          <button type="button" onClick={onClose} className="hit rounded-xl border border-line px-4 py-2.5 text-[13px] font-semibold hover:bg-subtle max-sm:min-h-11 max-sm:flex-1">Cancel</button>
          <button disabled={busy || (info.left > 0 && n > info.left)} className="hit inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-[13px] font-semibold text-white hover:brightness-95 disabled:opacity-60 max-sm:min-h-11 max-sm:flex-1">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {full ? "Mark as paid" : "Record payment"}
          </button>
        </div>
      </form>
    </div>
  );
}

/** A button that opens the Mark as paid box. Works inside server-rendered screens. */
export function MarkPaidButton({ info, className, children, demo, startOpen }: { info: MarkPaidInfo; className?: string; children: ReactNode; demo?: boolean; /** "Confirm payment" in a notification opens it straight away */ startOpen?: boolean }) {
  const [open, setOpen] = useState(!!startOpen);
  return (
    <>
      <button type="button" aria-label={`Mark ${info.number}${info.client ? ` for ${info.client}` : ""} as paid`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }} className={className}>{children}</button>
      {open && <MarkPaid info={info} demo={demo} onClose={() => setOpen(false)} />}
    </>
  );
}
