"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronDown, ChevronUp, List, Plus, Search } from "lucide-react";
import { createInvoice } from "@/app/dashboard/invoices/actions";
import { StatusPill } from "@/components/invoices/StatusPill";
import type { ShownStatus } from "@/lib/invoices";
import { cx } from "@/lib/utils";

export interface SwitchItem { id: string; number: string; client: string; amount: string; status: ShownStatus; href: string }

const GROUPS: { title: string; has: ShownStatus[] }[] = [
  { title: "Drafts", has: ["draft"] },
  { title: "Waiting to be paid", has: ["overdue", "sent"] },
  { title: "Paid", has: ["paid"] },
  { title: "Cancelled", has: ["cancelled"] },
];

/** The invoice number at the top of the editor and the invoice screen. Opens a list to jump to another one; the arrows step through it. */
export function InvoiceSwitcher({ current, items, demo }: { current: string; items: SwitchItem[]; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const here = items.find((i) => i.id === current);
  const idx = items.findIndex((i) => i.id === current);
  const prev = idx > 0 ? items[idx - 1] : null;
  const next = idx >= 0 && idx < items.length - 1 ? items[idx + 1] : null;

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? items.filter((i) => `${i.number} ${i.client}`.toLowerCase().includes(s)) : items;
  }, [items, q]);

  const step = "grid h-8 w-8 place-items-center text-ink hover:bg-subtle aria-disabled:pointer-events-none aria-disabled:opacity-30";

  return (
    <div ref={box} className="relative flex min-w-0 items-center gap-1.5">
      <Link href="/dashboard/invoices" aria-label="All invoices" className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-line hover:bg-subtle"><ArrowLeft size={16} /></Link>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox"
        className={cx("flex min-w-0 items-center gap-2 rounded-[10px] px-2.5 py-1.5", open ? "bg-subtle" : "hover:bg-subtle")}>
        <span className="shrink-0 font-display text-lg font-bold md:text-xl">{here?.number ?? "Invoice"}</span>
        {here?.client && <span className="hidden truncate text-sm font-medium text-muted sm:inline">{here.client}</span>}
        <ChevronDown size={16} className="shrink-0 text-muted" />
      </button>
      <span className="hidden shrink-0 overflow-hidden rounded-[10px] border border-line sm:flex">
        <Link href={prev?.href ?? "#"} aria-label="Previous invoice" aria-disabled={!prev} className={step}><ChevronUp size={15} /></Link>
        <Link href={next?.href ?? "#"} aria-label="Next invoice" aria-disabled={!next} className={step}><ChevronDown size={15} /></Link>
      </span>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-[min(400px,calc(100vw-32px))] rounded-2xl border border-line bg-surface p-2 shadow-2xl">
          <label className="flex items-center gap-2 rounded-[11px] bg-app px-3 py-2">
            <Search size={15} className="text-muted" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an invoice or a client"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
          </label>
          <div className="mt-1 max-h-[55dvh] overflow-y-auto" role="listbox">
            {shown.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted">Nothing matches.</p>}
            {GROUPS.map((g) => {
              const rows = shown.filter((i) => g.has.includes(i.status));
              if (!rows.length) return null;
              return (
                <div key={g.title}>
                  <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold text-muted">{g.title}</p>
                  {rows.map((i) => (
                    <Link key={i.id} href={i.href} onClick={() => setOpen(false)} role="option" aria-selected={i.id === current}
                      className={cx("flex items-center gap-2.5 rounded-[10px] px-2.5 py-2", i.id === current ? "bg-subtle" : "hover:bg-app")}>
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">{(i.client || "?").slice(0, 1).toUpperCase()}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{i.client || "No client yet"}</span>
                        <span className="block text-[11px] text-muted">{i.number}{i.id === current ? " · you are here" : ""}</span>
                      </span>
                      <span className="shrink-0 font-display text-[13px] font-bold">{i.amount}</span>
                      <StatusPill status={i.status} />
                      {i.id === current && <Check size={15} className="shrink-0" />}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
          <div className="mt-1 flex items-center border-t border-subtle pt-1">
            {demo ? (
              <span className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[13px] font-semibold text-accent"><Plus size={15} /> New invoice</span>
            ) : (
              <form action={createInvoice}>
                <button className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[13px] font-semibold text-accent hover:bg-accent-soft"><Plus size={15} /> New invoice</button>
              </form>
            )}
            <Link href="/dashboard/invoices" className="ml-auto inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[13px] font-semibold text-muted hover:text-ink"><List size={15} /> All invoices</Link>
          </div>
        </div>
      )}
    </div>
  );
}
