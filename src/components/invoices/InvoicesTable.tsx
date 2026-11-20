"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Ban, Check, CheckSquare, Copy, ExternalLink, MoreHorizontal, Pencil, Search, Trash2, X } from "lucide-react";
import { cancelInvoice, duplicateInvoice } from "@/app/dashboard/invoices/actions";
import { DeleteInvoice } from "@/components/invoices/DeleteInvoice";
import { DeleteMany } from "@/components/invoices/DeleteMany";
import { ClientDot } from "@/components/invoices/ClientDot";
import { MarkPaidButton } from "@/components/invoices/MarkPaid";
import { StatusPill } from "@/components/invoices/StatusPill";
import type { Currency } from "@/lib/currency";
import type { InvoiceListRow } from "@/lib/invoice-summary";
import { money, type ShownStatus } from "@/lib/invoices";
import { cx } from "@/lib/utils";

type Filter = "all" | ShownStatus;
const FILTERS: [Filter, string][] = [["all", "All"], ["draft", "Drafts"], ["sent", "Sent"], ["paid", "Paid"], ["overdue", "Overdue"], ["cancelled", "Cancelled"]];
/** Invoice, Amount, Due, Status, buttons (Figma F2). */
const COLS = "lg:grid-cols-[minmax(0,1fr)_112px_136px_96px_150px]";

/** The ••• on each row: open, change, copy or remove it. */
function RowMenu({ r, base, demo }: { r: InvoiceListRow; base: string; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const item = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium hover:bg-app";
  const act = (action: (fd: FormData) => Promise<void>, children: ReactNode, ask?: string, danger?: boolean) => (
    <form action={demo ? undefined : action} onSubmit={(e) => { if (ask && !window.confirm(ask)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={r.id} />
      <button type={demo ? "button" : "submit"} className={cx(item, danger && "text-danger")}>{children}</button>
    </form>
  );
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-label={`More for ${r.number}`} aria-expanded={open}
        className="grid h-7 w-7 place-items-center rounded-lg text-ink hover:bg-subtle"><MoreHorizontal size={17} /></button>
      <DeleteInvoice open={del} onClose={() => setDel(false)} id={r.id} number={r.number} client={r.client || undefined} demo={demo}
        paidLabel={r.paid > 0 ? money(r.currency, r.paid) : undefined} />
      {open && (
        <div className="absolute right-0 top-8 z-20 w-48 rounded-xl border border-line bg-surface p-1 shadow-lg">
          <Link href={r.href} className={item}><ExternalLink size={15} className="text-muted" /> Open</Link>
          {r.status !== "cancelled" && <Link href={`${base}/${r.id}/edit`} className={item}><Pencil size={15} className="text-muted" /> Edit</Link>}
          {act(duplicateInvoice, <><Copy size={15} className="text-muted" /> Make a copy</>)}
          {(r.status === "sent" || r.status === "overdue") && act(cancelInvoice, <><Ban size={15} /> Cancel invoice</>, `Cancel ${r.number}? Your client will see it is cancelled.`, true)}
          {(r.status === "draft" || r.status === "cancelled") && (
            <button type="button" onClick={() => { setOpen(false); setDel(true); }} className={cx(item, "text-danger")}>
              <Trash2 size={15} /> {r.status === "draft" ? "Delete draft" : "Delete invoice"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function InvoicesTable({ rows, currency, base, demo, allTime = 0, back }: {
  rows: InvoiceListRow[]; currency: Currency; base: string; demo?: boolean;
  /** paid all time, for "your totals go down" when deleting several */
  allTime?: number;
  /** where to come back to after deleting several (keeps the period) */
  back?: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  // ticking several to delete them (Figma F2 · Invoices · selecting)
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState(false);
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const stopSelecting = () => { setSelecting(false); setPicked(new Set()); setAsking(false); };
  const count = (f: Filter) => (f === "all" ? rows.filter((r) => r.status !== "cancelled").length : rows.filter((r) => r.status === f).length);
  const shown = useMemo(() => rows.filter((r) =>
    (filter === "all" ? r.status !== "cancelled" : r.status === filter) &&
    (!q.trim() || `${r.number} ${r.client} ${r.what}`.toLowerCase().includes(q.trim().toLowerCase()))), [rows, filter, q]);
  const same = shown.filter((r) => r.currency === currency);
  const collected = same.reduce((s, r) => s + r.paid, 0);
  const out = same.reduce((s, r) => s + r.left, 0);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
        {/* on a phone the chips are one row you can swipe */}
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {FILTERS.filter(([f]) => f !== "cancelled" || count(f) > 0).map(([f, label]) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={cx("inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px]", filter === f ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
            <span className="font-semibold">{label}</span><span className={filter === f ? "text-white" : "text-muted"}>{count(f)}</span>
          </button>
        ))}
        <button type="button" onClick={() => (selecting ? stopSelecting() : setSelecting(true))} aria-pressed={selecting}
          className={cx("inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold sm:hidden", selecting ? "border-ink bg-ink text-white" : "border-line bg-surface")}>
          {selecting ? <><X size={14} /> Done</> : <><CheckSquare size={14} /> Select</>}
        </button>
        </div>
        <button type="button" onClick={() => (selecting ? stopSelecting() : setSelecting(true))} aria-pressed={selecting}
          className={cx("hidden h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold sm:order-last sm:inline-flex", selecting ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
          {selecting ? <><X size={14} /> Done</> : <><CheckSquare size={14} /> Select</>}
        </button>
        <label className="relative w-full sm:ml-auto sm:w-[217px]">
          <Search size={15} className="pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or number" aria-label="Search invoices"
            className="h-[34px] w-full rounded-full border border-line bg-surface pl-9 pr-3.5 text-[13px] placeholder:text-muted focus:border-ink" />
        </label>
      </div>

      <div className="rounded-[20px] border border-line bg-surface">
        <div className={cx("hidden h-[38px] items-center gap-3 rounded-t-[20px] bg-app px-[18px] text-xs font-medium text-muted lg:grid", COLS)}>
          {selecting
            ? <label className="flex cursor-pointer items-center gap-2.5"><input type="checkbox" aria-label="Select all shown" className="h-4 w-4 accent-ink"
                checked={shown.length > 0 && shown.every((r) => picked.has(r.id))}
                onChange={(e) => setPicked(e.target.checked ? new Set(shown.map((r) => r.id)) : new Set())} /> Invoice</label>
            : <span>Invoice</span>}
          <span>Amount</span><span>Due</span><span>Status</span><span />
        </div>
        {shown.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">{rows.length ? "No invoices match." : "No invoices in this period. Pick another month, or All time."}</p>}
        <ul>
          {shown.map((r, i) => (
            <li key={r.id} className={cx("group relative has-[[aria-expanded=true]]:z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3.5 row-tap lg:min-h-16 lg:px-[18px] lg:py-[15px]", COLS, i > 0 && "border-t border-line", i === 0 && "max-lg:rounded-t-[20px]")}>
              {selecting
                ? <button type="button" onClick={() => toggle(r.id)} aria-pressed={picked.has(r.id)} aria-label={`Select ${r.number}`} className="absolute inset-0" />
                : <Link href={r.href} aria-label={`Open ${r.number}`} className="absolute inset-0" />}
              <div className="pointer-events-none flex min-w-0 items-center gap-2.5">
                {selecting && (
                  <span className={cx("grid h-5 w-5 shrink-0 place-items-center rounded-md border-2", picked.has(r.id) ? "border-ink bg-ink text-white" : "border-line bg-surface")}>
                    {picked.has(r.id) && <Check size={13} strokeWidth={3} />}
                  </span>
                )}
                <ClientDot name={r.client} size={34} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{r.client || "No client yet"}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{r.number} · {r.what}</span>
                </span>
              </div>
              <p className="pointer-events-none text-right font-display text-[15px] font-bold lg:text-left">{r.amount}</p>
              <span className={cx("pointer-events-none hidden text-xs lg:block", r.status === "overdue" ? "font-semibold text-danger" : "text-muted")}>{r.due}</span>
              <span className="pointer-events-none flex items-center gap-2">
                <StatusPill status={r.status} />
                <span className={cx("text-xs lg:hidden", r.status === "overdue" ? "font-semibold text-danger" : "text-muted")}>{r.due}</span>
              </span>
              <div className={cx("relative z-10 flex items-center justify-end gap-2.5", selecting && "invisible")}>
                {r.left > 0 && (
                  <MarkPaidButton demo={demo} info={{ id: r.id, number: r.number, client: r.client, currency: r.currency, left: r.left }}
                    className="inline-flex shrink-0 items-center gap-[5px] whitespace-nowrap rounded-[9px] bg-subtle px-2.5 py-1.5 text-xs font-semibold leading-[15px] hover:bg-line">
                    <Check size={13} strokeWidth={2.6} /> Mark paid
                  </MarkPaidButton>
                )}
                <RowMenu r={r} base={base} demo={demo} />
              </div>
            </li>
          ))}
        </ul>
        {selecting && (
          // the selection bar: above the tab bar on a phone, floating at the bottom on a computer
          <div className="fixed left-1/2 z-40 flex w-[min(560px,calc(100vw-24px))] -translate-x-1/2 items-center gap-2 rounded-2xl bg-ink p-2 pl-4 text-white shadow-2xl"
            style={{ bottom: "calc(var(--tabbar-h, 0px) + 12px)" }}>
            <span className="whitespace-nowrap text-sm font-semibold">{picked.size} selected</span>
            <button type="button" onClick={() => setPicked(new Set(shown.map((r) => r.id)))} className="min-h-10 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-semibold text-white/80 hover:bg-white/10">Select all {shown.length}</button>
            <span className="flex-1" />
            <button type="button" onClick={() => setPicked(new Set())} disabled={!picked.size} className="min-h-10 rounded-lg px-2.5 text-[13px] font-semibold text-white/80 hover:bg-white/10 disabled:opacity-40">Clear</button>
            <button type="button" disabled={!picked.size} onClick={() => setAsking(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-danger px-3.5 text-[13px] font-semibold disabled:opacity-40"><Trash2 size={15} /> Delete</button>
          </div>
        )}
        {asking && (
          <DeleteMany rows={rows.filter((r) => picked.has(r.id))} currency={currency} allTime={allTime} back={back ?? base} demo={demo}
            onClose={() => setAsking(false)} onDone={stopSelecting} />
        )}
        {shown.length > 0 && (
          <p className="flex h-11 items-center rounded-b-[20px] border-t border-line bg-app px-[18px] text-xs text-muted">
            {shown.length === 1 ? "1 invoice" : `${shown.length} invoices`} · {money(currency, collected)} collected, {money(currency, out)} still out
          </p>
        )}
      </div>
    </div>
  );
}
