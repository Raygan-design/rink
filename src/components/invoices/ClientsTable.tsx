"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import type { ClientStat } from "@/lib/invoice-summary";
import { cx } from "@/lib/utils";

export function ClientsTable({ clients, selected, base }: { clients: ClientStat[]; selected: string | null; base: string }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? clients.filter((c) => `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(s)) : clients;
  }, [clients, q]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="text-[13px] font-semibold">{clients.length === 1 ? "1 client" : `${clients.length} clients`}</p>
        <label className="relative ml-auto w-full sm:w-56">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" aria-label="Search clients"
            className="w-full rounded-full border border-line bg-surface py-2 pl-9 pr-4 text-[13px] focus:border-ink" />
        </label>
      </div>
      <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
        <div className="hidden grid-cols-[minmax(0,1fr)_80px_130px_130px_24px] gap-3 border-b border-line bg-app px-5 py-3 text-xs font-medium text-muted md:grid">
          <span>Client</span><span>Invoices</span><span>Paid all time</span><span>Still owes</span><span />
        </div>
        {shown.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">No clients match.</p>}
        <ul className="divide-y divide-line">
          {shown.map((c) => (
            <li key={c.id}>
              <Link href={`${base}/clients?c=${c.id}`} scroll={false}
                className={cx("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_80px_130px_130px_24px] md:px-5",
                  c.id === selected ? "bg-app" : "hover:bg-app")}>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">{c.name.slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{c.name}</span>
                    <span className="block truncate text-[11px] text-muted md:hidden">{c.invoices === 1 ? "1 invoice" : `${c.invoices} invoices`}{c.owes !== "—" ? ` · owes ${c.owes}` : ""}</span>
                  </span>
                </span>
                <span className="hidden text-[13px] md:block">{c.invoices}</span>
                <span className="text-right font-display text-sm font-bold md:text-left">{c.paid}</span>
                <span className={cx("hidden text-[13px] md:block", c.owes === "—" ? "text-muted" : c.late ? "font-semibold text-danger" : "font-semibold")}>{c.owes}</span>
                <ChevronRight size={16} className="hidden text-muted md:block" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
