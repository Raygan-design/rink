"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BellRing, Check, ChevronRight, Search } from "lucide-react";
import { MarkPaidButton } from "@/components/invoices/MarkPaid";
import { StatusPill } from "@/components/invoices/StatusPill";
import type { InvoiceListRow } from "@/lib/invoice-summary";
import type { ShownStatus } from "@/lib/invoices";
import { cx } from "@/lib/utils";

type Filter = "all" | ShownStatus;
const FILTERS: [Filter, string][] = [["all", "All"], ["draft", "Drafts"], ["sent", "Sent"], ["overdue", "Overdue"], ["paid", "Paid"], ["cancelled", "Cancelled"]];

export function InvoicesTable({ rows, demo }: { rows: InvoiceListRow[]; demo?: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const count = (f: Filter) => (f === "all" ? rows.filter((r) => r.status !== "cancelled").length : rows.filter((r) => r.status === f).length);
  const shown = useMemo(() => rows.filter((r) =>
    (filter === "all" ? r.status !== "cancelled" : r.status === filter) &&
    (!q.trim() || `${r.number} ${r.client} ${r.what}`.toLowerCase().includes(q.trim().toLowerCase()))), [rows, filter, q]);
  const total = rows.filter((r) => r.status !== "cancelled").length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {FILTERS.filter(([f]) => f === "all" || count(f) > 0 || f === "draft" || f === "sent" || f === "paid").map(([f, label]) => (
          <button key={f} type="button" onClick={() => setFilter(f)}
            className={cx("rounded-full border px-3.5 py-2 text-[13px] font-semibold", filter === f ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
            {label} <span className={filter === f ? "text-white/60" : "text-muted"}>{count(f)}</span>
          </button>
        ))}
        <label className="relative ml-auto w-full sm:w-60">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or number" aria-label="Search invoices"
            className="w-full rounded-full border border-line bg-surface py-2 pl-9 pr-4 text-[13px] focus:border-ink" />
        </label>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
        <div className="hidden grid-cols-[minmax(0,1fr)_104px_124px_118px] gap-3 border-b border-line bg-app px-5 py-3 text-xs font-medium text-muted lg:grid">
          <span>Invoice</span><span>Amount</span><span>Status</span><span />
        </div>
        {shown.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">{rows.length ? "No invoices match." : "No invoices yet."}</p>}
        <ul className="divide-y divide-line">
          {shown.map((r) => (
            <li key={r.id} className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3.5 hover:bg-app lg:grid-cols-[minmax(0,1fr)_104px_124px_118px] lg:px-5">
              <Link href={r.href} aria-label={`Open ${r.number}`} className="absolute inset-0" />
              <div className="pointer-events-none flex min-w-0 items-center gap-3">
                <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-ink font-display text-sm font-bold text-white">{(r.client || "?").slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{r.client || "No client yet"}</span>
                  <span className="block truncate text-xs text-muted">{r.number} · {r.what}</span>
                </span>
              </div>
              <p className="pointer-events-none text-right font-display text-[15px] font-bold lg:text-left">{r.amount}</p>
              <span className="pointer-events-none flex items-center gap-2 lg:flex-col lg:items-start lg:gap-1">
                <StatusPill status={r.status} />
                <span className={cx("text-xs lg:text-[11px]", r.status === "overdue" ? "font-semibold text-danger" : "text-muted")}>{r.due}</span>
              </span>
              <div className="relative z-10 flex items-center justify-end gap-1.5">
                {r.saysPaid && <span title="Your client says they have paid" aria-label="Your client says they have paid" className="inline-flex items-center gap-1 rounded-full bg-ok-soft px-2 py-1 text-[11px] font-semibold text-ok"><BellRing size={12} /><span className="lg:hidden">Says paid</span></span>}
                {r.left > 0 && (
                  <MarkPaidButton demo={demo} info={{ id: r.id, number: r.number, client: r.client, currency: r.currency, left: r.left }}
                    className="inline-flex items-center gap-1 rounded-[9px] bg-subtle px-2.5 py-1.5 text-xs font-semibold hover:bg-line">
                    <Check size={13} strokeWidth={2.6} /> Mark paid
                  </MarkPaidButton>
                )}
                <ChevronRight size={16} className="pointer-events-none hidden text-muted lg:block" />
              </div>
            </li>
          ))}
        </ul>
        {total > 0 && <p className="border-t border-line bg-app px-5 py-3 text-xs text-muted">{total === 1 ? "1 invoice" : `${total} invoices`}</p>}
      </div>
    </div>
  );
}
