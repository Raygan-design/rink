import type { ReactNode } from "react";
import { PageAlert } from "@/components/PageAlert";
import Link from "next/link";
import { Ban, BellRing, Check, Download, ExternalLink, Mail, Pencil, Plus, RotateCcw, Trash2, Wallet, X } from "lucide-react";
import { cancelInvoice, deleteInvoice, deletePayment, reopenInvoice, unsendInvoice } from "@/app/dashboard/invoices/actions";
import { DashPage } from "@/components/dashboard/DashPage";
import { CopyButton } from "@/components/CopyButton";
import { ConfirmButton, type ConfirmText } from "@/components/invoices/ConfirmButton";
import { CLIENT_REMINDER_EMAILS } from "@/lib/reminders";
import { AutoRemind } from "@/components/invoices/AutoRemind";
import { DeleteInvoice } from "@/components/invoices/DeleteInvoice";
import { EditInvoiceLink } from "@/components/invoices/EditInvoiceLink";
import type { PaperOwner } from "@/components/invoices/InvoicePaper";
import { InvoiceSwitcher, type SwitchItem } from "@/components/invoices/InvoiceSwitcher";
import { MarkPaidButton } from "@/components/invoices/MarkPaid";
import { StatusPill } from "@/components/invoices/StatusPill";
import type { ClientStat } from "@/lib/invoice-summary";
import {
  daysBetween, dueText, isOpenStatus, money, niceDate, PAID_BY, paidSoFar, round2, shownStatus, todayISO, totals,
  type InvoiceLook, type InvoiceRow, type PayMethod,
  midSentence, whatsappDigits,
} from "@/lib/invoices";
import { cx } from "@/lib/utils";
import { ClientDot } from "@/components/invoices/ClientDot";

const card = "rounded-[20px] border border-line bg-surface";
const ghost = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-[13px] font-semibold hover:bg-subtle md:min-h-0";

type Tone = "ok" | "bad" | "todo" | "info";
interface Event { at: string; title: string; sub: string; tone: Tone }

/** One invoice after it is sent: how much is still owed, what has happened, and the money that came in. */
export function InvoiceDetail({
  inv, owner, pay, look, switchItems, publicUrl, clientStat, demo, canUnsend = false, base = "/dashboard/invoices", record, error, sums, today: todayProp, tz = "Africa/Accra",
}: {
  /** "Back to draft" is offered: only while paid plans are off (once they are on, a sent invoice stays sent) */
  canUnsend?: boolean;
  /** the viewer's time zone, so moments read right in Nigeria, Kenya and South Africa too (the server runs in UTC) */
  tz?: string;
  /** today in the owner's time zone (YYYY-MM-DD) */
  today?: string;
  inv: InvoiceRow; owner: PaperOwner; pay: PayMethod[]; look: InvoiceLook; switchItems: SwitchItem[];
  publicUrl: string; clientStat: ClientStat | null; demo?: boolean; base?: string;
  /** open "Mark as paid" straight away (from a notification) */
  record?: boolean;
  error?: string;
  /** your totals, for the delete warning */
  sums?: { currency: string; allTime: number; paidThisMonth: number };
}) {
  const today = todayProp ?? todayISO();
  const status = shownStatus(inv, today);
  // "late before" means other times: this invoice being late now is shown at the top already
  const lateBefore = Math.max(0, (clientStat?.lateCount ?? 0) - (status === "overdue" ? 1 : 0));
  const t = totals(inv);
  const paid = paidSoFar(inv);
  const left = Math.max(0, round2(t.total - paid));
  const m = (n: number) => money(inv.currency, n);
  const open = isOpenStatus(status);
  const month = today.slice(0, 7);
  const paidThisMonth = (inv.payments ?? []).filter((p) => p.paid_on.slice(0, 7) === month).reduce((s, p) => s + p.amount, 0);
  const markInfo = { id: inv.id, number: inv.number, client: inv.client?.name ?? "", currency: inv.currency, left, claimAmount: inv.client_paid_amount ? Number(inv.client_paid_amount) : null, claimRef: inv.client_paid_ref ?? "" };
  const name = inv.client?.name;
  const only = (inv.payments ?? []).length === 1 ? (inv.payments ?? [])[0] : null;
  /** what "Mark as not paid" asks before it removes a payment (the invoice goes back to still owed) */
  const undoText = (amount: number) => ({ title: `Remove this payment of ${m(amount)}?`, body: "The invoice goes back to still owed.", confirm: "Remove payment", keep: "Keep it", danger: true });

  // "7 Nov · 10:12" for moments, "14 Nov" for days (Figma F8)
  // a day (no time) is shown as that day; a moment is shown in the viewer's own time zone
  const day = (iso: string) => iso.length === 10
    ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
    : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz });
  const stamp = (iso: string) => `${day(iso)} · ${new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz })}`;
  const ago = (d: string) => { const n = daysBetween(d, today); return n === 0 ? "today" : n > 0 ? `${n} ${n === 1 ? "day" : "days"} ago` : `in ${-n} ${n === -1 ? "day" : "days"}`; };

  const events: Event[] = [{ at: inv.created_at, title: "Made", sub: stamp(inv.created_at), tone: "ok" }];
  if (inv.sent_at) events.push({ at: inv.sent_at, title: "Sent", sub: stamp(inv.sent_at), tone: "ok" });
  if (inv.first_seen_at) events.push({ at: inv.first_seen_at, title: `Opened${name ? ` by ${name}` : ""}`, sub: `${day(inv.first_seen_at)} · seen ${inv.views === 1 ? "once" : `${inv.views} times`}`, tone: "ok" });
  if (inv.client_says_paid_at) events.push({ at: inv.client_says_paid_at, title: `${name ?? "Your client"} says they have paid`, sub: `${day(inv.client_says_paid_at)}${inv.client_paid_amount ? ` · ${m(Number(inv.client_paid_amount))}` : ""}${inv.client_paid_ref ? ` · reference “${inv.client_paid_ref}”` : ""} · check, then record it`, tone: "info" });
  for (const e of inv.reminder_log ?? []) if (!e.skipped) events.push({ at: e.at, title: `Reminder emailed to ${name ?? "your client"}`, sub: `${day(e.at)} · automatic`, tone: "info" });
  for (const p of inv.payments ?? []) events.push({ at: `${p.paid_on}T12:00:00`, title: `${m(p.amount)} received`, sub: `${day(p.paid_on)} · ${PAID_BY.find((x) => x.value === p.method)?.label ?? "Other"}`, tone: "ok" });
  if (inv.status === "cancelled" && inv.cancelled_at) events.push({ at: inv.cancelled_at, title: "Cancelled", sub: stamp(inv.cancelled_at), tone: "bad" });
  if (open && inv.due_date) {
    const late = inv.due_date < today;
    events.push({ at: `${inv.due_date}T23:00:00`, title: late ? "Due date passed" : "Due", sub: `${day(inv.due_date)} · ${ago(inv.due_date)}`, tone: late ? "bad" : "todo" });
  }
  events.sort((a, b) => (a.at < b.at ? -1 : 1));
  if (inv.status === "paid") events.push({ at: inv.paid_at ?? "", title: "Paid in full", sub: inv.paid_at ? day(inv.paid_at) : "", tone: "ok" });
  else if (open) events.push({ at: "", title: "Paid", sub: "not yet", tone: "todo" });

  const reminder = `Hi${name ? ` ${name}` : ""}, a friendly reminder about invoice ${inv.number} for ${m(left)}${inv.due_date ? `, ${midSentence(dueText(inv, today))}` : ""}. You can see it and pay here: ${publicUrl}\n\nThank you,\n${owner.name}`;
  const wa = `https://wa.me/${whatsappDigits(inv.client?.phone ?? "", inv.currency)}?text=${encodeURIComponent(reminder)}`;
  const mail = `mailto:${encodeURIComponent(inv.client?.email ?? "")}?subject=${encodeURIComponent(`Reminder: invoice ${inv.number}`)}&body=${encodeURIComponent(reminder)}`;

  const act = (action: (fd: FormData) => Promise<void>, children: ReactNode, cls: string, ask?: ConfirmText, icon?: ReactNode) => ask
    ? <ConfirmButton text={ask} action={action} id={inv.id} demo={demo} icon={icon} className={cls}>{children}</ConfirmButton>
    : demo
    ? <button type="button" className={cls}>{children}</button>
    : <form action={action}><input type="hidden" name="id" value={inv.id} /><button className={cls}>{children}</button></form>;

  return (
    <DashPage demo={demo}
      max="max-w-[1180px]"
      title={<span className="flex min-w-0 items-center gap-2.5">
        <InvoiceSwitcher current={inv.id} items={switchItems} demo={demo} />
        <StatusPill status={status} />
      </span>}
      actions={<>
        <EditInvoiceLink href={`${base}/${inv.id}/edit`} number={inv.number} paid={inv.status === "paid"} label="Edit" title="Edit" className={ghost}><Pencil size={15} /><span className="hidden xl:inline"> Edit</span></EditInvoiceLink>
        {open && <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp reminder" title="WhatsApp reminder" className={cx(ghost, "max-lg:hidden")}><BellRing size={15} /><span className="hidden xl:inline"> WhatsApp reminder</span></a>}
        {open && <a href={mail} aria-label="Email reminder" title="Email reminder" className={cx(ghost, "max-lg:hidden")}><Mail size={15} /><span className="hidden xl:inline"> Email reminder</span></a>}
        {open && left > 0 && (
          <MarkPaidButton demo={demo} info={markInfo} startOpen={record} className="hit inline-flex items-center gap-2 rounded-xl bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:brightness-95">
            <Check size={15} /> Mark as paid
          </MarkPaidButton>
        )}
      </>}
      phoneActions={<>
        {open && left > 0 && (
          <MarkPaidButton demo={demo} info={markInfo} startOpen={record} className="hit inline-flex items-center gap-2 rounded-xl bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:brightness-95">
            <Check size={15} /> Mark as paid
          </MarkPaidButton>
        )}
        <EditInvoiceLink href={`${base}/${inv.id}/edit`} number={inv.number} paid={inv.status === "paid"} className={ghost}><Pencil size={15} /> Edit</EditInvoiceLink>
        {open && <a href={wa} target="_blank" rel="noopener noreferrer" className={ghost}><BellRing size={15} /> WhatsApp reminder</a>}
        {open && <a href={mail} className={ghost}><Mail size={15} /> Email reminder</a>}
      </>}
    >

      {error && <PageAlert message={error} className="mb-4" />}
      {/* on a tablet the two reminders do not fit in the bar next to the title, so they sit here */}
      {open && (
        <div className="mb-4 hidden gap-2 md:flex lg:hidden">
          <a href={wa} target="_blank" rel="noopener noreferrer" className={ghost}><BellRing size={15} /> WhatsApp reminder</a>
          <a href={mail} className={ghost}><Mail size={15} /> Email reminder</a>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_336px]">
        <div className="min-w-0 space-y-4">
          {/* how much */}
          <section className={cx(card, "p-5 md:px-6")}>
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1 md:pt-6">
                <p className="text-xs font-medium text-muted">{inv.status === "paid" ? "Paid in full" : inv.status === "cancelled" ? "Cancelled" : "Still owed"}</p>
                <p className={cx("mt-1 font-display text-4xl font-bold md:text-[40px]", inv.status === "cancelled" && "text-muted line-through")}>{m(inv.status === "paid" ? t.total : left)}</p>
                <p className={cx("mt-1 text-[13px] font-semibold", status === "overdue" ? "text-danger" : inv.status === "paid" ? "text-ok-ink" : "text-muted")}>
                  {status === "overdue" && inv.due_date ? `${dueText(inv, today)} · was due ${niceDate(inv.due_date)}` : dueText(inv, today)}
                </p>
              </div>
              <a href={publicUrl} target="_blank" rel="noopener noreferrer" aria-label="Open the invoice" className="hidden shrink-0 sm:block lg:hidden xl:block"><MiniPaper inv={inv} owner={owner} look={look} /></a>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-subtle" aria-hidden>
              <i className="block h-full rounded-full bg-ok" style={{ width: `${t.total ? Math.min(100, (paid / t.total) * 100) : 0}%` }} />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs">
              <span className="text-muted">Paid {m(paid)}</span>
              {inv.status !== "paid" && <span className="font-semibold">Left to pay {m(left)}</span>}
              <span className="ml-auto text-muted">{inv.sent_at ? `Sent ${day(inv.sent_at)}` : inv.status === "draft" ? "Not sent yet" : `Total ${m(t.total)}`}</span>
            </div>
            {paid > 0 && inv.status !== "cancelled" && (
              <p className="mt-2 text-xs text-muted">
                {only
                  ? <ConfirmButton action={deletePayment} id={only.id} fields={{ invoice_id: inv.id }} demo={demo} icon={<RotateCcw size={20} />} text={undoText(only.amount)} className="inline font-semibold text-ink underline underline-offset-2 hover:text-accent">Not paid? Undo this payment</ConfirmButton>
                  : <a href="#money-received" className="font-semibold text-ink underline underline-offset-2 hover:text-accent">Not paid? Undo a payment</a>}
              </p>
            )}
          </section>

          {/* timeline */}
          <section className={cx(card, "p-5 md:px-6")}>
            <h2 className="mb-3.5 text-[15px] font-semibold">What has happened</h2>
            <ol>
              {events.map((e, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex flex-col items-center">
                    <span className={cx("grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full",
                      e.tone === "ok" ? "bg-ok-soft text-ok-ink" : e.tone === "bad" ? "bg-[#FEF3F2] text-danger" : e.tone === "info" ? "bg-accent-soft text-accent" : "bg-subtle")}>
                      {e.tone === "ok" ? <Check size={11} strokeWidth={3} /> : e.tone === "bad" ? <X size={10} strokeWidth={3} /> : e.tone === "info" ? <BellRing size={10} /> : null}
                    </span>
                    {i < events.length - 1 && <i className="block w-0.5 flex-1 bg-line" />}
                  </span>
                  <span className={cx("min-w-0", i < events.length - 1 && "pb-4")}>
                    <span className={cx("block text-[13px] font-semibold", e.tone === "todo" && "text-muted")}>{e.title}</span>
                    <span className={cx("block text-xs", e.tone === "bad" ? "text-danger" : "text-muted")}>{e.sub}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* money received */}
          <section id="money-received" className={cx(card, "scroll-mt-20 p-5 md:px-6")}>
            <div className="mb-3.5 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold">Money received</h2>
              <span className="ml-auto text-xs text-muted">{m(paid)} of {m(t.total)}</span>
            </div>
            {(inv.payments ?? []).length === 0 ? (
              <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-line px-5 py-7 text-center">
                <Wallet size={22} className="text-muted" />
                <p className="text-[13px] font-semibold">Nothing recorded yet</p>
                <p className="text-xs text-muted">When the money lands, record it here and your totals update.</p>
                {open && <MarkPaidButton demo={demo} info={markInfo} className="hit mt-1 inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-[13px] font-semibold text-white"><Plus size={15} /> Record a payment</MarkPaidButton>}
              </div>
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {(inv.payments ?? []).map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-ok-soft text-ok-ink"><Check size={15} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold">{m(p.amount)} · {PAID_BY.find((x) => x.value === p.method)?.label}</span>
                        <span className="block truncate text-xs text-muted">{niceDate(p.paid_on)}{p.note ? ` · ${p.note}` : ""}</span>
                      </span>
                      {(
                        <ConfirmButton action={deletePayment} id={p.id} fields={{ invoice_id: inv.id }} demo={demo} icon={<RotateCcw size={20} />}
                          text={undoText(p.amount)}
                          className={cx(ghost, "h-9 min-h-9 shrink-0 whitespace-nowrap px-3 max-md:min-h-11")}><RotateCcw size={14} aria-hidden /> <span>{(inv.payments ?? []).length === 1 ? "Mark as not paid" : "Undo this payment"}</span></ConfirmButton>
                      )}
                    </li>
                  ))}
                </ul>
                {open && left > 0 && <MarkPaidButton demo={demo} info={markInfo} className="hit mt-2 inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-[13px] font-semibold hover:bg-subtle"><Plus size={15} /> Record another payment</MarkPaidButton>}
              </>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className={cx(card, "p-5")}>
            <h2 className="text-[15px] font-semibold">{inv.status === "draft" ? "The link to send" : "The link you sent"}</h2>
            <div className="mt-2.5 flex items-center gap-2 rounded-[11px] bg-app py-1.5 pl-3 pr-1.5">
              <span className="min-w-0 flex-1 truncate text-xs font-semibold">{publicUrl.replace(/^https?:\/\//, "")}</span>
              <CopyButton text={publicUrl} />
            </div>
            <div className="mt-2.5 flex gap-2">
              <a href={publicUrl} target="_blank" rel="noopener noreferrer" className={cx(ghost, "flex-1")}><ExternalLink size={15} /> Open</a>
              <a href={`${publicUrl}?print=1`} target="_blank" rel="noopener noreferrer" className={cx(ghost, "flex-1")}><Download size={15} /> PDF</a>
            </div>
            <EditInvoiceLink href={`${base}/${inv.id}/edit`} number={inv.number} paid={inv.status === "paid"} className={cx(ghost, "mt-2 w-full")}><Pencil size={15} /> Edit invoice</EditInvoiceLink>
          </section>

          {CLIENT_REMINDER_EMAILS && open && <AutoRemind id={inv.id} on={Boolean(inv.auto_remind)} name={name} email={inv.client?.email ?? ""} demo={demo} />}

          {clientStat && (
            <section className={cx(card, "space-y-3 p-5")}>
              <Link href={`${base}/clients?c=${clientStat.id}`} className="flex items-center gap-2.5 max-md:min-h-11">
                <ClientDot name={clientStat.name} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{clientStat.name}</span>
                  <span className="block truncate text-xs text-muted">{clientStat.email || clientStat.phone || "No email or phone yet"}</span>
                </span>
              </Link>
              {([["Invoices", String(clientStat.invoices)], ["Paid all time", clientStat.paid], ["Late before", lateBefore === 0 ? "Never" : lateBefore === 1 ? "1 time" : `${lateBefore} times`], ["Usually pays in", clientStat.paysIn === null ? "—" : `${clientStat.paysIn} ${clientStat.paysIn === 1 ? "day" : "days"}`]] as const).map(([k, v]) => (
                <p key={k} className="flex items-center gap-2 text-xs"><span className="text-muted">{k}</span><span className="ml-auto font-semibold">{v}</span></p>
              ))}
            </section>
          )}

          {/* the client was removed from the list: the invoice still says who it was sent to (the copy made when it went out) */}
          {!clientStat && inv.client && inv.client.name && (
            <section className={cx(card, "flex items-center gap-2.5 p-5")}>
              <ClientDot name={inv.client.name} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{inv.client.name}</span>
                <span className="block truncate text-xs text-muted">{[inv.client.email, inv.client.phone].filter(Boolean).join(" · ") || "No email or phone"}</span>
                <span className="mt-0.5 block text-xs text-muted">Removed from your clients. This invoice keeps the details it was sent with.</span>
              </span>
            </section>
          )}

          <section className="flex flex-col gap-2 [&>form>button]:w-full">
            {/* with paid plans on there is no way back to a draft: a sent invoice stays sent (it keeps its client and number). If it went out by mistake, cancel it. */}
            {canUnsend && inv.status === "sent" && !(paid > 0) && act(unsendInvoice, <><RotateCcw size={14} /> Back to draft</>, cx(ghost, "text-xs"), { title: `Take ${inv.number} back to a draft?`, body: "Your client won't be able to open the link until you send it again. You can send it again whenever you like.", confirm: "Back to draft", keep: "Keep it sent" }, <RotateCcw size={20} />)}
            {inv.status === "cancelled"
              ? act(reopenInvoice, <><RotateCcw size={14} /> Open it again</>, cx(ghost, "text-xs"))
              : inv.status !== "paid" && paid > 0
              ? <p className="rounded-xl bg-app px-3.5 py-2.5 text-xs text-muted">This invoice has payments. Refund or remove them first to cancel it.</p>
              : inv.status !== "paid" && act(cancelInvoice, <>Cancel this invoice</>, "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 max-md:min-h-11 text-[13px] font-semibold text-danger hover:bg-[#FEE4E2]", { title: `Cancel ${inv.number}?`, body: "Your client will see it was cancelled. You can open it again later.", confirm: "Cancel invoice", keep: "Keep it", danger: true }, <Ban size={20} />)}
            <DeleteInvoice id={inv.id} number={inv.number} client={inv.status !== "draft" ? name : undefined} demo={demo}
              paidLabel={paid > 0 ? m(paid) : undefined}
              changes={paid > 0 && sums && sums.currency === inv.currency ? [
                ["Paid all time", m(sums.allTime), m(Math.max(0, sums.allTime - paid))],
                ...(paidThisMonth > 0 ? [["Paid this month", m(sums.paidThisMonth), m(Math.max(0, sums.paidThisMonth - paidThisMonth))] as [string, string, string]] : []),
                ...(clientStat ? [[`${clientStat.name}, paid you`, m(clientStat.paidMain), m(Math.max(0, clientStat.paidMain - paid))] as [string, string, string]] : []),
              ] : []}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 max-md:min-h-11 text-xs font-semibold text-danger hover:bg-[#FEE4E2]">
              <Trash2 size={14} /> Delete this invoice
            </DeleteInvoice>
          </section>
        </div>
      </div>
    </DashPage>
  );
}

/** The small invoice in the corner of "Still owed" (Figma F8). Tap it to open the real one. */
function MiniPaper({ inv, owner, look }: { inv: InvoiceRow; owner: PaperOwner; look: InvoiceLook }) {
  const t = totals(inv);
  const first = inv.items.find((i) => i.title.trim());
  const band = look.template === "bold" ? look.colour : look.template === "classic" ? "#14130F" : "#FFFFFF";
  const on = look.template === "clean" ? "#14130F" : "#FFFFFF";
  return (
    <span className="block w-[160px] overflow-hidden rounded-[10px] border border-line bg-white shadow-[0_6px_16px_rgba(0,0,0,0.08)]">
      <span className="flex items-center gap-1.5 px-2.5 py-2" style={{ background: band, color: on }}>
        <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white text-[8px] font-bold" style={{ color: look.colour }}>{(owner.name || "?").slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0 flex-1 truncate text-[8px] font-bold">{owner.name}</span>
        <span className="text-[7px] font-semibold opacity-90">{inv.number}</span>
      </span>
      <span className="block space-y-1 px-2.5 py-2">
        <span className="block truncate text-[7px] font-semibold">{inv.client?.name ?? "No client yet"}</span>
        {first && <span className="flex text-[6px]"><span className="flex-1 truncate text-muted">{first.title}</span><span className="font-semibold">{money(inv.currency, first.qty * first.price)}</span></span>}
        <i className="block h-[3px] w-4/5 rounded bg-subtle" />
        <i className="block h-[3px] w-3/5 rounded bg-subtle" />
        <span className="flex items-baseline border-t border-subtle pt-1.5"><span className="flex-1 text-[6px] text-muted">Total</span><span className="font-display text-xs font-bold">{money(inv.currency, t.total)}</span></span>
      </span>
    </span>
  );
}
