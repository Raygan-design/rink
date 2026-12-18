import Link from "next/link";
import { PageAlert } from "@/components/PageAlert";
import { Lock, Plus, Trash2, UserPlus } from "lucide-react";
import { Illustration } from "@/components/Illustration";
import { addClientForm, deleteClient, updateClient } from "@/app/dashboard/invoices/actions";
import { DashPage } from "@/components/dashboard/DashPage";
import { SectionTabs } from "@/components/dashboard/SectionTabs";
import { ClientsTable } from "@/components/invoices/ClientsTable";
import { ConfirmButton } from "@/components/invoices/ConfirmButton";
import { INVOICE_TABS, NewInvoiceButton } from "@/components/invoices/InvoicesScreen";
import { LockTag, LockTrigger } from "@/components/plan/PlanLock";
import { PlanIcon } from "@/components/plan/PlanIcon";
import { noticeBtn, PlanNotice } from "@/components/plan/PlanBits";
import { INCLUDED, limitCopy, lockButton } from "@/lib/plan-copy";
import { removeBody } from "@/lib/invoice-copy";
import { GateButton } from "@/components/plan/UpgradeDialog";
import type { Gate } from "@/lib/plan-gate";
import { StatusPill } from "@/components/invoices/StatusPill";
import type { ClientStat, InvoiceListRow } from "@/lib/invoice-summary";
import { cx } from "@/lib/utils";
import { ClientDot } from "@/components/invoices/ClientDot";

const card = "rounded-[20px] border border-line bg-surface";
const input = "min-h-11 w-full rounded-[11px] border border-line bg-surface px-3 py-2.5 text-[13px] placeholder:text-muted/70 focus:border-ink";

/** Clients: the people you bill again and again. Pick one to see what they paid and what they still owe. */
export function ClientsScreen({ clients, selected, adding, error, demo, notice, limited, gate, clientLimit }: {
  clients: ClientStat[]; selected: { stat: ClientStat; rows: InvoiceListRow[] } | null; adding: boolean; error?: string; demo?: boolean; notice?: string; limited?: string;
  /** plan lock: a Free plan cannot save clients (Figma I3) */ gate?: Gate;
  /** Starter: how many clients are saved of how many the plan keeps */ clientLimit?: { used: number; max: number };
}) {
  const locked = !!gate?.locked;
  const full = !!clientLimit && clientLimit.used >= clientLimit.max;
  const base = demo ? "/demo/dash/invoices" : "/dashboard/invoices";
  // with no clients yet the screen is the first-time card (Figma Clients · First time); "Add your first client" opens the form
  const showForm = adding && !locked && !full;
  const noneYet = clients.length === 0;

  return (
    <DashPage demo={demo}
      tight
      title="Invoices"
      centre={<SectionTabs items={INVOICE_TABS("clients", base, locked && !gate?.former)} />}
      actions={<>
        {locked && gate ? (gate.former
          ? <GateButton gate={gate} variant="header" lockLabel="Add a client" className="hit inline-flex items-center gap-[7px] whitespace-nowrap rounded-[11px] bg-accent px-3.5 py-[9px] text-[13px] font-semibold text-white"><Plus size={16} /> Add a client</GateButton>
          // never paid: the window is about saved clients ("Unlock saved clients"), not invoices
          : <LockTrigger lock="clients" className="hit inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-4 py-[9px] text-[13px] font-semibold text-white hover:bg-ink/90"><Lock size={15} strokeWidth={2.4} aria-hidden className="text-accent" /> Upgrade</LockTrigger>) : full ? <LockTrigger lock="moreClients" className="hit inline-flex items-center gap-[7px] whitespace-nowrap rounded-[11px] bg-accent px-3.5 py-[9px] text-[13px] font-semibold text-white hover:brightness-95"><Lock size={15} strokeWidth={2.4} aria-hidden /> <span>Upgrade<span className="max-md:hidden"> to Pro</span></span></LockTrigger> : <Link href={`${base}/clients?add=1`} className="hit inline-flex items-center gap-[7px] whitespace-nowrap rounded-[11px] bg-accent px-3.5 py-[9px] text-[13px] font-semibold text-white hover:brightness-95"><Plus size={16} /> <span>Add<span className="max-md:hidden"> a client</span></span></Link>}
      </>}
    >
      {notice && <PageAlert tone="notice" param="notice" message={notice} className="mb-5" />}
      {error && <PageAlert message={error} className="mb-5" />}
      {limited && <PageAlert tone="notice" param="notice" message={limited} className="mb-5" />}
      {locked && clients.length > 0 && (
        <PlanNotice tone="info" className="mb-5" icon={<PlanIcon name="clients" size={20} />} title="Your clients are all still here"
          action={gate?.former ? <GateButton gate={gate} plain className={noticeBtn}>Renew</GateButton> : <LockTrigger lock="clients" className={noticeBtn}>Upgrade</LockTrigger>}>
          Upgrade to add new ones.
        </PlanNotice>
      )}
      {full && clientLimit && (
        <PlanNotice tone="warn" className="mb-5" icon={<PlanIcon name="clients" size={20} />} title={limitCopy.clientsFull(clientLimit.max)}
          action={<LockTrigger lock="moreClients" className={noticeBtn}>Upgrade to Pro</LockTrigger>}>
          {limitCopy.clientsBody}
        </PlanNotice>
      )}

      <div className={cx("grid grid-cols-[minmax(0,1fr)] gap-4", (!noneYet || showForm) && "lg:grid-cols-[minmax(0,1fr)_360px]")}>
        <div className="min-w-0">
          {clients.length === 0 ? (
            <div className={cx(card, "relative min-h-[460px] overflow-hidden")}>
              {/* a faded table behind, so it is clear what will fill up */}
              <div aria-hidden>
                <div className="grid grid-cols-[1fr_90px_110px_110px] gap-3 border-b border-line bg-app px-5 py-3 text-xs font-medium text-muted max-sm:hidden"><span>Client</span><span>Invoices</span><span>Paid all time</span><span>Still waiting</span></div>
                {[120, 150, 110, 160, 130, 100].map((w, i) => (
                  <div key={i} className="flex items-center gap-3 border-b border-line px-5 py-3.5 last:border-b-0">
                    <i className="block size-8 shrink-0 rounded-full bg-subtle" />
                    <i className="block h-2.5 rounded-full bg-subtle" style={{ width: w }} />
                    <span className="ml-auto flex gap-6 max-sm:hidden"><i className="block h-2.5 w-10 rounded-full bg-subtle" /><i className="block h-2.5 w-12 rounded-full bg-subtle" /><i className="block h-2.5 w-12 rounded-full bg-subtle" /></span>
                  </div>
                ))}
              </div>
              <div className="absolute inset-0 flex items-start justify-center p-4 pt-8 md:pt-12">
                <div className="flex w-full max-w-[508px] flex-col items-center gap-3 rounded-[20px] border border-line bg-surface px-6 py-6 text-center shadow-[0_8px_28px_rgba(20,19,15,0.1)] md:px-9 md:py-7">
                  <Illustration name="clients" className="w-[150px] md:w-[176px]" />
                  {locked && !gate?.former && <LockTag tag="Starter" />}
                  <h2 className="font-display text-2xl font-bold leading-8 md:text-[26px] md:leading-[33px]">{locked ? "Keep your clients in one place" : "Add your first client"}</h2>
                  <p className="text-sm leading-[21px] text-muted">Put the people you work for here once. Next time, an invoice is two taps.{locked ? ` ${INCLUDED}` : ""}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    {locked && gate
                      ? (gate.former
                        ? <GateButton gate={gate} lockLabel={lockButton("clients", gate.plan)} className="hit inline-flex h-10 items-center gap-2 rounded-[11px] bg-accent px-4 text-[13px] font-semibold text-white hover:brightness-95"><UserPlus size={15} /> Add your first client</GateButton>
                        : <LockTrigger lock="clients" className="hit inline-flex h-10 items-center gap-2 rounded-[11px] bg-accent px-4 text-[13px] font-semibold text-white hover:brightness-95"><UserPlus size={15} /> Add your first client</LockTrigger>)
                      : <Link href={`${base}/clients?add=1`} className="hit inline-flex h-10 items-center gap-2 rounded-[11px] bg-accent px-4 text-[13px] font-semibold text-white hover:brightness-95"><UserPlus size={15} /> Add your first client</Link>}
                    <NewInvoiceButton demo={demo} gate={gate} label="Make an invoice" className="h-10 rounded-[11px] border border-line !bg-surface px-4 text-[13px] !text-ink hover:!bg-app" />
                  </div>
                  <p className="text-xs text-muted">{locked ? "Your clients and what they owe show here once you upgrade." : "Clients also appear here by themselves when you make an invoice."}</p>
                </div>
              </div>
            </div>
          ) : <ClientsTable clients={clients} selected={selected?.stat.id ?? null} base={base} demo={demo} />}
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
                  <button type={demo ? "button" : "submit"} className="hit rounded-xl bg-ink px-4 py-2.5 text-[13px] font-semibold text-white">Save client</button>
                  {adding && clients.length > 0 && <Link href={`${base}/clients`} className="rounded-xl px-3 py-2.5 text-[13px] font-semibold text-muted hover:text-ink">Cancel</Link>}
                </div>
              </form>
            </section>
          )}

          {selected && !showForm && (
            <section className={cx(card, "space-y-4 p-5")}>
              <div className="flex items-center gap-3">
                <ClientDot name={selected.stat.name} size={44} />
                <span className="min-w-0">
                  <span className="block truncate font-display text-lg font-bold">{selected.stat.name}</span>
                  <span className="block truncate text-xs text-muted">{[selected.stat.email, selected.stat.phone].filter(Boolean).join(" · ") || "No email or phone yet"}</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[14px] bg-app px-3.5 py-3">
                  <p className="text-xs font-medium text-muted">Paid you</p>
                  <p className="mt-0.5 break-words font-display text-xl font-bold">{selected.stat.paid}</p>
                </div>
                <div className="rounded-[14px] bg-app px-3.5 py-3">
                  <p className="text-xs font-medium text-muted">Still owes</p>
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
                            <span className="block truncate text-xs text-muted">{r.what}</span>
                          </span>
                          <span className="font-display text-[13px] font-bold">{r.amount}</span>
                          <StatusPill status={r.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <NewInvoiceButton demo={demo} gate={gate} clientId={selected.stat.id} label={`New invoice for ${selected.stat.name}`} className="w-full" />
              <details className="group rounded-xl bg-app px-3.5 py-2.5">
                <summary className="flex min-h-11 cursor-pointer items-center text-xs font-semibold text-muted group-open:mb-2.5">Change their details</summary>
                <form action={demo ? undefined : updateClient} className="space-y-2">
                  <input type="hidden" name="id" value={selected.stat.id} />
                  <input name="name" defaultValue={selected.stat.name} required maxLength={80} aria-label="Name" className={input} />
                  <input name="email" type="email" defaultValue={selected.stat.email} maxLength={120} placeholder="Email" aria-label="Email" className={input} />
                  <input name="phone" defaultValue={selected.stat.phone} maxLength={40} placeholder="WhatsApp number with country code" aria-label="Phone" className={input} />
                  <button type={demo ? "button" : "submit"} className="hit rounded-[10px] bg-ink px-3.5 py-2 text-xs font-semibold text-white">Save</button>
                </form>
              </details>
              {!demo && (
                <ConfirmButton action={deleteClient} id={selected.stat.id} icon={<Trash2 size={20} />}
                  text={{ title: `Remove ${selected.stat.name}?`, body: removeBody(selected.rows.length, selected.rows.filter((r) => r.status === "draft").length), confirm: "Remove client", keep: "Keep client", danger: true }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-danger hover:bg-[#FEE4E2]">
                  <Trash2 size={13} /> Remove client
                </ConfirmButton>
              )}
            </section>
          )}
        </div>
      </div>
    </DashPage>
  );
}
