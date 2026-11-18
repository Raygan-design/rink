import type { ReactNode } from "react";
import Link from "next/link";
import { BellRing, Check, Copy, Download, ExternalLink, Mail, Pencil, Plus, RotateCcw, Trash2, Wallet, X } from "lucide-react";
import { cancelInvoice, deleteInvoice, deletePayment, duplicateInvoice, reopenInvoice } from "@/app/dashboard/invoices/actions";
import { DashPage } from "@/components/dashboard/DashPage";
import { CopyButton } from "@/components/CopyButton";
import { ConfirmButton } from "@/components/invoices/ConfirmButton";
import { InvoicePaper, type PaperOwner } from "@/components/invoices/InvoicePaper";
import { InvoiceSwitcher, type SwitchItem } from "@/components/invoices/InvoiceSwitcher";
import { MarkPaidButton } from "@/components/invoices/MarkPaid";
import { StatusPill } from "@/components/invoices/StatusPill";
import type { ClientStat } from "@/lib/invoice-summary";
import {
  dueText, money, niceDate, PAID_BY, paidSoFar, round2, shownStatus, todayISO, totals,
  type InvoiceLook, type InvoiceRow, type PayMethod,
} from "@/lib/invoices";
import { cx } from "@/lib/utils";

const card = "rounded-[20px] border border-line bg-surface";
const ghost = "inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-[13px] font-semibold hover:bg-subtle";

type Tone = "ok" | "bad" | "todo" | "info";
interface Event { at: string; title: string; sub: string; tone: Tone }

/** One invoice after it is sent: how much is still owed, what has happened, and the money that came in. */
export function InvoiceDetail({
  inv, owner, pay, look, switchItems, publicUrl, clientStat, demo, base = "/dashboard/invoices",
}: {
  inv: InvoiceRow; owner: PaperOwner; pay: PayMethod[]; look: InvoiceLook; switchItems: SwitchItem[];
  publicUrl: string; clientStat: ClientStat | null; demo?: boolean; base?: string;
}) {
  const today = todayISO();
  const status = shownStatus(inv, today);
  const t = totals(inv);
  const paid = paidSoFar(inv);
  const left = Math.max(0, round2(t.total - paid));
  const m = (n: number) => money(inv.currency, n);
  const open = status === "sent" || status === "overdue";
  const markInfo = { id: inv.id, number: inv.number, client: inv.client?.name ?? "", currency: inv.currency, left };
  const name = inv.client?.name;

  const events: Event[] = [{ at: inv.created_at, title: "Made", sub: niceDate(inv.created_at), tone: "ok" }];
  if (inv.sent_at) events.push({ at: inv.sent_at, title: "Sent", sub: niceDate(inv.sent_at), tone: "ok" });
  if (inv.first_seen_at) events.push({ at: inv.first_seen_at, title: `Opened${name ? ` by ${name}` : ""}`, sub: `${niceDate(inv.first_seen_at)} · seen ${inv.views === 1 ? "once" : `${inv.views} times`}`, tone: "ok" });
  if (inv.client_says_paid_at) events.push({ at: inv.client_says_paid_at, title: `${name ?? "Your client"} says they have paid`, sub: `${niceDate(inv.client_says_paid_at)} · check, then record it`, tone: "info" });
  for (const p of inv.payments ?? []) events.push({ at: `${p.paid_on}T12:00:00`, title: `${m(p.amount)} received`, sub: `${niceDate(p.paid_on)} · ${PAID_BY.find((x) => x.value === p.method)?.label ?? "Other"}`, tone: "ok" });
  if (inv.status === "cancelled" && inv.cancelled_at) events.push({ at: inv.cancelled_at, title: "Cancelled", sub: niceDate(inv.cancelled_at), tone: "bad" });
  if (open && inv.due_date) {
    const late = inv.due_date < today;
    events.push({ at: `${inv.due_date}T23:00:00`, title: late ? "Due date passed" : "Due", sub: `${niceDate(inv.due_date)} · ${dueText(inv, today).toLowerCase()}`, tone: late ? "bad" : "todo" });
  }
  events.sort((a, b) => (a.at < b.at ? -1 : 1));
  if (inv.status === "paid") events.push({ at: inv.paid_at ?? "", title: "Paid in full", sub: niceDate(inv.paid_at), tone: "ok" });
  else if (open) events.push({ at: "", title: "Paid", sub: "not yet", tone: "todo" });

  const reminder = `Hi${name ? ` ${name}` : ""}, a friendly reminder about invoice ${inv.number} for ${m(left)}${inv.due_date ? `, ${dueText(inv, today).toLowerCase()}` : ""}. You can see it and pay here: ${publicUrl}\n\nThank you,\n${owner.name}`;
  const digits = (inv.client?.phone ?? "").replace(/\D/g, "");
  const wa = `https://wa.me/${digits.length >= 11 ? digits : ""}?text=${encodeURIComponent(reminder)}`;
  const mail = `mailto:${encodeURIComponent(inv.client?.email ?? "")}?subject=${encodeURIComponent(`Reminder: invoice ${inv.number}`)}&body=${encodeURIComponent(reminder)}`;

  const act = (action: (fd: FormData) => Promise<void>, children: ReactNode, cls: string, ask?: string) => demo
    ? <button type="button" className={cls}>{children}</button>
    : <form action={action}><input type="hidden" name="id" value={inv.id} />{ask ? <ConfirmButton question={ask} className={cls}>{children}</ConfirmButton> : <button className={cls}>{children}</button>}</form>;

  return (
    <DashPage
      max="max-w-[1180px]"
      title={<span className="flex min-w-0 items-center gap-2.5">
        <InvoiceSwitcher current={inv.id} items={switchItems} demo={demo} />
        <StatusPill status={status} />
      </span>}
      actions={<>
        <Link href={`${base}/${inv.id}/edit`} className={ghost}><Pencil size={15} /> Edit</Link>
        {open && <a href={wa} target="_blank" rel="noopener noreferrer" className={ghost}><BellRing size={15} /> WhatsApp reminder</a>}
        {open && <a href={mail} className={ghost}><Mail size={15} /> Email reminder</a>}
        {open && left > 0 && (
          <MarkPaidButton demo={demo} info={markInfo} className="inline-flex items-center gap-2 rounded-xl bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:brightness-95">
            <Check size={15} /> Mark as paid
          </MarkPaidButton>
        )}
      </>}
    >

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_336px]">
        <div className="min-w-0 space-y-4">
          {/* how much */}
          <section className={cx(card, "p-5 md:px-6")}>
            <p className="text-xs font-medium text-muted">{inv.status === "paid" ? "Paid in full" : inv.status === "cancelled" ? "Cancelled" : "Still owed"}</p>
            <p className={cx("mt-1 font-display text-4xl font-bold md:text-[40px]", inv.status === "cancelled" && "text-muted line-through")}>{m(inv.status === "paid" ? t.total : left)}</p>
            <p className={cx("mt-1 text-[13px] font-semibold", status === "overdue" ? "text-danger" : inv.status === "paid" ? "text-ok" : "text-muted")}>
              {status === "overdue" && inv.due_date ? `${dueText(inv, today)} · was due ${niceDate(inv.due_date)}` : dueText(inv, today)}
            </p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-subtle" aria-hidden>
              <i className="block h-full rounded-full bg-ok" style={{ width: `${t.total ? Math.min(100, (paid / t.total) * 100) : 0}%` }} />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs">
              <span className="text-muted">Paid {m(paid)}</span>
              {inv.status !== "paid" && <span className="font-semibold">Left to pay {m(left)}</span>}
              <span className="ml-auto text-muted">Total {m(t.total)}</span>
            </div>
          </section>

          {/* timeline */}
          <section className={cx(card, "p-5 md:px-6")}>
            <h2 className="mb-3.5 text-[15px] font-semibold">What has happened</h2>
            <ol>
              {events.map((e, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex flex-col items-center">
                    <span className={cx("grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full",
                      e.tone === "ok" ? "bg-ok-soft text-ok" : e.tone === "bad" ? "bg-[#FEF3F2] text-danger" : e.tone === "info" ? "bg-accent-soft text-accent" : "bg-subtle")}>
                      {e.tone === "ok" ? <Check size={11} strokeWidth={3} /> : e.tone === "bad" ? <X size={10} strokeWidth={3} /> : e.tone === "info" ? <BellRing size={10} /> : null}
                    </span>
                    {i < events.length - 1 && <i className="block w-0.5 flex-1 bg-line" />}
                  </span>
                  <span className={cx("min-w-0", i < events.length - 1 && "pb-4")}>
                    <span className={cx("block text-[13px] font-semibold", e.tone === "todo" && "text-muted")}>{e.title}</span>
                    <span className={cx("block text-[11px]", e.tone === "bad" ? "text-danger" : "text-muted")}>{e.sub}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* money received */}
          <section className={cx(card, "p-5 md:px-6")}>
            <div className="mb-3.5 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold">Money received</h2>
              <span className="ml-auto text-xs text-muted">{m(paid)} of {m(t.total)}</span>
            </div>
            {(inv.payments ?? []).length === 0 ? (
              <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-line px-5 py-7 text-center">
                <Wallet size={22} className="text-muted" />
                <p className="text-[13px] font-semibold">Nothing recorded yet</p>
                <p className="text-xs text-muted">When the money lands, record it here and your totals update.</p>
                {open && <MarkPaidButton demo={demo} info={markInfo} className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-[13px] font-semibold text-white"><Plus size={15} /> Record a payment</MarkPaidButton>}
              </div>
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {(inv.payments ?? []).map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-ok-soft text-ok"><Check size={15} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold">{m(p.amount)} · {PAID_BY.find((x) => x.value === p.method)?.label}</span>
                        <span className="block truncate text-[11px] text-muted">{niceDate(p.paid_on)}{p.note ? ` · ${p.note}` : ""}</span>
                      </span>
                      {demo ? null : (
                        <form action={deletePayment}>
                          <input type="hidden" name="id" value={p.id} /><input type="hidden" name="invoice_id" value={inv.id} />
                          <button aria-label="Remove this payment" title="Remove this payment" className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-danger"><Trash2 size={15} /></button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
                {open && left > 0 && <MarkPaidButton demo={demo} info={markInfo} className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-[13px] font-semibold hover:bg-subtle"><Plus size={15} /> Record another payment</MarkPaidButton>}
              </>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className={cx(card, "p-[18px]")}>
            <h2 className="text-[15px] font-semibold">{inv.status === "draft" ? "The link to send" : "The link you sent"}</h2>
            <div className="mt-2.5 flex items-center gap-2 rounded-[11px] bg-app py-1.5 pl-3 pr-1.5">
              <span className="min-w-0 flex-1 truncate text-xs font-semibold">{publicUrl.replace(/^https?:\/\//, "")}</span>
              <CopyButton text={publicUrl} />
            </div>
            <div className="mt-2.5 flex gap-2">
              <a href={publicUrl} target="_blank" rel="noopener noreferrer" className={cx(ghost, "flex-1")}><ExternalLink size={15} /> Open</a>
              <a href={`${publicUrl}?print=1`} target="_blank" rel="noopener noreferrer" className={cx(ghost, "flex-1")}><Download size={15} /> PDF</a>
            </div>
            <div className="relative mt-3.5 h-[260px] overflow-hidden rounded-xl bg-[#ECEAE3]" aria-hidden>
              <div className="pointer-events-none absolute left-1/2 top-3 w-[520px] origin-top -translate-x-1/2 scale-[0.52]">
                <InvoicePaper inv={inv} client={inv.client ?? null} owner={owner} pay={pay} look={look} paid={paid} />
              </div>
            </div>
          </section>

          {clientStat && (
            <section className={cx(card, "space-y-3 p-[18px]")}>
              <Link href={`${base}/clients?c=${clientStat.id}`} className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-display text-sm font-bold text-white">{clientStat.name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{clientStat.name}</span>
                  <span className="block truncate text-[11px] text-muted">{clientStat.email || clientStat.phone || "No email or phone yet"}</span>
                </span>
              </Link>
              {([["Invoices", String(clientStat.invoices)], ["Paid you all time", clientStat.paid], ["Still owes", clientStat.owes], ["Usually pays in", clientStat.paysIn === null ? "—" : `${clientStat.paysIn} ${clientStat.paysIn === 1 ? "day" : "days"}`]] as const).map(([k, v]) => (
                <p key={k} className="flex items-center gap-2 text-xs"><span className="text-muted">{k}</span><span className="ml-auto font-semibold">{v}</span></p>
              ))}
            </section>
          )}

          <section className="flex flex-wrap gap-2">
            {act(duplicateInvoice, <><Copy size={14} /> Make a copy</>, cx(ghost, "text-xs"))}
            {inv.status === "cancelled"
              ? act(reopenInvoice, <><RotateCcw size={14} /> Open it again</>, cx(ghost, "text-xs"))
              : inv.status !== "paid" && act(cancelInvoice, <>Cancel this invoice</>, "inline-flex items-center gap-2 rounded-xl bg-[#FEF3F2] px-3.5 py-2 text-xs font-semibold text-danger hover:brightness-95", `Cancel ${inv.number}? Your client will see it was cancelled. You can open it again later.`)}
            {(inv.status === "cancelled" || inv.status === "draft") && act(deleteInvoice, <><Trash2 size={14} /> Delete</>, "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-danger hover:bg-[#FEF3F2]", `Delete ${inv.number} for good? This can’t be undone.`)}
          </section>
        </div>
      </div>
    </DashPage>
  );
}
