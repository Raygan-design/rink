"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { createInvoice, deleteClient } from "@/app/dashboard/invoices/actions";
import type { ClientStat } from "@/lib/invoice-summary";
import { cx } from "@/lib/utils";
import { ClientDot } from "@/components/invoices/ClientDot";

/** The ••• on each client: open, bill them, or remove them. */
function ClientMenu({ c, base, demo }: { c: ClientStat; base: string; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const item = "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left md:min-h-0 text-[13px] font-medium hover:bg-app";
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-label={`More for ${c.name}`} aria-expanded={open}
        className="hit grid h-7 w-7 place-items-center rounded-lg hover:bg-subtle"><MoreHorizontal size={17} /></button>
      {open && (
        <div className="absolute right-0 top-8 z-20 w-52 rounded-xl border border-line bg-surface p-1 shadow-lg">
          <Link href={`${base}/clients?c=${c.id}`} scroll={false} onClick={() => setOpen(false)} className={item}><ExternalLink size={15} className="text-muted" /> Open</Link>
          <form action={demo ? undefined : createInvoice}>
            <input type="hidden" name="client_id" value={c.id} />
            <button type={demo ? "button" : "submit"} className={item}><Plus size={15} className="text-muted" /> New invoice for them</button>
          </form>
          <form action={demo ? undefined : deleteClient} onSubmit={(e) => { if (!window.confirm(`Remove ${c.name}? Their invoices stay.`)) e.preventDefault(); }}>
            <input type="hidden" name="id" value={c.id} />
            <button type={demo ? "button" : "submit"} className={cx(item, "text-danger")}><Trash2 size={15} /> Remove client</button>
          </form>
        </div>
      )}
    </div>
  );
}

export function ClientsTable({ clients, selected, base, demo }: { clients: ClientStat[]; selected: string | null; base: string; demo?: boolean }) {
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
            className="min-h-11 w-full rounded-full border border-line bg-surface py-2 pl-9 pr-4 text-[13px] focus:border-ink md:min-h-0" />
        </label>
      </div>
      <div className="rounded-[20px] border border-line bg-surface">
        <div className="hidden grid-cols-[minmax(0,1fr)_70px_100px_100px_28px] gap-3 rounded-t-[20px] bg-app px-[18px] py-3 text-xs font-medium text-muted md:grid">
          <span>Client</span><span>Invoices</span><span>Paid all time</span><span>Still waiting</span><span />
        </div>
        {shown.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">No clients match.</p>}
        <ul>
          {shown.map((c, i) => (
            <li key={c.id} className={cx("relative has-[[aria-expanded=true]]:z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_70px_100px_100px_28px] md:px-[18px] md:py-3",
              i > 0 && "border-t border-line", i === shown.length - 1 && "rounded-b-[20px]", i === 0 && "max-md:rounded-t-[20px]", c.id === selected ? "bg-app" : "row-tap")}>
              <Link href={`${base}/clients?c=${c.id}`} scroll={false} aria-label={`Open ${c.name}`} className="absolute inset-0" />
              <span className="pointer-events-none flex min-w-0 items-center gap-2.5">
                <ClientDot name={c.name} size={30} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{c.name}</span>
                  <span className="block truncate text-xs text-muted md:hidden">{c.invoices === 1 ? "1 invoice" : `${c.invoices} invoices`}{c.owes !== "—" ? ` · owes ${c.owes}` : ""}</span>
                </span>
              </span>
              <span className="pointer-events-none hidden text-[13px] md:block">{c.invoices}</span>
              <span className="pointer-events-none text-right font-display text-sm font-bold md:text-left">{c.paid}</span>
              <span className={cx("pointer-events-none hidden text-[13px] md:block", c.owes === "—" ? "text-muted" : c.late ? "font-semibold text-danger" : "font-semibold")}>{c.owes}</span>
              <span className="relative z-10 hidden md:block"><ClientMenu c={c} base={base} demo={demo} /></span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
