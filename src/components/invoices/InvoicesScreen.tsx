import Link from "next/link";
import { Bell, Plus, Receipt } from "lucide-react";
import { createInvoice } from "@/app/dashboard/invoices/actions";
import { DashPage } from "@/components/dashboard/DashPage";
import { SectionTabs } from "@/components/dashboard/SectionTabs";
import { InvoicesTable } from "@/components/invoices/InvoicesTable";
import { SaysPaidNotice, type SaysPaid } from "@/components/invoices/SaysPaidNotice";
import type { InvoiceListRow, PeriodSummary, Summary } from "@/lib/invoice-summary";
import { PeriodBar } from "@/components/invoices/PeriodBar";
import { money, niceDate } from "@/lib/invoices";
import { cx } from "@/lib/utils";
import { ClientDot } from "@/components/invoices/ClientDot";

const card = "rounded-[20px] border border-line bg-surface";

export const INVOICE_TABS = (on: "invoices" | "clients", base = "/dashboard/invoices") => [
  { href: base, label: "Invoices", on: on === "invoices" },
  { href: `${base}/clients`, label: "Clients", on: on === "clients" },
];

export function NewInvoiceButton({ demo, clientId, label = "New invoice", className }: { demo?: boolean; clientId?: string; label?: string; className?: string }) {
  const cls = cx("inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95", className);
  if (demo) return <Link href="/demo/dash/invoices/inv13/edit" className={cls}><Plus size={16} /> {label}</Link>;
  return (
    <form action={createInvoice} className={className?.includes("w-full") ? "w-full" : undefined}>
      {clientId && <input type="hidden" name="client_id" value={clientId} />}
      <button className={cls}><Plus size={16} /> {label}</button>
    </form>
  );
}

/** Invoices: what you made, what is still owed, and every invoice. */
export function InvoicesScreen({ summary, rows, saysPaid = [], error, demo, notice, askPay = true, period, hasAny }: {
  summary: Summary; rows: InvoiceListRow[]; saysPaid?: SaysPaid[]; error?: string; demo?: boolean; notice?: string;
  /** no mobile money number yet: the tip offers to add it */ askPay?: boolean;
  /** the chosen period's numbers (Figma F2: the period bar) */
  period?: PeriodSummary;
  /** there's at least one invoice, in any period (else the first-time screen) */
  hasAny?: boolean;
}) {
  const m = (n: number) => money(summary.currency, n);
  const base = demo ? "/demo/dash/invoices" : "/dashboard/invoices";
  const shell = (inner: React.ReactNode, max?: string) => (
    <DashPage demo={demo}
      max={max}
      title="Invoices"
      centre={<SectionTabs items={INVOICE_TABS("invoices", base)} />}
      actions={<NewInvoiceButton demo={demo} />}
    >
      {inner}
    </DashPage>
  );

  if (notice) {
    return shell(<p role="status" className="rounded-2xl bg-[#FFF4D6] p-5 text-sm font-medium text-[#7A5A00]">{notice}</p>);
  }

  if (rows.length === 0 && !hasAny) {
    // Figma F1: no Invoices/Clients switch yet, and the card sits in the middle of the screen
    return (
      <DashPage demo={demo} title="Invoices" actions={<NewInvoiceButton demo={demo} />}>
        {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}
        <div className="grid min-h-[calc(100dvh-56px-68px)] place-items-center md:-mb-12 md:-mt-7 md:min-h-[calc(100dvh-64px)]">
          <section className={cx(card, "flex w-full max-w-[680px] flex-col items-center gap-[18px] px-6 py-10 text-center md:px-12 md:py-11")}>
            <span className="grid h-[58px] w-[58px] place-items-center rounded-full bg-accent-soft text-accent"><Receipt size={26} /></span>
            <h2 className="font-display text-[28px] font-bold leading-9">Get paid for your work</h2>
            <p className="text-sm leading-[22px] text-muted">Make an invoice, send the link on WhatsApp, and tick it off when the money lands. Rink keeps the running total of what you have earned.</p>
            <ol className="grid w-full items-start gap-3 text-left sm:grid-cols-3">
              {[["Make it", "Add what you did and the price."], ["Send the link", "WhatsApp, email, anywhere."], ["Tick it off", "When the money lands."]].map(([t, d], i) => (
                <li key={t} className="flex flex-col gap-2 rounded-[14px] bg-app p-4">
                  <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">{i + 1}</span>
                  <p className="text-sm font-semibold">{t}</p>
                  <p className="text-xs leading-[17px] text-muted">{d}</p>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <NewInvoiceButton demo={demo} label="Make your first invoice" className="h-10 rounded-[11px] px-[18px] text-[13px]" />
              <a href="/i/example" target="_blank" rel="noopener noreferrer" className="inline-flex h-[42px] items-center rounded-[11px] border border-line bg-surface px-[18px] text-[13px] font-semibold hover:bg-app">Look at an example</a>
            </div>
            <p className="text-xs text-muted">Your client does not need an account to open it.</p>
          </section>
        </div>
      </DashPage>
    );
  }

  const tiles: { label: string; value: string; note: React.ReactNode; bad?: boolean; icon: React.ReactNode; iconBg: string }[] = [
    { label: "Paid this month", value: m(summary.paidThisMonth), note: summary.change === null ? "money recorded this month" : <><span className={cx("mr-1 rounded-full px-[7px] py-0.5 font-semibold", summary.change >= 0 ? "bg-ok-soft text-ok" : "bg-[#FEF3F2] text-danger")}>{summary.change >= 0 ? "+" : ""}{summary.change}%</span> vs last month</>,
      icon: <path d="M4 17l6-6 4 4 6-7" stroke="#1F9D6B" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />, iconBg: "#DDF3EA" },
    { label: "Waiting to be paid", value: m(summary.waiting), note: summary.waitingCount === 1 ? "1 invoice out" : `${summary.waitingCount} invoices out`,
      icon: <><circle cx="12" cy="12" r="8" stroke="#C2371A" strokeWidth="2" fill="none" /><path d="M12 8v4l3 2" stroke="#C2371A" strokeWidth="2" fill="none" strokeLinecap="round" /></>, iconBg: "#FFE9E3" },
    { label: "Overdue", value: m(summary.overdue), note: summary.overdueCount ? `${summary.overdueCount === 1 ? "1 invoice" : `${summary.overdueCount} invoices`} · up to ${summary.oldestLate} ${summary.oldestLate === 1 ? "day" : "days"} late` : "nothing late", bad: summary.overdueCount > 0,
      icon: <><path d="M12 4l9 16H3z" stroke="#D92D20" strokeWidth="2" fill="none" strokeLinejoin="round" /><path d="M12 10v4M12 17v.01" stroke="#D92D20" strokeWidth="2.2" strokeLinecap="round" /></>, iconBg: "#FEF3F2" },
    { label: "Paid all time", value: m(summary.allTime), note: summary.since ? `since ${niceDate(summary.since)}` : "nothing recorded yet",
      icon: <><rect x="3" y="6" width="18" height="13" rx="3" stroke="#14130F" strokeWidth="2" fill="none" /><path d="M3 10h18" stroke="#14130F" strokeWidth="2" /></>, iconBg: "#EEEDE7" },
  ];

  if (period) {
    const p = period;
    const vs = (c: number | null, before: string) => c === null ? null : <><span className={cx("mr-1 rounded-full px-[7px] py-0.5 font-semibold", c >= 0 ? "bg-ok-soft text-ok" : "bg-[#FEF3F2] text-danger")}>{c >= 0 ? "+" : ""}{c}%</span> vs {before}</>;
    const pIcons = tiles.map((x) => ({ icon: x.icon, iconBg: x.iconBg }));
    tiles.splice(0, tiles.length,
      { label: "Money in", value: m(p.moneyIn), note: vs(p.moneyChange, p.period.before) ?? "money recorded in this period", ...pIcons[0] },
      { label: "Invoices sent", value: String(p.sentCount), note: <>{m(p.sentTotal)} invoiced{p.sentChange !== null ? <> · {p.sentChange >= 0 ? "+" : ""}{p.sentChange}% vs {p.period.before}</> : null}</>, ...pIcons[3] },
      { label: "Still owed", value: m(p.owed), note: p.owedCount === 1 ? "on 1 invoice from this period" : `on ${p.owedCount} invoices from this period`, ...pIcons[1] },
      { label: "Overdue", value: m(p.overdue), note: p.overdueCount ? `${p.overdueCount === 1 ? "1 invoice" : `${p.overdueCount} invoices`} past the due date` : "nothing late", bad: p.overdueCount > 0, ...pIcons[2] },
    );
  }

  return shell(
    <>
      {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}
      <SaysPaidNotice rows={saysPaid} demo={demo} />
      {period && <PeriodBar base={base} current={period.period.key} label={period.period.label} count={rows.length} months={period.months_with_invoices} />}

      <div className="mb-4 grid grid-cols-2 gap-3 md:gap-3.5 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={cx(card, "relative p-4 md:px-[18px]")}>
            <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden className="absolute right-4 top-4 hidden sm:block">
              <rect width="34" height="34" rx="10" fill={t.iconBg} /><g transform="translate(5 5)">{t.icon}</g>
            </svg>
            <p className="text-xs font-medium text-muted">{t.label}</p>
            <p className={cx("mt-1.5 truncate font-display text-2xl font-bold md:text-[27px] md:leading-[34px]", t.bad && "text-danger")}>{t.value}</p>
            <p className={cx("mt-1.5 text-[11px]", t.bad ? "text-danger" : "text-muted")}>{t.note}</p>
          </div>
        ))}
      </div>
      {summary.others.length > 0 && <p className="-mt-2 mb-4 text-xs text-muted">Totals are in {summary.currency === "GHS" ? "cedis" : summary.currency === "NGN" ? "naira" : "US dollars"}. Also paid in other money: {summary.others.join(", ")}.</p>}

      <MoneyCharts summary={summary} period={period} />

      {/* the list comes first; the side panels sit beside it only when there's room for both */}
      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_328px]">
        <InvoicesTable rows={rows} currency={summary.currency} base={base} demo={demo} allTime={summary.allTime}
          back={period && period.period.key !== "this-month" ? `${base}?period=${period.period.key}` : base} />

        <div className="grid gap-4 md:grid-cols-2 2xl:block 2xl:space-y-4">

          <section className={cx(card, "p-[18px]")}>
            <div className="flex items-center"><h2 className="text-[15px] font-semibold">Who still owes you</h2><span className="ml-auto font-display text-[13px] font-bold">{m(summary.waiting)}</span></div>
            {summary.owing.length === 0 ? (
              <p className="mt-2 text-xs text-muted">Nobody. Everything you sent is paid.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {summary.owing.map((o) => (
                  <li key={o.id}>
                    <Link href={`${base}/${o.id}`} className="flex items-center gap-2.5">
                      <ClientDot name={o.name} size={30} />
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
            {summary.owing.some((o) => !o.draft) && (
              <Link href={`${base}/${summary.owing.find((o) => !o.draft)!.id}`} className="mt-3 flex items-center justify-center gap-[7px] rounded-[11px] bg-app px-3 py-2.5 text-xs font-semibold hover:bg-subtle">
                <Bell size={14} /> Send a friendly reminder
              </Link>
            )}
          </section>

          <section className="rounded-[20px] bg-ink p-[18px] text-white md:col-span-1">
            <p className="text-xs font-semibold text-accent">Get paid faster</p>
            <p className="mt-2.5 font-display text-sm font-bold leading-5">Put your mobile money number on every invoice. People pay on the spot when they don’t have to ask for it.</p>
            {askPay && (demo
              ? <Link href={`${base}/inv13/edit?step=3`} className="mt-2.5 inline-flex rounded-[10px] bg-accent px-3 py-2 text-xs font-semibold text-white hover:brightness-95">Add it once</Link>
              : <form action={createInvoice} className="mt-2.5"><input type="hidden" name="step" value="3" /><button className="inline-flex rounded-[10px] bg-accent px-3 py-2 text-xs font-semibold text-white hover:brightness-95">Add it once</button></form>)}
          </section>
        </div>
      </div>
    </>,
  );
}

/**
 * The charts row (Figma F2): money marked paid each month with what is still
 * owed on top, and a ring of where this month's money stands.
 */
function MoneyCharts({ summary, period }: { summary: Summary; period?: PeriodSummary }) {
  const m = (n: number) => money(summary.currency, n);
  const months = period ? period.months : summary.months.map((x, i) => ({ ...x, key: x.label, on: i === summary.months.length - 1 }));
  const tallest = Math.max(1, ...months.map((x) => x.total + x.owed));
  const paidNow = period ? period.moneyIn : summary.paidThisMonth;
  const late = period ? period.overdue : summary.overdue;
  const onTime = Math.max(0, (period ? period.owed : summary.waiting) - late);
  const parts: [string, number, string][] = [[period ? "Money in" : "Paid this month", paidNow, "#1F9D6B"], ["Waiting", onTime, "#FF5A36"], ["Late", late, "#D92D20"]];
  const total = parts.reduce((s, [, v]) => s + v, 0);
  const r = 46, C = 2 * Math.PI * r;
  let at = 0;
  const arcs = total ? parts.filter(([, v]) => v > 0).map(([k, v, c]) => {
    const len = (v / total) * C; const gap = parts.filter(([, x]) => x > 0).length > 1 ? 3 : 0;
    const el = <circle key={k} cx="60" cy="60" r={r} fill="none" stroke={c} strokeWidth="16" strokeDasharray={`${Math.max(0, len - gap)} ${C}`} strokeDashoffset={-at} transform="rotate(-90 60 60)" />;
    at += len; return el;
  }) : null;
  const paidPct = total ? Math.round((paidNow / total) * 100) : 0;
  return (
    <div className="mb-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_328px]">
      <section className={cx(card, "flex min-w-0 flex-col gap-3 p-[18px] xl:h-[250px]")}>
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold">Money in</h2>
          <span className="ml-auto flex items-center gap-1.5 text-xs font-medium text-muted"><i className="block h-2.5 w-2.5 rounded-[3px] bg-accent" /> Paid</span>
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted"><i className="block h-2.5 w-2.5 rounded-[3px] bg-[#FFC7B8]" /> Still owed</span>
        </div>
        <div className="relative flex h-[160px] items-end gap-[6%] border-b border-subtle bg-[linear-gradient(#EEEDE7_1px,transparent_1px)] bg-[length:100%_33.3%] pb-px md:min-h-0 xl:flex-1" aria-label="Money marked paid and still owed, last six months">
          {months.map((x, i) => (
            <div key={x.key + i} className={cx("flex h-full flex-1 flex-col items-stretch justify-end gap-[3px]", !x.on && months.some((y) => y.on) && "opacity-45")} title={`${x.label}: ${m(x.total)} paid${x.owed ? `, ${m(x.owed)} still owed` : ""}`}>
              {x.owed > 0 && <i className="block rounded-md bg-[#FFC7B8]" style={{ height: `${(x.owed / tallest) * 100}%` }} />}
              <i className="block rounded-md bg-accent" style={{ height: `${Math.max(x.total ? 2 : 0, (x.total / tallest) * 100)}%` }} />
            </div>
          ))}
        </div>
        <div className={cx("-mt-1 flex", months.length > 6 ? "gap-[2%]" : "gap-[6%]")}>{months.map((x, i) => <span key={x.key + i} className={cx("flex-1 text-center text-[11px]", x.on ? "font-semibold text-ink" : "text-muted")}>{x.label}</span>)}</div>
      </section>
      <section className={cx(card, "flex min-w-0 flex-col gap-3 p-[18px] xl:h-[250px]")}>
        <h2 className="text-sm font-semibold">Where your money stands</h2>
        <div className="flex items-center gap-4">
          <svg width="120" height="120" viewBox="0 0 120 120" className="shrink-0" aria-hidden>
            <circle cx="60" cy="60" r={r} fill="none" stroke="#EEEDE7" strokeWidth="16" />
            {arcs}
            <text x="60" y="58" textAnchor="middle" className="font-display" fontWeight="700" fontSize="17" fill="#14130F">{paidPct}%</text>
            <text x="60" y="74" textAnchor="middle" fontSize="10" fill="#6B6A63">paid</text>
          </svg>
          <ul className="flex flex-col gap-2.5">
            {parts.map(([k, v, c]) => (
              <li key={k} className="flex items-center gap-2">
                <i className="block h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />
                <span><span className="block text-[11px] font-medium text-muted">{k}</span><span className="block font-display text-sm font-bold">{m(v)}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted">{summary.best ? `${summary.best.label} was your best month so far, at ${m(summary.best.total)}.` : "Mark an invoice paid and it shows up here."}</p>
      </section>
    </div>
  );
}
