import Link from "next/link";
import { Bell, Plus, ReceiptText } from "lucide-react";
import { createInvoice } from "@/app/dashboard/invoices/actions";
import { SectionTabs } from "@/components/dashboard/SectionTabs";
import { InvoicesTable } from "@/components/invoices/InvoicesTable";
import type { InvoiceListRow, Summary } from "@/lib/invoice-summary";
import { money, niceDate } from "@/lib/invoices";
import { cx } from "@/lib/utils";

const card = "rounded-[20px] border border-line bg-surface";

export const INVOICE_TABS = (on: "invoices" | "clients", base = "/dashboard/invoices") => [
  { href: base, label: "Invoices", on: on === "invoices" },
  { href: `${base}/clients`, label: "Clients", on: on === "clients" },
];

export function NewInvoiceButton({ demo, clientId, label = "New invoice", className }: { demo?: boolean; clientId?: string; label?: string; className?: string }) {
  const cls = cx("inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95", className);
  if (demo) return <Link href="/demo/invoices/inv13/edit" className={cls}><Plus size={16} /> {label}</Link>;
  return (
    <form action={createInvoice} className={className?.includes("w-full") ? "w-full" : undefined}>
      {clientId && <input type="hidden" name="client_id" value={clientId} />}
      <button className={cls}><Plus size={16} /> {label}</button>
    </form>
  );
}

/** Invoices: what you made, what is still owed, and every invoice. */
export function InvoicesScreen({ summary, rows, error, demo, notice }: { summary: Summary; rows: InvoiceListRow[]; error?: string; demo?: boolean; notice?: string }) {
  const m = (n: number) => money(summary.currency, n);
  const base = demo ? "/demo/invoices" : "/dashboard/invoices";
  const header = (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <div className="min-w-[min(100%,260px)] flex-1">
        <h1 className="font-display text-3xl font-bold md:text-4xl">Invoices</h1>
        <p className="mt-1.5 text-sm text-muted">Make an invoice, send the link, tick it off when the money lands.</p>
      </div>
      <SectionTabs items={INVOICE_TABS("invoices", base)} />
      <NewInvoiceButton demo={demo} />
    </div>
  );

  if (notice) {
    return (
      <div className="mx-auto max-w-6xl">
        {header}
        <p role="status" className="rounded-2xl bg-[#FFF4D6] p-5 text-sm font-medium text-[#7A5A00]">{notice}</p>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="mx-auto max-w-6xl">
        {header}
        {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}
        <section className={cx(card, "mx-auto mt-6 max-w-[680px] px-6 py-10 text-center md:px-12")}>
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-accent"><ReceiptText size={26} /></span>
          <h2 className="mt-5 font-display text-[28px] font-bold">Get paid for your work</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">Make an invoice, send the link on WhatsApp, and tick it off when the money lands. Rink keeps the running total of what you have earned.</p>
          <ol className="mt-6 grid gap-3 text-left sm:grid-cols-3">
            {[["Make it", "Add what you did and the price."], ["Send the link", "WhatsApp, email, anywhere."], ["Tick it off", "When the money lands."]].map(([t, s], i) => (
              <li key={t} className="rounded-[14px] bg-app p-4">
                <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">{i + 1}</span>
                <p className="mt-2 text-sm font-semibold">{t}</p>
                <p className="text-xs text-muted">{s}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex justify-center"><NewInvoiceButton demo={demo} label="Make your first invoice" /></div>
          <p className="mt-4 text-xs text-muted">Your client does not need an account to open it.</p>
        </section>
      </div>
    );
  }

  const tallest = Math.max(1, ...summary.months.map((x) => x.total));
  const tiles: { label: string; value: string; note: React.ReactNode; bad?: boolean }[] = [
    { label: "Paid this month", value: m(summary.paidThisMonth), note: summary.change === null ? "money recorded this month" : <><span className={cx("rounded-full px-1.5 py-0.5 font-semibold", summary.change >= 0 ? "bg-ok-soft text-ok" : "bg-[#FEF3F2] text-danger")}>{summary.change >= 0 ? "+" : ""}{summary.change}%</span> vs last month</> },
    { label: "Waiting to be paid", value: m(summary.waiting), note: summary.waitingCount === 1 ? "1 invoice out" : `${summary.waitingCount} invoices out` },
    { label: "Overdue", value: m(summary.overdue), note: summary.overdueCount ? `${summary.overdueCount === 1 ? "1 invoice" : `${summary.overdueCount} invoices`} · up to ${summary.oldestLate} ${summary.oldestLate === 1 ? "day" : "days"} late` : "nothing late", bad: summary.overdueCount > 0 },
    { label: "Paid all time", value: m(summary.allTime), note: summary.since ? `since ${niceDate(summary.since)}` : "nothing recorded yet" },
  ];

  return (
    <div className="mx-auto max-w-[1180px]">
      {header}
      {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

      <div className="mb-5 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={cx(card, "p-4 md:px-[18px]")}>
            <p className="text-xs font-medium text-muted">{t.label}</p>
            <p className={cx("mt-1.5 truncate font-display text-2xl font-bold md:text-[27px]", t.bad && "text-danger")}>{t.value}</p>
            <p className={cx("mt-1 text-[11px]", t.bad ? "text-danger" : "text-muted")}>{t.note}</p>
          </div>
        ))}
      </div>
      {summary.others.length > 0 && <p className="-mt-2 mb-4 text-xs text-muted">Totals are in {summary.currency === "GHS" ? "cedis" : summary.currency === "NGN" ? "naira" : "US dollars"}. Also paid in other money: {summary.others.join(", ")}.</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_328px]">
        <InvoicesTable rows={rows} demo={demo} />

        <div className="grid gap-4 md:grid-cols-2 xl:block xl:space-y-4">
          <section className={cx(card, "p-[18px]")}>
            <div className="flex items-center"><h2 className="text-[15px] font-semibold">Money in</h2><span className="ml-auto text-[11px] text-muted">Last 6 months</span></div>
            <div className="mt-4 flex h-[112px] items-end gap-2.5" aria-label="Money in, last six months">
              {summary.months.map((x, i) => (
                <div key={x.label + i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${x.label}: ${m(x.total)}`}>
                  <i className={cx("block w-full rounded-md", i === summary.months.length - 1 ? "bg-accent" : "bg-line")} style={{ height: `${Math.max(4, (x.total / tallest) * 88)}px` }} />
                  <span className="text-[10px] text-muted">{x.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">{summary.best ? `${summary.best.label} was your best month so far, at ${m(summary.best.total)}.` : "Record a payment and it shows up here."}</p>
          </section>

          <section className={cx(card, "p-[18px]")}>
            <div className="flex items-center"><h2 className="text-[15px] font-semibold">Who still owes you</h2><span className="ml-auto font-display text-[13px] font-bold">{m(summary.waiting)}</span></div>
            {summary.owing.length === 0 ? (
              <p className="mt-2 text-xs text-muted">Nobody. Everything you sent is paid.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {summary.owing.map((o) => (
                  <li key={o.id}>
                    <Link href={`${base}/${o.id}`} className="flex items-center gap-2.5">
                      <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">{o.name.slice(0, 1).toUpperCase()}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{o.name}</span>
                        <span className={cx("block text-[11px]", o.late ? "text-danger" : "text-muted")}>{o.when}</span>
                      </span>
                      <span className="text-[13px] font-semibold">{m(o.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {summary.owing.length > 0 && <p className="mt-3 flex items-center gap-1.5 rounded-[11px] bg-app px-3 py-2.5 text-xs text-muted"><Bell size={13} /> Open one to send a friendly reminder.</p>}
          </section>

          <section className="rounded-[20px] bg-ink p-[18px] text-white md:col-span-2 xl:col-span-1">
            <p className="text-xs font-semibold text-accent">Get paid faster</p>
            <p className="mt-2 font-display text-[15px] font-bold leading-snug">Put your mobile money number on every invoice. People pay on the spot when they don’t have to ask for it.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
