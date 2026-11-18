import Link from "next/link";
import { Plus, Trash2, Users } from "lucide-react";
import { addClientForm, deleteClient, updateClient } from "@/app/dashboard/invoices/actions";
import { SectionTabs } from "@/components/dashboard/SectionTabs";
import { ClientsTable } from "@/components/invoices/ClientsTable";
import { ConfirmButton } from "@/components/invoices/ConfirmButton";
import { INVOICE_TABS, NewInvoiceButton } from "@/components/invoices/InvoicesScreen";
import { StatusPill } from "@/components/invoices/StatusPill";
import type { ClientStat, InvoiceListRow } from "@/lib/invoice-summary";
import { cx } from "@/lib/utils";

const card = "rounded-[20px] border border-line bg-surface";
const input = "w-full rounded-[11px] border border-line bg-surface px-3 py-2.5 text-[13px] placeholder:text-muted/70 focus:border-ink";

/** Clients: the people you bill again and again. Pick one to see what they paid and what they still owe. */
export function ClientsScreen({ clients, selected, adding, error, demo, notice }: {
  clients: ClientStat[]; selected: { stat: ClientStat; rows: InvoiceListRow[] } | null; adding: boolean; error?: string; demo?: boolean; notice?: string;
}) {
  const base = demo ? "/demo/invoices" : "/dashboard/invoices";
  const showForm = adding || clients.length === 0;

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="min-w-[min(100%,260px)] flex-1">
          <h1 className="font-display text-3xl font-bold md:text-4xl">Invoices</h1>
          <p className="mt-1.5 text-sm text-muted">Your clients: pick them when you make an invoice, and see what each one has paid you.</p>
        </div>
        <SectionTabs items={INVOICE_TABS("clients", base)} />
        <Link href={`${base}/clients?add=1`} className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95"><Plus size={16} /> Add a client</Link>
      </div>
      {notice && <p role="status" className="mb-5 rounded-2xl bg-[#FFF4D6] p-5 text-sm font-medium text-[#7A5A00]">{notice}</p>}
      {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {clients.length === 0 ? (
            <div className={cx(card, "grid place-items-center gap-2 px-6 py-12 text-center")}>
              <Users size={26} className="text-muted/60" />
              <p className="text-sm font-semibold">No clients yet</p>
              <p className="max-w-sm text-xs text-muted">Clients are saved the first time you make an invoice for them. You can also add them here.</p>
            </div>
          ) : <ClientsTable clients={clients} selected={selected?.stat.id ?? null} base={base} />}
        </div>

        <div className="space-y-4">
          {showForm && (
            <section className={cx(card, "p-5")}>
              <h2 className="text-[15px] font-semibold">Add a client</h2>
              <form action={demo ? undefined : addClientForm} className="mt-3 space-y-2.5">
                <input name="name" required maxLength={80} placeholder="Name, e.g. Kwame Studios" aria-label="Name" className={input} />
                <input name="email" type="email" maxLength={120} placeholder="Email (optional)" aria-label="Email" className={input} />
                <input name="phone" maxLength={40} inputMode="tel" placeholder="WhatsApp number with country code (optional)" aria-label="Phone" className={input} />
                <div className="flex items-center gap-2 pt-1">
                  <button type={demo ? "button" : "submit"} className="rounded-xl bg-ink px-4 py-2.5 text-[13px] font-semibold text-white">Save client</button>
                  {adding && clients.length > 0 && <Link href={`${base}/clients`} className="rounded-xl px-3 py-2.5 text-[13px] font-semibold text-muted hover:text-ink">Cancel</Link>}
                </div>
              </form>
            </section>
          )}

          {selected && !showForm && (
            <section className={cx(card, "space-y-4 p-5")}>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink font-display text-lg font-bold text-white">{selected.stat.name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-lg font-bold">{selected.stat.name}</span>
                  <span className="block truncate text-[11px] text-muted">{[selected.stat.email, selected.stat.phone].filter(Boolean).join(" · ") || "No email or phone yet"}</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[14px] bg-app px-3.5 py-3">
                  <p className="text-[11px] font-medium text-muted">Paid you</p>
                  <p className="mt-0.5 break-words font-display text-xl font-bold">{selected.stat.paid}</p>
                </div>
                <div className="rounded-[14px] bg-app px-3.5 py-3">
                  <p className="text-[11px] font-medium text-muted">Still owes</p>
                  <p className={cx("mt-0.5 break-words font-display text-xl font-bold", selected.stat.owes !== "—" && (selected.stat.late ? "text-danger" : "text-accent"))}>{selected.stat.owes}</p>
                </div>
              </div>
              <p className="flex text-xs text-muted">
                <span>{selected.stat.paysIn === null ? "No paid invoices yet" : `Usually pays in ${selected.stat.paysIn} ${selected.stat.paysIn === 1 ? "day" : "days"}`}</span>
                <span className="ml-auto">Client since {selected.stat.since}</span>
              </p>
              <div>
                <p className="mb-1 flex text-[13px] font-semibold">Their invoices <span className="ml-auto text-xs font-normal text-muted">{selected.rows.length}</span></p>
                {selected.rows.length === 0 ? <p className="py-2 text-xs text-muted">None yet.</p> : (
                  <ul className="divide-y divide-subtle">
                    {selected.rows.map((r) => (
                      <li key={r.id}>
                        <Link href={r.href} className="flex items-center gap-2.5 py-2.5">
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold">{r.number}</span>
                            <span className="block truncate text-[11px] text-muted">{r.what}</span>
                          </span>
                          <span className="font-display text-[13px] font-bold">{r.amount}</span>
                          <StatusPill status={r.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <NewInvoiceButton demo={demo} clientId={selected.stat.id} label={`New invoice for ${selected.stat.name}`} className="w-full" />
              <details className="group rounded-xl bg-app px-3.5 py-2.5">
                <summary className="cursor-pointer text-xs font-semibold text-muted group-open:mb-2.5">Change their details</summary>
                <form action={demo ? undefined : updateClient} className="space-y-2">
                  <input type="hidden" name="id" value={selected.stat.id} />
                  <input name="name" defaultValue={selected.stat.name} required maxLength={80} aria-label="Name" className={input} />
                  <input name="email" type="email" defaultValue={selected.stat.email} maxLength={120} placeholder="Email" aria-label="Email" className={input} />
                  <input name="phone" defaultValue={selected.stat.phone} maxLength={40} placeholder="WhatsApp number with country code" aria-label="Phone" className={input} />
                  <button type={demo ? "button" : "submit"} className="rounded-[10px] bg-ink px-3.5 py-2 text-xs font-semibold text-white">Save</button>
                </form>
              </details>
              {!demo && (
                <form action={deleteClient}>
                  <input type="hidden" name="id" value={selected.stat.id} />
                  <ConfirmButton question={`Remove ${selected.stat.name} from your clients? Their invoices stay.`} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-danger hover:bg-[#FEF3F2]">
                    <Trash2 size={13} /> Remove client
                  </ConfirmButton>
                </form>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
