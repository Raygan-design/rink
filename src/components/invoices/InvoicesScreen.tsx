import Link from "next/link";
import { PageAlert } from "@/components/PageAlert";
import { NewInvoiceChooser } from "@/components/invoices/ChooseTemplate";
import { Bell, Eye, Plus } from "lucide-react";
import { Illustration } from "@/components/Illustration";
import { createInvoice } from "@/app/dashboard/invoices/actions";
import { DashPage } from "@/components/dashboard/DashPage";
import { SectionTabs } from "@/components/dashboard/SectionTabs";
import { InvoicesTable } from "@/components/invoices/InvoicesTable";
import { PrivateLinksNotice } from "@/components/invoices/PrivateLinksNotice";
import { SaysPaidNotice, type SaysPaid } from "@/components/invoices/SaysPaidNotice";
import type { InvoiceListRow, PeriodSummary, Summary } from "@/lib/invoice-summary";
import { PeriodBar } from "@/components/invoices/PeriodBar";
import { MoneyChart } from "@/components/invoices/MoneyChart";
import { money, moneyCompact, niceDate } from "@/lib/invoices";
import { StatCard, type StatChange } from "@/components/StatCard";
import { cx } from "@/lib/utils";
import { ClientDot } from "@/components/invoices/ClientDot";

const card = "rounded-[20px] border border-line bg-surface";

/** The three tabs of Invoices: the numbers, the list, and the people you bill. */
export const INVOICE_TABS = (on: "analytics" | "invoices" | "clients", base = "/dashboard/invoices") => [
  { href: base, label: "Invoices", on: on === "invoices" },
  { href: `${base}/clients`, label: "Clients", on: on === "clients" },
  { href: `${base}/analytics`, label: "Analytics", on: on === "analytics" },
];

export function NewInvoiceButton({ demo, clientId, label = "New invoice", className }: { demo?: boolean; clientId?: string; label?: string; className?: string }) {
  const cls = cx("hit inline-flex items-center justify-center gap-[7px] rounded-[11px] bg-accent px-3.5 py-[9px] text-[13px] font-semibold text-white hover:brightness-95", className);
  // the "Choose a template" window comes first, then the invoice is made
  return <NewInvoiceChooser demo={demo} clientId={clientId} label={label} className={className} buttonClass={cls} />;
}

/** Invoices has two screens here: the list of every invoice (view "list"), and the Analytics tab with what you made and what is still owed (view "analytics"). */
export function InvoicesScreen({ view = "list", summary, rows, saysPaid = [], error, demo, notice, askPay = true, period, hasAny, legacyLinks = 0, lateElsewhere = 0 }: {
  /** which tab this is */ view?: "list" | "analytics";
  summary: Summary; rows: InvoiceListRow[]; saysPaid?: SaysPaid[]; error?: string; demo?: boolean; notice?: string;
  /** no mobile money number yet: the tip offers to add it */ askPay?: boolean;
  /** the chosen period's numbers (Figma F2: the period bar) */
  period?: PeriodSummary;
  /** there's at least one invoice, in any period (else the first-time screen) */
  hasAny?: boolean;
  /** invoices whose link can still be guessed (made before links got a random ending) */
  legacyLinks?: number;
  /** late invoices in the list that were made in other periods: they show in every period, so the screen says so */
  lateElsewhere?: number;
}) {
  const m = (n: number) => money(summary.currency, n);
  const base = demo ? "/demo/dash/invoices" : "/dashboard/invoices";
  // the period menu lives on whichever tab you are on, and keeps you there
  const here = view === "analytics" ? `${base}/analytics` : base;
  const shell = (inner: React.ReactNode, max = "max-w-[1680px]") => (
    <DashPage demo={demo}
      max={max}
      tight
      title="Invoices"
      centre={<SectionTabs items={INVOICE_TABS(view === "analytics" ? "analytics" : "invoices", base)} />}
      // on a phone the New invoice button floats above the tab bar instead
      actions={<div className="max-md:hidden"><NewInvoiceButton demo={demo} /></div>}
    >
      {inner}
    </DashPage>
  );

  if (notice) {
    return shell(<p role="status" className="rounded-2xl bg-[#FFF4D6] p-5 text-sm font-medium text-[#7A5A00]">{notice}</p>);
  }

  if (rows.length === 0 && !hasAny && view !== "analytics") {
    // the first-time card sits in the middle of the screen; the Invoices / Clients / Analytics tabs are there from the start
    return (
      <DashPage demo={demo} title="Invoices" centre={<SectionTabs items={INVOICE_TABS("invoices", base)} />} actions={<NewInvoiceButton demo={demo} />}>
        {error && <PageAlert message={error} className="mb-5" />}
        <div className="grid min-h-[calc(100dvh-56px-68px)] place-items-center md:-mb-12 md:-mt-7 md:min-h-[calc(100dvh-64px)]">
          <section className={cx(card, "flex w-full max-w-[680px] flex-col items-center gap-[18px] px-6 py-10 text-center md:px-12 md:py-11")}>
            <Illustration name="invoice" className="w-[190px] md:w-[210px]" />
            <h2 className="font-display text-[28px] font-bold leading-9">Get paid for your work</h2>
            <p className="max-w-[560px] text-sm leading-[22px] text-muted">Make an invoice in a minute, send the link on WhatsApp, and tick it off when the money lands.</p>
            {/* the three steps are always the same height */}
            <ol className="grid w-full items-stretch gap-3 text-left sm:grid-cols-3">
              {[["Make it", "Add what you did and the price."], ["Send the link", "On WhatsApp, email or anywhere."], ["Tick it off", "When the money lands, mark it paid."]].map(([t, d], i) => (
                <li key={t} className="flex h-full flex-col gap-2 rounded-[14px] bg-app p-4">
                  <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">{i + 1}</span>
                  <p className="text-sm font-semibold">{t}</p>
                  <p className="text-xs leading-[17px] text-muted">{d}</p>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <NewInvoiceButton demo={demo} label="Make your first invoice" className="h-10 rounded-[11px] px-[18px] text-[13px]" />
              <a href="/i/example" target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-[11px] border border-line bg-surface px-[18px] text-[13px] font-semibold hover:bg-app"><Eye size={15} /> See an example</a>
            </div>
            <p className="text-xs text-muted">Your client does not need an account to open it.</p>
          </section>
        </div>
      </DashPage>
    );
  }

  // number cards (Figma V3): name, number, change. Big numbers are shortened (900K, 1.2M); `full` is the whole figure.
  type Tile = { label: string; value: string; full?: string; change?: StatChange | null; note?: string; bad?: boolean };
  const change = (c: number | null, after: string): StatChange | null => c === null ? null : { text: `${c >= 0 ? "+" : ""}${c}%`, good: c >= 0, after: `vs ${after}` };
  const late = (n: number, days: number) => n ? `${n === 1 ? "1 invoice" : `${n} invoices`} · ${days} ${days === 1 ? "day" : "days"} late` : "nothing late";
  const mc = (n: number) => moneyCompact(summary.currency, n);
  const tiles: Tile[] = [
    { label: "Paid this month", value: mc(summary.paidThisMonth), full: m(summary.paidThisMonth), change: change(summary.change, "last month"), note: "money recorded this month" },
    { label: "Waiting to be paid", value: mc(summary.waiting), full: m(summary.waiting), note: summary.waitingCount === 1 ? "1 invoice out" : `${summary.waitingCount} invoices out` },
    { label: "Overdue", value: mc(summary.overdue), full: m(summary.overdue), note: late(summary.overdueCount, summary.oldestLate), bad: summary.overdueCount > 0 },
    { label: "Paid all time", value: mc(summary.allTime), full: m(summary.allTime), note: summary.since ? `since ${niceDate(summary.since)}` : "nothing recorded yet" },
  ];

  if (period) {
    const p = period;
    const made = /^\d{4}-\d{2}$/.test(p.period.key) || p.period.key.endsWith("month")
      ? `made in ${p.period.label.split(" ")[0]}` : p.period.key === "3m" ? "made in the last 3 months" : p.period.key === "year" ? "made this year" : "made so far";
    tiles.splice(0, tiles.length,
      { label: "Money in", value: mc(p.moneyIn), full: m(p.moneyIn), change: change(p.moneyChange, p.period.before), note: "money recorded in this period" },
      { label: "Invoices sent", value: mc(p.sentTotal), full: m(p.sentTotal), note: `${p.sentCount === 1 ? "1 invoice" : `${p.sentCount} invoices`} · ${made}` },
      { label: "Still owed", value: mc(p.owed), full: m(p.owed), note: p.owedCount === 1 ? "1 invoice out" : `${p.owedCount} invoices out` },
      { label: "Overdue", value: mc(p.overdue), full: m(p.overdue), note: late(p.overdueCount, p.oldestLate), bad: p.overdueCount > 0 },
    );
  }

  const periodBar = period && <PeriodBar base={here} current={period.period.key} label={period.period.label}
    line={view === "analytics" ? `${m(period.moneyIn)} in` : `${rows.length === 1 ? "1 invoice" : `${rows.length} invoices`} · ${m(period.moneyIn)} in`} months={period.months_with_invoices} />;

  if (view === "analytics") {
    return shell(
      <div className="flex flex-col gap-3 md:gap-4">
        {error && <PageAlert message={error} />}
        {periodBar}

        <div className="grid grid-cols-2 gap-2.5 md:gap-3.5 xl:grid-cols-4">
          {tiles.map((t) => (
            <StatCard key={t.label} label={t.label} value={t.value} full={t.full} change={t.change} note={t.note} noteTone={t.bad ? "bad" : "muted"} tone={t.bad ? "bad" : undefined} />
          ))}
        </div>
        {summary.others.length > 0 && <p className="-mt-2 text-xs text-muted">Totals are in {summary.currency === "GHS" ? "cedis" : summary.currency === "NGN" ? "naira" : "US dollars"}. Also paid in other money: {summary.others.join(", ")}.</p>}

        <MoneyCharts summary={summary} period={period} />

        {/* the list of who owes you takes the width of the chart; the tip sits beside it at its own height */}
        <div className="grid gap-3 md:grid-cols-2 md:items-start md:gap-4 xl:grid-cols-[minmax(0,1fr)_328px]">
          <OwingPanel summary={summary} base={base} />
          <GetPaidFaster askPay={askPay} demo={demo} base={base} />
        </div>
      </div>,
    );
  }

  return shell(
    <div className="flex flex-col gap-3 md:gap-4">
      {error && <PageAlert message={error} />}
      {periodBar}
      {lateElsewhere > 0 && <p role="status" className="rounded-xl bg-[#FEF3F2] px-4 py-2.5 text-[13px] font-medium text-danger">{lateElsewhere === 1 ? "1 late invoice from another month is shown here too." : `${lateElsewhere} late invoices from other months are shown here too.`} Money you are still owed always shows.</p>}
      <PrivateLinksNotice count={legacyLinks} demo={demo} />
      <SaysPaidNotice rows={saysPaid} demo={demo} />
      <InvoicesTable fab={<NewInvoiceButton demo={demo} />} rows={rows} currency={summary.currency} base={base} demo={demo} allTime={summary.allTime}
        emptyTitle={period ? `No invoices in ${period.period.key === "all" ? "Rink yet" : /^\d{4}-\d{2}$/.test(period.period.key) || period.period.key.endsWith("month") ? period.period.label.split(" ")[0] : period.period.label.toLowerCase()}` : undefined}
        emptyActions={<>
          <NewInvoiceButton demo={demo} className="h-9 rounded-xl px-3.5 text-[13px]" />
          {period?.period.key !== "all" && <Link href={`${base}?period=all`} scroll={false} className="inline-flex h-9 items-center rounded-xl border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app">See all time</Link>}
        </>}
        back={period && period.period.key !== "this-month" ? `${base}?period=${period.period.key}` : base} />
    </div>,
  );
}

/** Who still owes you, with a reminder button. */
function OwingPanel({ summary, base }: { summary: Summary; base: string }) {
  const m = (n: number) => money(summary.currency, n);
  return (
    <section className={cx(card, "p-[18px]")}>
      <div className="flex items-center"><h2 className="text-[15px] font-semibold">Who still owes you</h2><span className="ml-auto font-display text-[13px] font-bold">{m(summary.waiting)}</span></div>
      {summary.owing.length === 0 ? (
        <p className="mt-2 text-xs text-muted">Nobody. Everything you sent is paid.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {summary.owing.map((o) => (
            <li key={o.id}>
              <Link href={`${base}/${o.id}`} className="flex min-h-11 items-center gap-2.5 md:min-h-8">
                <ClientDot name={o.name} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{o.name}</span>
                  <span className={cx("block text-xs", o.late ? "text-danger" : "text-muted")}>{o.when}</span>
                </span>
                <span className="text-[13px] font-semibold">{m(o.amount)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {summary.owing.some((o) => !o.draft) && (
        <Link href={`${base}/${summary.owing.find((o) => !o.draft)!.id}`} className="hit mt-3 flex items-center justify-center gap-[7px] rounded-[11px] bg-app px-3 py-2.5 text-xs font-semibold hover:bg-subtle">
          <Bell size={14} /> Send a friendly reminder
        </Link>
      )}
    </section>
  );
}

/** The tip about putting a mobile money number on every invoice. */
function GetPaidFaster({ askPay, demo, base }: { askPay: boolean; demo?: boolean; base: string }) {
  return (
    <section className="rounded-[20px] bg-ink p-[18px] text-white">
      <p className="text-xs font-semibold text-accent">Get paid faster</p>
      <p className="mt-2.5 max-w-[256px] font-display text-sm font-bold leading-5">Put your mobile money number on every invoice. People pay on the spot when they don’t have to ask for it.</p>
      {askPay && (demo
        ? <Link href={`${base}/inv13/edit?step=3`} className="hit mt-2.5 inline-flex rounded-[10px] bg-accent px-3 py-2 text-xs font-semibold text-white hover:brightness-95">Add it once</Link>
        : <form action={createInvoice} className="mt-2.5"><input type="hidden" name="step" value="3" /><button className="hit inline-flex rounded-[10px] bg-accent px-3 py-2 text-xs font-semibold text-white hover:brightness-95">Add it once</button></form>)}
    </section>
  );
}

/**
 * The charts row (Figma F2): money marked paid each month with what is still
 * owed on top, and a ring of where this month's money stands.
 */
function MoneyCharts({ summary, period }: { summary: Summary; period?: PeriodSummary }) {
  const m = (n: number) => money(summary.currency, n);
  const months = period ? period.months : summary.months.map((x, i) => ({ ...x, key: x.label, on: i === summary.months.length - 1 }));
  const paidNow = period ? period.moneyIn : summary.paidThisMonth;
  const late = period ? period.overdue : summary.overdue;
  const onTime = Math.max(0, (period ? period.owed : summary.waiting) - late);
  const paidWord = !period ? "Paid this month" : /^\d{4}-\d{2}$/.test(period.period.key) || period.period.key.endsWith("month") ? `Paid in ${period.period.label.split(" ")[0]}` : "Paid";
  const parts: [string, number, string][] = [[paidWord, paidNow, "#1F9D6B"], ["Waiting", onTime, "#FF5A36"], ["Late", late, "#D92D20"]];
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
    <div className="grid gap-3 md:gap-4 xl:grid-cols-[minmax(0,1fr)_328px]">
      <MoneyChart months={months} currency={summary.currency} />
      <section className={cx(card, "flex min-w-0 flex-col gap-3 p-[18px]")}>
        <h2 className="text-sm font-semibold">Where your money stands</h2>
        <div className="flex items-center gap-4">
          <svg width="120" height="120" viewBox="0 0 120 120" className="shrink-0" aria-hidden>
            <circle cx="60" cy="60" r={r} fill="none" stroke="#F2F4F7" strokeWidth="16" />
            {arcs}
            <text x="60" y="58" textAnchor="middle" className="font-display" fontWeight="700" fontSize="17" fill="#181D27">{paidPct}%</text>
            <text x="60" y="74" textAnchor="middle" fontSize="10" fill="#535862">paid</text>
          </svg>
          <ul className="flex flex-col gap-2.5">
            {parts.map(([k, v, c]) => (
              <li key={k} className="flex items-center gap-2">
                <i className="block h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />
                <span><span className="block text-xs font-medium text-muted">{k}</span><span className="mt-px block font-display text-sm font-bold leading-[18px]">{m(v)}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted">{summary.best ? `${summary.best.label} was your best month so far, at ${m(summary.best.total)}.` : "Mark an invoice paid and it shows up here."}</p>
      </section>
    </div>
  );
}
