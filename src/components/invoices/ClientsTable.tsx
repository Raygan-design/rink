"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { FloatingMenu } from "@/components/FloatingMenu";
import { deleteClient } from "@/app/dashboard/invoices/actions";
import type { ClientStat } from "@/lib/invoice-summary";
import { cx } from "@/lib/utils";
import { TemplateWindow } from "@/components/invoices/ChooseTemplate";
import { ClientDot } from "@/components/invoices/ClientDot";
import { ConfirmWindow } from "@/components/invoices/ConfirmButton";

/** The ••• on each client: open, bill them, or remove them. */
function ClientMenu({ c, base, demo }: { c: ClientStat; base: string; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const box = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  const item = "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left md:min-h-0 text-[13px] font-medium hover:bg-app";
  return (
    <div className="relative">
      <button ref={box} type="button" onClick={() => setOpen(!open)} aria-label={`More for ${c.name}`} aria-expanded={open}
        className="hit grid h-11 w-11 place-items-center rounded-lg hover:bg-subtle max-md:-mr-3 md:h-7 md:w-7"><MoreHorizontal size={17} /></button>
      <FloatingMenu anchorRef={box} open={open} onClose={closeMenu} width={208}>
        <div>
          <Link href={`${base}/clients?c=${c.id}`} scroll={false} onClick={() => setOpen(false)} className={item}><ExternalLink size={15} className="text-muted" /> Open</Link>
          <button type="button" onClick={() => { setOpen(false); setPicking(true); }} className={item}><Plus size={15} className="text-muted" /> New invoice for them</button>
          <button type="button" onClick={() => { setOpen(false); setRemoving(true); }} className={cx(item, "text-danger")}><Trash2 size={15} /> Remove client</button>
        </div>
      </FloatingMenu>
      <ConfirmWindow open={removing} onClose={() => setRemoving(false)} action={deleteClient} id={c.id} demo={demo} icon={<Trash2 size={20} />}
        text={{ title: `Remove ${c.name}?`, body: "Their invoices stay. Sent ones keep the name, email and phone they went out with. Drafts go back to “No client yet”.", confirm: "Remove client", keep: "Keep client", danger: true }} />
      {picking && <TemplateWindow clientId={c.id} demo={demo} onClose={() => setPicking(false)} />}
    </div>
  );
}

const PAGE_SIZE = 50;

export function ClientsTable({ clients, selected, base, demo }: { clients: ClientStat[]; selected: string | null; base: string; demo?: boolean }) {
  const [q, setQ] = useState("");
  const matching = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? clients.filter((c) => `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(s)) : clients;
  }, [clients, q]);
  // 50 at a time; "Show more" adds 50
  const [limit, setLimit] = useState(PAGE_SIZE);
  useEffect(() => { setLimit(PAGE_SIZE); }, [q, clients]);
  // the client being looked at always stays in the list, however far down it is
  const shown = useMemo(() => {
    const head = matching.slice(0, limit);
    const open = selected ? matching.find((c) => c.id === selected) : null;
    return open && !head.includes(open) ? [...head, open] : head;
  }, [matching, limit, selected]);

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
        <div className="hidden grid-cols-[minmax(0,1fr)_70px_100px_100px_28px] gap-3 rounded-t-[20px] bg-app px-[18px] py-3 text-xs font-medium text-muted md:grid lg:max-xl:grid-cols-[minmax(0,1fr)_100px_28px]">
          <span>Client</span><span className="lg:max-xl:hidden">Invoices</span><span>Paid all time</span><span className="lg:max-xl:hidden">Still waiting</span><span />
        </div>
        {matching.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">No clients match.</p>}
        <ul>
          {shown.map((c, i) => {
            // two currencies ("GH₵1,200 + ₦40,000") are long: on a phone they get their own line so the name is never squeezed
            const stack = c.paid.includes(" + ") || c.owes.includes(" + ");
            return (
            <li key={c.id} className={cx("relative has-[[aria-expanded=true]]:z-30 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_70px_100px_100px_28px] md:px-[18px] md:py-3 lg:max-xl:grid-cols-[minmax(0,1fr)_100px_28px]",
              i > 0 && "border-t border-line", i === shown.length - 1 && "rounded-b-[20px]", i === 0 && "max-md:rounded-t-[20px]", c.id === selected ? "bg-app" : "row-tap")}>
              <Link href={`${base}/clients?c=${c.id}`} scroll={false} aria-label={`Open ${c.name}`} className="absolute inset-0" />
              <span className="pointer-events-none flex min-w-0 items-center gap-2.5">
                <ClientDot name={c.name} size={30} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{c.name}</span>
                  <span className="block text-xs text-muted md:hidden lg:max-xl:block lg:max-xl:truncate">{c.invoices === 1 ? "1 invoice" : `${c.invoices} invoices`}{c.owes !== "—" ? ` · owes ${c.owes}` : ""}</span>
                </span>
              </span>
              <span className="pointer-events-none hidden text-[13px] md:block lg:max-xl:hidden">{c.invoices}</span>
              <span className={cx("pointer-events-none font-display text-sm font-bold md:text-left", stack ? "max-md:col-span-3 max-md:row-start-2 max-md:pl-[40px] max-md:text-left" : "text-right")}>{stack && <span className="mr-1.5 text-xs font-normal text-muted md:hidden">Paid</span>}{c.paid}</span>
              <span className={cx("pointer-events-none hidden text-[13px] md:block", c.owes === "—" ? "text-muted" : c.late ? "font-semibold text-danger" : "font-semibold", "lg:max-xl:hidden")}>{c.owes}</span>
              <span className={cx("relative z-10", stack && "max-md:col-start-3 max-md:row-start-1")}><ClientMenu c={c} base={base} demo={demo} /></span>
            </li>
            );
          })}
        </ul>
        {matching.length > shown.length && (
          <div className="border-t border-line px-4 py-3 text-center">
            <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)} className="min-h-11 rounded-xl border border-line bg-surface px-5 text-[13px] font-semibold hover:bg-app">
              Show more <span className="font-normal text-muted">({shown.length.toLocaleString("en-GB")} of {matching.length.toLocaleString("en-GB")})</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
