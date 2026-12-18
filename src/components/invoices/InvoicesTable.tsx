"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Ban, Check, CheckSquare, Copy, Link2, MoreHorizontal, Pencil, ReceiptText, RotateCcw, Search, Trash2, X } from "lucide-react";
import { FloatingMenu } from "@/components/FloatingMenu";
import { usePlanLock } from "@/components/plan/PlanLock";
import { cancelInvoice, duplicateInvoice, unsendInvoice } from "@/app/dashboard/invoices/actions";
import { DeleteInvoice } from "@/components/invoices/DeleteInvoice";
import { ConfirmWindow, type ConfirmText } from "@/components/invoices/ConfirmButton";
import { DeleteMany } from "@/components/invoices/DeleteMany";
import { EditInvoiceLink } from "@/components/invoices/EditInvoiceLink";
import { ClientDot } from "@/components/invoices/ClientDot";
import { MarkPaidButton } from "@/components/invoices/MarkPaid";
import { StatusPill } from "@/components/invoices/StatusPill";
import type { Currency } from "@/lib/currency";
import type { InvoiceListRow } from "@/lib/invoice-summary";
import { money, type ShownStatus } from "@/lib/invoices";
import { cx } from "@/lib/utils";
import { copyOrThrow } from "@/lib/copy";

type Filter = "all" | ShownStatus;
const FILTERS: [Filter, string][] = [["all", "All"], ["draft", "Drafts"], ["sent", "Sent"], ["part", "Part paid"], ["paid", "Paid"], ["overdue", "Overdue"], ["cancelled", "Cancelled"]];
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** Search finds a name, a number ("INV 0012" works too), the amount, or the status word. */
function matches(r: InvoiceListRow, q: string) {
  const hay = `${r.number} ${r.client} ${r.what} ${r.amount} ${r.status}`;
  return hay.toLowerCase().includes(q.trim().toLowerCase()) || squash(hay).includes(squash(q));
}
/** Invoice, Amount, Due, Status, buttons (Figma F2). */
const COLS = "lg:grid-cols-[minmax(0,1fr)_112px_136px_96px_150px]";

/** The ••• on each row: copy its link, change it, make a copy, cancel or remove it. Tapping the row opens it. */
function RowMenu({ r, base, demo }: { r: InvoiceListRow; base: string; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [copied, setCopied] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  const copy = async () => {
    if (!r.url) return;
    try { await copyOrThrow(r.url); setCopied(true); setTimeout(() => { setCopied(false); setOpen(false); }, 900); } catch { setOpen(false); }
  };
  const enforced = !!usePlanLock()?.enforced;
  const item = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium hover:bg-app max-md:min-h-11";
  // things that ask first open our own window (drawn outside the menu, so closing the menu doesn't lose it)
  const [asking, setAsking] = useState<{ action: (fd: FormData) => Promise<void>; text: ConfirmText; icon: ReactNode } | null>(null);
  const act = (action: (fd: FormData) => Promise<void>, children: ReactNode, ask?: ConfirmText, icon?: ReactNode) => ask ? (
    <button type="button" onClick={() => { setOpen(false); setAsking({ action, text: ask, icon }); }} className={cx(item, ask.danger && "text-danger")}>{children}</button>
  ) : (
    <form action={demo ? undefined : action}>
      <input type="hidden" name="id" value={r.id} />
      <button type={demo ? "button" : "submit"} className={item}>{children}</button>
    </form>
  );
  return (
    <div className="relative">
      <button ref={btn} type="button" onClick={() => setOpen(!open)} aria-label={`More for ${r.number}`} aria-expanded={open}
        className="hit grid h-7 w-7 place-items-center rounded-lg text-ink hover:bg-subtle"><MoreHorizontal size={17} /></button>
      {asking && <ConfirmWindow open onClose={() => setAsking(null)} action={asking.action} id={r.id} demo={demo} icon={asking.icon} text={asking.text} />}
      <DeleteInvoice open={del} onClose={() => setDel(false)} id={r.id} number={r.number} client={r.status !== "draft" ? r.client || undefined : undefined} demo={demo}
        paidLabel={r.paid > 0 ? money(r.currency, r.paid) : undefined} />
      <FloatingMenu anchorRef={btn} open={open} onClose={closeMenu} width={192}>
        <div>
          {/* the row itself opens the invoice; this copies the client's link (a draft has none yet) */}
          {r.url && <button type="button" onClick={copy} className={item}>{copied ? <Check size={15} className="text-ok-ink" /> : <Link2 size={15} className="text-muted" />} {copied ? "Copied" : "Copy link"}</button>}
          {r.status !== "cancelled" && <EditInvoiceLink href={`${base}/${r.id}/edit`} number={r.number} paid={r.status === "paid"} className={item}><Pencil size={15} className="text-muted" /> Edit</EditInvoiceLink>}
          {act(duplicateInvoice, <><Copy size={15} className="text-muted" /> Make a copy</>)}
          {/* "Back to draft" only while paid plans are off: once they are on, a sent invoice stays sent */}
          {!enforced && (r.status === "sent" || r.status === "overdue") && !(r.paid > 0) && act(unsendInvoice, <><RotateCcw size={15} className="text-muted" /> Back to draft</>, { title: `Take ${r.number} back to a draft?`, body: "Your client won't be able to open the link until you send it again. You can send it again whenever you like.", confirm: "Back to draft", keep: "Keep it sent" }, <RotateCcw size={20} />)}
          {(r.status === "sent" || r.status === "overdue") && !(r.paid > 0) && act(cancelInvoice, <><Ban size={15} /> Cancel invoice</>, { title: `Cancel ${r.number}?`, body: "Your client will see it was cancelled. You can open it again later.", confirm: "Cancel invoice", keep: "Keep it", danger: true }, <Ban size={20} />)}
          {(r.status === "draft" || r.status === "cancelled") && (
            <button type="button" onClick={() => { setOpen(false); setDel(true); }} className={cx(item, "text-danger")}>
              <Trash2 size={15} /> {r.status === "draft" ? "Delete draft" : "Delete invoice"}
            </button>
          )}
        </div>
      </FloatingMenu>
    </div>
  );
}

const PAGE_SIZE = 50;

export function InvoicesTable({ rows, currency, base, demo, allTime = 0, back, emptyTitle, emptyActions, fab }: {
  rows: InvoiceListRow[]; currency: Currency; base: string; demo?: boolean;
  /** paid all time, for "your totals go down" when deleting several */
  allTime?: number;
  /** where to come back to after deleting several (keeps the period) */
  back?: string;
  /** when the period has none: "No invoices in October", and its buttons */
  emptyTitle?: string;
  emptyActions?: ReactNode;
  /** phones: the floating New invoice button (hidden while ticking several) */
  fab?: ReactNode;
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
    (!q.trim() || matches(r, q))), [rows, filter, q]);
  // a long list shows 50 at a time; "Show more" adds 50 (the counts and totals still cover all of it)
  const [limit, setLimit] = useState(PAGE_SIZE);
  useEffect(() => { setLimit(PAGE_SIZE); }, [filter, q, rows]);
  const visible = shown.slice(0, limit);
  // every currency in the list gets its own totals, so money in naira is never counted as cedis (or left out)
  const totalsLine = (() => {
    const by = new Map<Currency, { paid: number; left: number }>();
    for (const r of shown) { const t = by.get(r.currency) ?? { paid: 0, left: 0 }; t.paid += r.paid; t.left += r.left; by.set(r.currency, t); }
    const order = [...by.keys()].sort((a, b) => (a === currency ? -1 : b === currency ? 1 : 0));
    return order.map((c) => `${money(c, by.get(c)!.paid)} collected, ${money(c, by.get(c)!.left)} still out`).join(" · ");
  })();
  // a change of filter or search must not leave unseen invoices ticked (Delete would take them too)
  useEffect(() => {
    const ids = new Set(shown.map((r) => r.id));
    setPicked((p) => { const n = new Set([...p].filter((x) => ids.has(x))); return n.size === p.size ? p : n; });
  }, [shown]);

  return (
    // the list is one card (Figma F2): a header with the title, search and Select,
    // the filter tabs in one line, then the rows
    <section className="flex min-w-0 flex-col rounded-[20px] border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-3.5 md:gap-x-2.5 md:px-[18px] md:pb-3 md:pt-4">
        {selecting && picked.size > 0 ? (
          // choosing several: the header turns into what you can do with them (computer)
          <div className="hidden min-w-0 flex-1 items-center gap-1.5 md:flex">
            <span className="text-[15px] font-semibold">{picked.size} selected</span>
            <button type="button" onClick={() => setPicked(new Set(shown.map((r) => r.id)))} className="rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-muted hover:bg-app hover:text-ink">Select all {shown.length}</button>
            <button type="button" onClick={() => setPicked(new Set())} className="rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-muted hover:bg-app hover:text-ink">Clear</button>
            <button type="button" onClick={() => setAsking(true)} className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-xl bg-danger px-3.5 text-[13px] font-semibold text-white hover:brightness-95"><Trash2 size={15} /> Delete {picked.size}</button>
          </div>
        ) : null}
        <div className={cx("min-w-0 flex-1 items-center gap-2", selecting && picked.size > 0 ? "flex md:hidden" : "flex")}>
          <h2 className="text-[15px] font-semibold">Invoices</h2>
          <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold text-muted">{count("all")}</span>
        </div>
        <label className="relative order-last w-full sm:order-none sm:w-[240px]">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or number" aria-label="Search invoices"
            className="h-11 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-[13px] placeholder:text-muted focus:border-ink md:h-[34px] md:rounded-full" />
        </label>
        <button type="button" onClick={() => (selecting ? stopSelecting() : setSelecting(true))} aria-pressed={selecting}
            className={cx("hit inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold md:h-[34px] md:gap-[7px] md:rounded-full md:pl-3 md:pr-3.5", selecting ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
            {selecting ? <><X size={14} /> Done</> : <><CheckSquare size={14} /> Select</>}
          </button>
      </div>
      {/* the filters: one line, swipe on a phone */}
      <div className="swipe-row gap-1.5 border-t border-line px-4 py-2.5 md:gap-2 md:border-t-0 md:px-[18px] md:pb-3.5 md:pt-0">
        {FILTERS.filter(([f]) => (f !== "cancelled" && f !== "part") || count(f) > 0).map(([f, label]) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={cx("hit inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] md:h-[34px] md:px-3.5", filter === f ? "bg-ink text-white" : "text-muted hover:bg-app hover:text-ink")}>
            <span className="font-semibold">{label}</span><span className={filter === f ? "text-white/70" : "text-muted"}>{count(f)}</span>
          </button>
        ))}
      </div>

      <div>
        <div className={cx("hidden h-[38px] items-center gap-3 border-t border-line bg-app px-[18px] text-xs font-medium text-muted lg:grid", COLS)}>
          {selecting
            ? <label className="flex cursor-pointer items-center gap-2.5"><input type="checkbox" aria-label="Select all shown" className="h-4 w-4 accent-ink"
                checked={shown.length > 0 && shown.every((r) => picked.has(r.id))}
                onChange={(e) => setPicked(e.target.checked ? new Set(shown.map((r) => r.id)) : new Set())} /> Invoice</label>
            : <span>Invoice</span>}
          <span>Amount</span><span>Due</span><span>Status</span><span />
        </div>
        {shown.length === 0 && (rows.length ? <p className="border-t border-line px-5 py-10 text-center text-sm text-muted">No invoices match. Only the period you picked above is searched.{q && <> <button type="button" onClick={() => setQ("")} className="font-semibold text-accent underline-offset-2 hover:underline">Clear the search</button></>}</p> : (
          // nothing in this period (Figma F2 · empty month)
          <div className="flex flex-col items-center gap-2 border-t border-line px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent"><ReceiptText size={22} /></span>
            <p className="text-sm font-semibold">{emptyTitle ?? "No invoices here yet"}</p>
            <p className="max-w-[300px] text-xs text-muted">Make one, or look at another period.</p>
            {emptyActions && <div className="mt-2 flex flex-wrap justify-center gap-2">{emptyActions}</div>}
          </div>
        ))}
        <ul>
          {visible.map((r, i) => (
            <li key={r.id} className={cx("group relative has-[[aria-expanded=true]]:z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3.5 row-tap lg:min-h-16 lg:px-[18px] lg:py-3.5", COLS, "border-t border-line")}>
              {selecting
                ? <button type="button" onClick={() => toggle(r.id)} aria-pressed={picked.has(r.id)} aria-label={`Select ${r.number}`} className="absolute inset-0" />
                : <Link href={r.href} aria-label={`Open ${r.number}${r.client ? `, ${r.client}` : ""}, ${r.amount}`} className="absolute inset-0" />}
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
              <p className="pointer-events-none whitespace-nowrap text-right font-display text-[15px] font-bold lg:text-left">{r.amount}</p>
              <span className={cx("pointer-events-none hidden text-xs lg:block", r.status === "overdue" ? "font-semibold text-danger" : "text-muted")}>{r.due}</span>
              <span className="pointer-events-none flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <StatusPill status={r.status} />
                <span className={cx("text-xs lg:hidden", r.status === "overdue" ? "font-semibold text-danger" : "text-muted")}>{r.due}</span>
              </span>
              <div className={cx("relative z-10 flex items-center justify-end gap-2.5", selecting && "invisible")}>
                {r.left > 0 && (
                  <MarkPaidButton demo={demo} info={{ id: r.id, number: r.number, client: r.client, currency: r.currency, left: r.left }}
                    className="hit inline-flex shrink-0 items-center gap-[5px] whitespace-nowrap rounded-[9px] bg-subtle px-2.5 py-1.5 text-xs font-semibold leading-[15px] hover:bg-line">
                    <Check size={13} strokeWidth={2.6} /> Mark paid
                  </MarkPaidButton>
                )}
                <RowMenu r={r} base={base} demo={demo} />
              </div>
            </li>
          ))}
        </ul>
        {shown.length > visible.length && (
          <div className="border-t border-line px-4 py-3 text-center">
            <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)}
              className="min-h-11 rounded-xl border border-line bg-surface px-5 text-[13px] font-semibold hover:bg-app">
              Show more <span className="font-normal text-muted">({visible.length.toLocaleString("en-GB")} of {shown.length.toLocaleString("en-GB")})</span>
            </button>
          </div>
        )}
        {selecting && (
          // phones: the selection bar sits above the tab bar (a computer uses the card's header)
          <div className="fixed left-1/2 z-40 flex md:hidden w-[min(560px,calc(100vw-24px))] -translate-x-1/2 items-center gap-2 rounded-2xl bg-ink p-2 pl-4 text-white shadow-2xl"
            style={{ bottom: "calc(var(--tabbar-h, 0px) + 12px)" }}>
            <span className="min-w-0 truncate whitespace-nowrap text-sm font-semibold">{picked.size} selected</span>
            <button type="button" onClick={() => setPicked(new Set(shown.map((r) => r.id)))} className="min-h-10 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-semibold text-white/80 hover:bg-white/10"><span className="max-[359px]:hidden">Select all</span><span className="min-[360px]:hidden">All</span> {shown.length}</button>
            <span className="flex-1" />
            <button type="button" onClick={() => setPicked(new Set())} disabled={!picked.size} className="min-h-10 rounded-lg px-2.5 text-[13px] font-semibold text-white/80 hover:bg-white/10 disabled:opacity-40">Clear</button>
            <button type="button" disabled={!picked.size} onClick={() => setAsking(true)}
              aria-label="Delete" className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-danger px-3.5 text-[13px] font-semibold disabled:opacity-40 max-[359px]:w-10 max-[359px]:px-0"><Trash2 size={15} aria-hidden /> <span className="max-[359px]:sr-only">Delete</span></button>
          </div>
        )}
        {fab && !selecting && (
          <>
            <div aria-hidden className="h-16 md:hidden" />
            <div className="fixed right-4 z-30 md:hidden [&_a]:h-12 [&_a]:rounded-full [&_a]:px-5 [&_button]:h-12 [&_button]:rounded-full [&_button]:px-5"
              style={{ bottom: "calc(var(--tabbar-h, 76px) + 12px)" }}>{fab}</div>
          </>
        )}
        {asking && (
          <DeleteMany rows={rows.filter((r) => picked.has(r.id))} currency={currency} allTime={allTime} back={back ?? base} demo={demo}
            onClose={() => setAsking(false)} onDone={stopSelecting} />
        )}
        {shown.length > 0 && (
          <p className="flex min-h-11 items-center rounded-b-[20px] border-t border-line bg-app px-[18px] py-2 text-xs text-muted">
            {shown.length === 1 ? "1 invoice" : `${shown.length} invoices`} · {totalsLine}
          </p>
        )}
      </div>
    </section>
  );
}
