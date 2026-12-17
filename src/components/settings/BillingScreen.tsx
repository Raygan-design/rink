"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { addMethod, cancelPlan, makeBackup, makeDefault, moreReceipts, payAgain, removeMethod, renameMethod, resumePlan, savePlanInterest, setCardFallback, startPlan, switchPeriod, switchPlan, testState, type BillingResult } from "@/app/dashboard/settings/billing-actions";
import { Dialog } from "@/components/Dialog";
import { SHORT } from "@/components/settings/SettingsParts";
import {
  canRemove, chargeFor, countryLine, countryName, dayLong, expiryState, fmtMoney, graceEndsOn, methodTitle, NETWORKS, perMonth, receiptNumber, subView, switchQuote,
  type Method, type Period, type Receipt, type Sub, type SubRow,
} from "@/lib/billing";
import { BRAND } from "@/lib/brand";
import { billingCurrency, PRICES, type BillingCurrency, type PaidPlan } from "@/lib/currency";

/** "save 18%": what paying yearly saves on this plan in this currency ("save up to 25%" for several plans). */
function saveTag(plans: PaidPlan[], c: BillingCurrency): string | undefined {
  const best = Math.max(...plans.map((k) => { const [y, m] = PRICES[c][k]; return Math.round((1 - y / m) * 100); }));
  return best > 0 ? `save ${plans.length > 1 ? "up to " : ""}${best}%` : undefined;
}
import { PLANS } from "@/lib/plans";
import { cx, revealOnOpen } from "@/lib/utils";

/**
 * Plan and billing (Figma D6b "Plan and billing" + the "D6b · Plan ·" and "D6b · Methods ·" frames).
 * A short summary page. The list of plans, paying, adding a way to pay, managing billing and cancelling are
 * windows (a sheet from the bottom on a phone). While no payment provider is connected a payment is pretend and
 * only works outside the live site (`testMode`); on the live site choosing a plan saves the pick (nothing is charged).
 */
export interface BillingProps { country: string | null; sub: Sub | null; methods: Method[]; receipts: Receipt[]; moreReceipts?: boolean; testMode: boolean; email: string }

const REFUND = `Need a refund? Email support@${BRAND.host} within 7 days of paying.`;
/** A 44px (at least) invisible tap area around small controls, without changing how they look. */
const hit = "relative before:absolute before:left-1/2 before:top-1/2 before:h-[max(100%,44px)] before:w-[max(100%,44px)] before:-translate-x-1/2 before:-translate-y-1/2 before:content-['']";

type Win =
  | { t: "plans" } | { t: "pay"; plan: PaidPlan; period: Period; method?: string } | { t: "add"; then?: { plan: PaidPlan; period: Period } | "manage" }
  | { t: "manage" } | { t: "cancel" } | { t: "another" } | { t: "remove"; id: string } | { t: "blockDefault"; id: string }
  | { t: "blockOnly"; id: string } | { t: "rename"; id: string } | { t: "confirm"; text: string; run: () => Promise<BillingResult> };

const PLAN_NAME: Record<string, string> = { starter: "Starter", pro: "Pro", studio: "Pro" };
const btn = `${hit} rounded-[10px] px-4 py-2.5 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50`;
const dark = `${btn} bg-ink text-white hover:opacity-90`;
const light = `${btn} border border-[#d5d7da] bg-surface text-ink hover:bg-subtle`;
const orange = `${btn} bg-accent text-white hover:opacity-90`;
const danger = `${btn} bg-danger text-white hover:opacity-90`;
const wide = "w-full min-h-11 text-sm";
const card = "flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5";

function Note({ tone, title, children, action }: { tone: "ok" | "warn" | "bad" | "info"; title: string; children?: ReactNode; action?: ReactNode }) {
  const t = { ok: ["bg-ok-soft border-[#ABEFC6]", "bg-ok-ink", "✓"], warn: ["bg-[#FFFAEB] border-[#FEDF89]", "bg-[#B54708]", "!"], bad: ["bg-[#FEF3F2] border-[#FDA29B]", "bg-danger", "!"], info: ["bg-subtle border-line", "bg-ink", "i"] }[tone];
  return (
    <div className={cx("flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-3", t[0])}>
      <span className={cx("grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full text-xs font-bold text-white", t[1])} aria-hidden>{t[2]}</span>
      <div className="min-w-[200px] flex-1"><p className="text-[13px] font-semibold">{title}</p>{children && <p className="text-[13px] text-muted">{children}</p>}</div>
      {action}
    </div>
  );
}
function Pill({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "dark" | "bad" | "warn" | "ok" }) {
  const c = { muted: "bg-subtle text-muted", dark: "bg-ink text-white", bad: "bg-[#FEF3F2] text-danger", warn: "bg-[#FFFAEB] text-[#B54708]", ok: "bg-ok-soft text-ok-ink" }[tone];
  return <span className={cx("shrink-0 rounded-full px-2 py-[3px] text-xs font-semibold leading-[15px]", c)}>{children}</span>;
}
function Brand({ m }: { m: Pick<Method, "brand"> }) {
  const d: Record<string, [string, string, string]> = { visa: ["bg-[#1A3380] text-white", "VISA", ""], mastercard: ["border border-line bg-subtle text-[#EB5A2D]", "MC", ""], mtn: ["bg-[#F5C518] text-ink", "MoMo", ""], telecel: ["bg-[#E60000] text-white", "Telecel", ""], airteltigo: ["bg-[#D71920] text-white", "AT", ""] };
  const x = d[m.brand] ?? d.visa;
  return <span className={cx("grid h-[30px] w-11 shrink-0 place-items-center rounded-md text-[10px] font-bold", x[0])} aria-hidden>{x[1]}</span>;
}
function Radio({ on, title, sub, onClick, disabled }: { on: boolean; title: ReactNode; sub?: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} className={cx("flex items-center gap-3 rounded-xl px-3.5 py-3 text-left disabled:opacity-50", on ? "border-2 border-ink" : "border border-line hover:bg-app")}>
      <span className={cx("grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.5px]", on ? "border-ink" : "border-[#d5d7da]")}>{on && <i className="block h-2 w-2 rounded-full bg-ink" />}</span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{title}</span>{sub && <span className="block text-xs text-muted">{sub}</span>}</span>
    </button>
  );
}
function Seg({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { v: string; label: string; tag?: string }[] }) {
  // Same look as the Monthly / Yearly switch on the landing page.
  return (
    <div className="relative flex gap-1 rounded-[14px] border border-line bg-surface p-1" role="group" aria-label="Billing">
      {options.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)} aria-pressed={value === o.v}
          className={cx("flex min-h-11 items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors duration-200", value === o.v ? "bg-ink text-white" : "text-muted")}>
          {o.label}{o.tag && <span className={cx("rounded-full px-2 py-[3px] text-[10px] font-semibold", value === o.v ? "bg-white/20 text-white" : "bg-ink text-white")}>{o.tag}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Used from a locked Invoices / Forms screen: only the pay windows show, over the page the person is on (Figma U2 and U3).
 * `start` is the plan they picked; `onBack` goes back to the two-plan window, `onPaid` shows the "You are on …" window.
 */
export interface InPlace { start: { plan: PaidPlan; period: Period }; onBack: () => void; onClose: () => void; onPaid: () => void }

export function BillingScreen({ b, demo, inPlace }: { b: BillingProps; demo?: boolean; inPlace?: InPlace }) {
  const router = useRouter();
  const { sub, methods, receipts, country, testMode } = b;
  const cur = billingCurrency(country);
  const now = useMemo(() => new Date(), []);
  const view = subView(sub, methods, now);
  const planName = sub ? PLAN_NAME[sub.plan] : "Free";
  const [w, setW] = useState<Win | null>(() => (inPlace ? (b.methods.length ? { t: "pay", plan: inPlace.start.plan, period: inPlace.start.period } : { t: "add", then: inPlace.start }) : null));
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [menu, setMenu] = useState<string | null>(null);
  const tt = useRef<number>(0);
  const say = (t: string) => { setToast(t); window.clearTimeout(tt.current); tt.current = window.setTimeout(() => setToast(null), 4200); };
  useEffect(() => () => window.clearTimeout(tt.current), []);
  // "Choose your plan" links from the welcome screen and the landing page open the plans window straight away
  useEffect(() => { if (!demo && /[?&]plans=1\b/.test(window.location.search)) { setW({ t: "plans" }); router.replace("/dashboard/settings?tab=billing", { scroll: false }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = (x: Win | null) => {
    setErr(null); setMenu(null);
    if (inPlace && (x === null || x.t === "plans")) { setW(null); (x === null ? inPlace.onClose : inPlace.onBack)(); return; }
    setW(x);
  };
  /** run a server action; a demo changes nothing */
  const act = (fn: () => Promise<BillingResult>, after?: (r: BillingResult) => void, again?: () => Promise<BillingResult>) => start(async () => {
    if (demo) { say("This is a demo. Nothing is saved."); return; }
    const r = await fn();
    if (r.error) { setErr(r.error); return; }
    // the server wants a clear yes first (it says what will be charged): ask, then run `again`
    if (r.confirm && again) { setErr(null); setMenu(null); setW({ t: "confirm", text: r.confirm, run: again }); return; }
    setErr(null); if (r.message) say(r.message);
    after?.(r); if (!inPlace) router.refresh();
  });

  const usable = methods.filter((m) => expiryState(m) !== "expired");
  const defaultId = methods.find((m) => m.is_default)?.id;
  const methodOf = (id: string | null | undefined) => methods.find((m) => m.id === id);
  const graceEnd = sub?.last_failed_at ? dayLong(graceEndsOn(sub.last_failed_at)) : "";
  const row = sub as SubRow | null;
  const [extra, setExtra] = useState<Receipt[]>([]);
  const [more, setMore] = useState(!!b.moreReceipts);
  const allReceipts = [...receipts, ...extra.filter((x) => !receipts.some((r) => r.id === x.id))];
  const ended = !!sub && new Date(sub.period_end).getTime() <= now.getTime();
  const daysLeft = sub ? Math.max(0, Math.ceil((new Date(sub.period_end).getTime() - now.getTime()) / 86400_000)) : 0;
  const expired = methods.filter((m) => expiryState(m) === "expired"), soon = methods.filter((m) => expiryState(m) === "soon");

  /* ───────────── the page ───────────── */
  // what this plan really costs a month: its own amount (a price change later doesn't change what someone pays)
  const per = sub ? (sub.amount ? (sub.period === "yearly" ? Math.round(sub.amount / 12) : sub.amount) : perMonth(sub.plan, sub.currency, sub.period)) : 0;
  const planCard = (
    <section className={card} aria-label="Plan">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="font-display text-[28px] font-bold leading-9">{planName}</h2>
        {view === "failed" ? <Pill tone="bad">Payment failed</Pill> : view === "ends_soon" ? <Pill tone="warn">{ended ? `Ended ${dayLong(sub!.period_end)}` : `Ends in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`}</Pill>
          : view === "ending" && sub ? <Pill>Ends {dayLong(sub.period_end)}</Pill> : <Pill>Your plan</Pill>}
      </div>
      {view === "free" && <Note tone="info" title="Paid plans unlock more">Invoices, forms, longer page insights and more.</Note>}
      {view === "active" && sub && row?.pending_plan && <Note tone="info" title={`${PLAN_NAME[row.pending_plan]} starts on ${dayLong(sub.period_end)}`}>You keep {planName} until then. Nothing more is charged today.</Note>}
      {view === "active" && sub && <Note tone="info" title={`Your next bill of ${fmtMoney(sub.currency, row?.pending_plan || row?.pending_period ? chargeFor(row.pending_plan ?? (sub.plan as PaidPlan), sub.currency, row.pending_period ?? sub.period) : sub.amount)} will be charged on ${dayLong(sub.period_end)}`} action={<button type="button" onClick={() => open({ t: "manage" })} className={light}>See billing details</button>}>To {methodOf(sub.method_id) ? methodTitle(methodOf(sub.method_id)!) : "your payment method"}.</Note>}
      {view === "ending" && sub && <Note tone="info" title="Your plan is cancelled" action={<button type="button" disabled={pending} onClick={() => act(() => resumePlan(), undefined, () => resumePlan(true))} className={dark}>Keep {planName}</button>}>You keep {planName} until {dayLong(sub.period_end)}. After that your page moves to Free. Nothing is deleted.</Note>}
      {view === "ends_soon" && sub && (ended
        ? <Note tone="warn" title={`${planName} ended on ${dayLong(sub.period_end)}`} action={<button type="button" onClick={() => open({ t: "another" })} className={dark}>Renew now</button>}>Mobile money does not renew by itself. {graceEnd ? `Pay by ${graceEnd} to keep ${planName}.` : `Pay again to keep ${planName}.`} Nothing on your page was deleted.</Note>
        : <Note tone="warn" title={`${planName} ends on ${dayLong(sub.period_end)}`} action={<button type="button" onClick={() => open({ t: "another" })} className={dark}>Renew now</button>}>Mobile money does not renew by itself. Pay again before then to keep {planName}. We also email you 3 days before.</Note>)}
      {view === "failed" && <Note tone="bad" title="Your payment did not go through" action={<button type="button" onClick={() => open({ t: "another" })} className={dark}>Try again</button>}>You keep {planName} until {graceEnd}. Try again or pay another way and nothing changes.</Note>}
      {sub && <p className="flex items-baseline gap-1.5"><span className="font-display text-2xl font-bold">{fmtMoney(sub.currency, per)}</span><span className="text-[13px] text-muted">a month{sub.period === "yearly" ? ", billed yearly" : ""}{view === "ending" ? " · will not be charged again" : ""}</span></p>}
      {!sub && <p className="flex items-baseline gap-1.5"><span className="font-display text-2xl font-bold">{fmtMoney(cur, 0)}</span><span className="text-[13px] text-muted">forever</span></p>}
      <div className="flex flex-wrap gap-2">
        {!sub && <button type="button" onClick={() => open({ t: "plans" })} className={dark}>Upgrade</button>}
        {sub && view !== "ending" && sub.plan !== "pro" && (sub.plan as string) !== "studio" && <button type="button" onClick={() => open({ t: "plans" })} className={dark}>Upgrade</button>}
        {sub && <button type="button" onClick={() => open({ t: "manage" })} className={light}>Manage billing</button>}
        {sub && view !== "ending" && <button type="button" onClick={() => open({ t: "cancel" })} className={light}>Cancel plan</button>}
      </div>
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>{countryLine(country)}</span>
        <Link href={`${demo ? "/demo/dash" : "/dashboard"}/settings?tab=account#country`} className="inline-flex min-h-11 items-center font-semibold text-accent">Change country</Link>
      </p>
      <button type="button" onClick={() => open({ t: "plans" })} className={cx(hit, "self-start text-[13px] text-muted underline")}>View all plans and features</button>
    </section>
  );

  const note = expired.length ? <Note tone="bad" title={`Your ${methodTitle(expired[0])} expired`}>Your next payment may fail. Make another method your default, or add a new card.</Note>
    : soon.length ? <Note tone="warn" title={`Your ${methodTitle(soon[0])} expires soon`}>Add a new card now so your plan keeps going without a gap.</Note> : null;
  const methodsCard = (
    <section id="methods" className={cx(card, "scroll-mt-24")} aria-label="Payment methods">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-semibold leading-[19px]">Payment methods</h2>
        <button type="button" onClick={() => open({ t: "add" })} className={cx(light, "ml-auto py-2")}>+ Add payment method</button>
      </div>
      {sub && note}
      {methods.length === 0 && <div className="flex flex-col items-center gap-1 rounded-xl bg-app px-4 py-[18px] text-center"><p className="text-[13px] font-semibold">No payment methods yet</p><p className="text-xs text-muted">Add mobile money or a card when you upgrade.</p></div>}
      <ul className="flex flex-col gap-3">
        {methods.map((m) => {
          const ex = expiryState(m);
          return (
            <li key={m.id} className={cx("relative flex items-center gap-3 rounded-xl bg-app px-3.5 py-3", ex === "expired" && "ring-1 ring-[#FDA29B]")}>
              <Brand m={m} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{methodTitle(m)}</p>
                <p className={cx("truncate text-xs", ex === "expired" ? "text-danger" : "text-muted")}>
                  {m.kind === "card" ? (ex === "expired" ? `Expired ${String(m.exp_month).padStart(2, "0")}/${String(m.exp_year).slice(-2)}` : `Expires ${String(m.exp_month).padStart(2, "0")}/${String(m.exp_year).slice(-2)} · renews by itself`) : "You approve each payment on your phone"}
                  {m.nickname ? ` · ${m.masked}` : ""}
                </p>
              </div>
              {m.is_default && <Pill tone="dark">Default</Pill>}{m.is_backup && <Pill>Backup</Pill>}
              {ex === "expired" && <Pill tone="bad">Expired</Pill>}{ex === "soon" && <Pill tone="warn">Expires soon</Pill>}
              <button type="button" aria-label={`Actions for ${methodTitle(m)}`} aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? null : m.id)} className={cx(hit, "grid h-8 w-8 place-items-center rounded-lg text-lg font-bold text-muted hover:bg-surface", menu === m.id && "border border-[#d5d7da] bg-surface")}>⋯</button>
              {menu === m.id && (
                <>
                  <button type="button" aria-label="Close menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(null)} />
                  <div role="menu" ref={revealOnOpen} className="scroll-mb-5 absolute right-3 top-[calc(100%-4px)] z-20 flex min-w-[180px] flex-col rounded-xl border border-line bg-surface p-1.5 shadow-[0_8px_20px_-4px_rgba(20,19,15,0.16)]">
                    {!m.is_default && <button role="menuitem" type="button" className="rounded-lg px-3 py-2 text-left text-[13px] font-medium hover:bg-subtle" onClick={() => { setMenu(null); act(() => makeDefault(m.id)); }}>Make default</button>}
                    {!m.is_default && !m.is_backup && <button role="menuitem" type="button" className="rounded-lg px-3 py-2 text-left text-[13px] font-medium hover:bg-subtle" onClick={() => { setMenu(null); act(() => makeBackup(m.id)); }}>Use as backup</button>}
                    <button role="menuitem" type="button" className="rounded-lg px-3 py-2 text-left text-[13px] font-medium hover:bg-subtle" onClick={() => open({ t: "rename", id: m.id })}>Rename</button>
                    <button role="menuitem" type="button" className="rounded-lg px-3 py-2 text-left text-[13px] font-medium text-danger hover:bg-subtle" onClick={() => {
                      const c = canRemove(methods, m.id, !!sub);
                      open(c.ok ? { t: "remove", id: m.id } : { t: c.why === "default" ? "blockDefault" : "blockOnly", id: m.id });
                    }}>Remove</button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {methods.length > 1 && <p className="text-xs text-muted">{methods.find((m) => m.is_default)?.kind === "momo" ? "Mobile money is paid by you each time. We remind you 3 days before." : "We charge your default first. If it fails, we try your backup."}</p>}
      {sub && methods.find((m) => m.is_default)?.kind === "momo" && methods.some((m) => m.kind === "card") && (
        <label className="flex min-h-11 items-center gap-2.5 text-[13px]">
          <input type="checkbox" checked={!!row?.card_fallback} disabled={pending} onChange={(e) => act(() => setCardFallback(e.target.checked))} className="h-[18px] w-[18px] accent-ink" />
          <span>Use my card if mobile money isn&apos;t available<span className="block text-xs text-muted">Off: we never charge your card for this plan. We email you to pay by mobile money instead.</span></span>
        </label>
      )}
    </section>
  );

  const receiptsCard = (
    <section className={card} aria-label="Receipts">
      <h2 className="text-base font-semibold leading-[19px]">Receipts</h2>
      {allReceipts.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-[14px] bg-app px-4 py-[18px] text-center"><p className="text-[13px] font-semibold">No payments yet</p><p className="text-xs text-muted">When you pay for a plan, each receipt shows here.</p></div>
      ) : (
        <ul className="flex flex-col">
          {allReceipts.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
              <span className="w-[100px] text-muted">{dayLong(r.created_at)}</span>
              <span className="min-w-0 flex-1 font-semibold">{PLAN_NAME[r.plan] ?? r.plan}, {r.period}{r.method_label ? <span className="font-normal text-muted"> · {r.method_label}</span> : null}{r.receipt_no ? <span className="font-normal text-muted"> · {receiptNumber(r.receipt_no)}</span> : null}</span>
              <span className="font-semibold">{fmtMoney(r.currency as BillingCurrency, Number(r.amount))}</span>
              <Pill tone={r.status === "paid" ? "ok" : "bad"}>{r.status === "paid" ? "Paid" : "Failed"}</Pill>
              {r.status === "paid" && (demo
                ? <button type="button" onClick={() => say("This is a demo. Nothing is saved.")} className={cx(hit, "text-xs font-semibold text-accent")}>Download receipt</button>
                : <a href={`/dashboard/settings/receipt/${r.id}`} target="_blank" rel="noopener" className={cx(hit, "text-xs font-semibold text-accent")}>Download receipt</a>)}
            </li>
          ))}
        </ul>
      )}
      {more && !demo && allReceipts.length > 0 && <button type="button" disabled={pending} onClick={() => start(async () => { const r = await moreReceipts(allReceipts[allReceipts.length - 1].created_at); setExtra((x) => [...x, ...r.receipts]); setMore(r.more); })} className={cx(light, "self-start")}>{pending ? "Loading…" : "Show more"}</button>}
    </section>
  );

  const tools = testMode && (
    <section className={cx(card, "border-dashed")} aria-label="Test mode">
      <div className="flex items-center gap-2"><h2 className="text-base font-semibold">Test mode</h2><Pill tone="warn">Not on the live site</Pill></div>
      <p className="text-xs text-muted">No payment provider is connected yet, so payments here are pretend and no real money moves. Use these to look at every state.</p>
      <div className="flex flex-wrap gap-2">
        {([["fail", "Make a payment fail"], ["expire", "Make the card expire"], ["near_end", "2 days left"], ["ended", "Period ended"], ["reset", "Clear test data"]] as const).map(([k, l]) => (
          <button key={k} type="button" disabled={pending} onClick={() => act(() => testState(k))} className={cx(light, "py-2 text-xs")}>{l}</button>
        ))}
      </div>
    </section>
  );

  /* ───────────── windows ───────────── */
  const close = () => open(null);
  const ErrorLine = () => (err ? <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-[13px] text-danger">{err}</p> : null);
  return (
    <>
      {!inPlace && <>{planCard}{methodsCard}{receiptsCard}{tools}</>}
      {toast && <div role="status" className="fixed left-1/2 top-5 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-xl bg-ink px-4 py-3 text-[13px] font-medium text-white shadow-lg"><span className="font-bold text-[#17B26A]">✓</span>{toast}</div>}

      {w?.t === "plans" && <PlansWindow {...{ cur, country, sub, testMode, pending }} onClose={close} onPick={(plan, period) => (methods.length ? open({ t: "pay", plan, period }) : open({ t: "add", then: { plan, period } }))} onSave={(plan, period) => act(() => savePlanInterest(plan, period), () => open(null))} onFree={() => open({ t: "cancel" })} />}

      {w?.t === "pay" && (() => {
        const p = w; const sel = p.method ?? (usable.find((m) => m.id === defaultId) ?? usable[0])?.id;
        // switching from a running plan: upgrade pays the difference for the days left; downgrade waits for the end of the period
        const q = sub && sub.status === "active" ? switchQuote(sub, p.plan, now) : null;
        const pc = q && q.kind !== "same" ? sub!.currency : cur;
        const amt = q?.kind === "upgrade" ? q.charge : q?.kind === "downgrade" ? 0 : chargeFor(p.plan, cur, p.period);
        const later = fmtMoney(pc, chargeFor(p.plan, pc, p.period));
        return (
          <Dialog open onClose={close} title={`${sub?.plan === p.plan ? "Pay for" : q?.kind === "downgrade" ? "Switch to" : "Upgrade to"} ${PLAN_NAME[p.plan]}`} sub={SHORT[p.plan].slice(0, 2).join(", ") + " and more."} back={{ label: "Back to plans", onClick: () => open({ t: "plans" }) }}>
            <Seg value={p.period} onChange={(v) => setW({ ...p, period: v as Period })} options={[{ v: "monthly", label: "Monthly" }, { v: "yearly", label: "Yearly", tag: saveTag([p.plan], cur) }]} />
            <div className="flex items-center gap-2 rounded-[10px] bg-app px-3 py-2.5"><div className="flex-1"><p className="text-[13px] font-semibold">Country: {countryName(country)}</p><p className="text-xs text-muted">Prices in {cur === "GHS" ? "cedis (GH₵)" : "US dollars (US$)"}</p></div><Link href={`${demo ? "/demo/dash" : "/dashboard"}/settings?tab=account#country`} onClick={close} className={cx(hit, "text-[13px] font-semibold text-accent")}>Change</Link></div>
            <div className="flex flex-col gap-2"><p className="text-[13px] font-semibold">Pay with</p>
              {usable.map((m) => <Radio key={m.id} on={sel === m.id} onClick={() => setW({ ...p, method: m.id })} title={methodTitle(m)} sub={m.kind === "momo" ? "You approve on your phone and renew by hand" : "Renews by itself"} />)}
              <button type="button" onClick={() => open({ t: "add", then: { plan: p.plan, period: p.period } })} className="rounded-xl border border-[#d5d7da] px-3.5 py-3 text-left text-[13px] font-semibold hover:bg-app">+ Add a payment method</button>
            </div>
            <hr className="border-line" />
            <div className="flex text-[13px]"><span className="text-muted">{PLAN_NAME[p.plan]}, {p.period}</span><span className="ml-auto text-muted">{fmtMoney(cur, perMonth(p.plan, cur, p.period))} a month</span></div>
            <div className="flex items-baseline"><span className="text-[13px] text-muted">Pay today</span><span className="ml-auto text-sm font-semibold">{fmtMoney(pc, amt)}</span></div>
            {q?.kind === "upgrade" && <p className="text-xs text-muted">You pay {fmtMoney(pc, q.charge)} now for the rest of this period ({fmtMoney(pc, q.credit)} you already paid for {planName} is taken off). From {dayLong(sub!.period_end)}, {PLAN_NAME[p.plan]} is {later} {p.period === "yearly" ? "a year" : "a month"}.</p>}
            {q?.kind === "downgrade" && <p className="text-xs text-muted">You keep {planName} until {dayLong(sub!.period_end)}. Then you move to {PLAN_NAME[p.plan]} at {later} {p.period === "yearly" ? "a year" : "a month"}. Nothing is charged today.</p>}
            {!testMode && <Note tone="info" title="Payments aren't switched on yet">Nothing is charged. Choosing a plan in the list saves your pick, and we tell you when you can pay.</Note>}
            <ErrorLine />
            <button type="button" disabled={pending || !sel || !testMode} onClick={() => act(() => (q && q.kind !== "same" ? switchPlan(p.plan, p.period, sel!, true) : startPlan(p.plan, p.period, sel!)), inPlace ? inPlace.onPaid : close)} className={cx(orange, wide)}>{pending ? "Working…" : q?.kind === "downgrade" ? `Switch on ${dayLong(sub!.period_end)}` : `Pay ${fmtMoney(pc, amt)}`}</button>
            <p className="text-center text-xs text-muted">{testMode ? "Test mode: this is pretend. No real money moves." : "Rink never sees your card number or mobile money PIN."} Cancel any time. {REFUND}</p>
          </Dialog>
        );
      })()}

      {w?.t === "add" && <AddWindow testMode={testMode} demo={demo} first={methods.length === 0} onClose={close} then={w.then}
        onAdded={(id, label, wasDefault) => { router.refresh(); const t = w.then; if (t && t !== "manage") { say(`${label} added.`); setW({ t: "pay", plan: t.plan, period: t.period, method: id }); } else return { id, wasDefault }; }} />}

      {w?.t === "another" && sub && (() => {
        const sel = (w as { method?: string }).method ?? (usable.find((m) => m.id !== sub.method_id) ?? usable[0])?.id;
        return (
          <Dialog open onClose={close} title={view === "ends_soon" ? `Renew ${planName}` : "Pay with another method"} sub={view === "failed" ? `Your ${methodOf(sub.method_id) ? methodTitle(methodOf(sub.method_id)!) : "payment"} was declined. Pick one to pay ${fmtMoney(sub.currency, sub.amount)} now.` : `Pick one to pay ${fmtMoney(sub.currency, sub.amount)} now.`}>
            <div className="flex flex-col gap-2">
              {usable.map((m) => <Radio key={m.id} on={sel === m.id} onClick={() => setW({ t: "another", method: m.id } as Win)} title={methodTitle(m)} sub={m.kind === "momo" ? "You approve on your phone" : `Expires ${String(m.exp_month).padStart(2, "0")}/${String(m.exp_year).slice(-2)}`} />)}
              <button type="button" onClick={() => open({ t: "add", then: "manage" })} className="rounded-xl border border-[#d5d7da] px-3.5 py-3 text-left text-[13px] font-semibold hover:bg-app">+ Add a new payment method</button>
            </div>
            <div className="flex items-baseline"><span className="text-[13px] text-muted">Pay today</span><span className="ml-auto text-sm font-semibold">{fmtMoney(sub.currency, sub.amount)}</span></div>
            <ErrorLine />
            <button type="button" disabled={pending || !sel} onClick={() => act(() => payAgain(sel!), close)} className={cx(orange, wide)}>{pending ? "Working…" : `Pay ${fmtMoney(sub.currency, sub.amount)}`}</button>
          </Dialog>
        );
      })()}

      {w?.t === "manage" && sub && (
        <Dialog open onClose={close} title="Manage billing" width={520}>
          {([
            ["Payment method", methodOf(sub.method_id) ? methodTitle(methodOf(sub.method_id)!) : "None", methodOf(sub.method_id)?.kind === "card" ? "Renews by itself" : "You renew by hand", "Change", () => { close(); document.getElementById("methods")?.scrollIntoView({ behavior: "smooth" }); }],
            ["Billing period", `${sub.period === "yearly" ? "Yearly" : "Monthly"} · ${fmtMoney(sub.currency, sub.amount)} ${sub.period === "yearly" ? "a year" : "a month"}`, row?.pending_period ? `Changes to ${row.pending_period} on ${dayLong(sub.period_end)}: ${fmtMoney(sub.currency, chargeFor(row.pending_plan ?? (sub.plan as PaidPlan), sub.currency, row.pending_period))} ${row.pending_period === "yearly" ? "a year" : "a month"}` : sub.period === "yearly" ? `Switch to monthly from ${dayLong(sub.period_end)}: ${fmtMoney(sub.currency, chargeFor(sub.plan, sub.currency, "monthly"))} a month` : `Switch to yearly from ${dayLong(sub.period_end)}: ${fmtMoney(sub.currency, chargeFor(sub.plan, sub.currency, "yearly"))} a year`, row?.pending_period ? `Stay ${sub.period}` : "Switch", () => act(() => switchPeriod(row?.pending_period ? sub.period : sub.period === "yearly" ? "monthly" : "yearly"), close)],
          ] as [string, string, string, string, () => void][]).map(([l, main, subt, a, fn]) => (
            <div key={l} className="flex items-center gap-3 rounded-xl bg-app px-3.5 py-3"><div className="flex-1"><p className="text-xs text-muted">{l}</p><p className="text-sm font-semibold">{main}</p><p className="text-xs text-muted">{subt}</p></div><button type="button" disabled={pending} onClick={fn} className={cx(hit, "text-[13px] font-semibold text-accent")}>{a}</button></div>
          ))}
          <div className="flex items-center gap-3 rounded-xl bg-app px-3.5 py-3"><div className="flex-1"><p className="text-xs text-muted">Country and prices</p><p className="text-sm font-semibold">{countryName(country)} · {cur === "GHS" ? "cedis (GH₵)" : "US dollars (US$)"}</p><p className="text-xs text-muted">Changes the prices you see and pay</p></div><Link href={`${demo ? "/demo/dash" : "/dashboard"}/settings?tab=account#country`} onClick={close} className={cx(hit, "text-[13px] font-semibold text-accent")}>Change</Link></div>
          <div className="flex items-center gap-3 rounded-xl bg-app px-3.5 py-3"><div className="flex-1"><p className="text-xs text-muted">Receipts go to</p><p className="text-sm font-semibold">{b.email}</p></div></div>
          <ErrorLine />
          <button type="button" onClick={close} className={cx(dark, wide)}>Done</button>
        </Dialog>
      )}

      {w?.t === "cancel" && sub && (
        <Dialog open onClose={close} width={460} title={`Cancel ${planName}?`} sub={`You keep ${planName} until ${dayLong(sub.period_end)}. After that your page moves to Free. Nothing is deleted.`}>
          <div className="flex flex-col gap-2 rounded-xl bg-app px-3.5 py-3"><p className="text-[13px] font-semibold">What changes on {dayLong(sub.period_end)}</p>
            {["Smart rules: extra rules switch off (you keep them)", "Insights: the last 7 days"].map((t) => <p key={t} className="flex gap-2 text-[13px] text-muted"><span>•</span>{t}</p>)}</div>
          <ErrorLine />
          <div className="flex gap-2.5"><button type="button" onClick={close} className={cx(dark, "min-h-11 flex-1 text-sm")}>Keep {planName}</button><button type="button" disabled={pending} onClick={() => act(cancelPlan, close)} className={cx(light, "min-h-11 flex-1 text-sm text-danger")}>{pending ? "Working…" : "Cancel plan"}</button></div>
        </Dialog>
      )}

      {w?.t === "remove" && (() => { const m = methodOf(w.id); if (!m) return null; return (
        <Dialog open onClose={close} width={440} title={`Remove ${methodTitle(m)}?`} sub="It will no longer be used for payments. Your plan is not affected.">
          <ErrorLine />
          <div className="flex gap-2.5"><button type="button" onClick={close} className={cx(light, "min-h-11 flex-1 text-sm")}>Keep it</button><button type="button" disabled={pending} onClick={() => act(() => removeMethod(m.id), close)} className={cx(danger, "min-h-11 flex-1 text-sm")}>{pending ? "Removing…" : "Remove"}</button></div>
        </Dialog>); })()}

      {w?.t === "blockDefault" && <BlockDefault methods={methods} id={w.id} pending={pending} err={err} onClose={close} onGo={(newId) => act(() => removeMethod(w.id, newId), close)} />}

      {w?.t === "blockOnly" && (
        <Dialog open onClose={close} width={460} title="Your plan needs a payment method" sub="This is your only way to pay. Add another one first, or cancel your plan.">
          <button type="button" onClick={() => open({ t: "add" })} className={cx(orange, wide)}>Add a payment method</button>
          <button type="button" onClick={() => open({ t: "cancel" })} className={cx(light, wide)}>Cancel {planName}</button>
          <button type="button" onClick={close} className="min-h-11 text-[13px] font-semibold text-muted">Close</button>
        </Dialog>
      )}

      {w?.t === "confirm" && (() => { const c = w; return (
        <Dialog open onClose={close} width={460} title="Please confirm" sub={c.text}>
          <ErrorLine />
          <div className="flex gap-2.5"><button type="button" onClick={close} className={cx(light, "min-h-11 flex-1 text-sm")}>Not now</button><button type="button" disabled={pending} onClick={() => act(c.run, close)} className={cx(dark, "min-h-11 flex-1 text-sm")}>{pending ? "Working…" : "Yes, go ahead"}</button></div>
        </Dialog>); })()}

      {w?.t === "rename" && <RenameWindow m={methodOf(w.id)} pending={pending} err={err} onClose={close} onSave={(n) => act(() => renameMethod(w.id, n), close)} />}
    </>
  );
}

/* ───────────── pieces of windows ───────────── */

function PlansWindow({ cur, country, sub, testMode, pending, onClose, onPick, onSave, onFree }: {
  cur: BillingCurrency; country: string | null; sub: Sub | null; testMode: boolean; pending: boolean; onClose: () => void; onPick: (p: PaidPlan, period: Period) => void; onSave: (p: PaidPlan, period: Period) => void; onFree: () => void;
}) {
  const [view, setView] = useState<BillingCurrency>(cur);
  const [period, setPeriod] = useState<Period>("monthly");
  return (
    <Dialog open onClose={onClose} width={880} title="Choose a plan" sub="Pick the plan that fits. You can change or cancel any time.">
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="sr-only" htmlFor="plan-currency">Currency</label>
        <select id="plan-currency" value={view} onChange={(e) => setView(e.target.value as BillingCurrency)} className="min-h-11 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-semibold outline-none focus:border-ink">
          <option value="GHS">GHS · Ghana cedis</option><option value="USD">USD · US dollars</option>
        </select>
        <span className="ml-auto"><Seg value={period} onChange={(v) => setPeriod(v as Period)} options={[{ v: "monthly", label: "Monthly" }, { v: "yearly", label: "Yearly", tag: saveTag(["starter", "pro"], view) }]} /></span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {PLANS.map((p) => {
          const current = (sub?.plan ?? "free") === p.key;
          const price = p.key === "free" ? 0 : perMonth(p.key as PaidPlan, view, period);
          return (
            <div key={p.key} className={cx("flex flex-col gap-2 rounded-2xl bg-surface p-4", current ? "border-2 border-ink" : p.hot ? "border-2 border-accent" : "border border-line")}>
              <p className="flex items-center gap-1.5 text-[15px] font-semibold">{p.name}{current && <Pill>Your plan</Pill>}{p.hot && !current && <span className="rounded-full bg-accent px-2 py-[3px] text-xs font-semibold text-white">Most picked</span>}</p>
              <p className="flex flex-wrap items-baseline gap-x-1.5"><span className="font-display text-[26px] font-bold leading-8">{fmtMoney(view, price)}</span><span className="text-xs text-muted">{p.key === "free" ? "forever" : `a month, billed ${period}`}</span></p>
              <ul className="flex flex-1 flex-col gap-1.5">{SHORT[p.key].map((f) => <li key={f} className="flex gap-2 text-[13px]"><span className="font-bold text-ok">✓</span>{f}</li>)}</ul>
              {p.key === "free"
                ? <button type="button" disabled={!sub} onClick={onFree} className={cx(light, "min-h-11 text-sm")}>{sub ? "Switch to Free" : "Current plan"}</button>
                : <button type="button" disabled={current || pending} onClick={() => (testMode ? onPick(p.key as PaidPlan, period) : onSave(p.key as PaidPlan, period))} className={cx(p.hot && !current ? orange : light, "min-h-11 text-sm")}>{current ? "Current plan" : !testMode ? `Choose ${p.name}` : sub ? `Switch to ${p.name}` : `Choose ${p.name}`}</button>}
            </div>
          );
        })}
      </div>
      <p className="text-center text-xs text-muted">{view !== cur ? `You are looking at prices in ${view === "GHS" ? "cedis (GH₵)" : "US dollars (US$)"}. You pay in ${cur === "GHS" ? "cedis (GH₵)" : "US dollars (US$)"} because your country is ${country ? countryName(country) : "not set"}.` : countryLine(country)} Mobile money and cards both work in Ghana; elsewhere it is card. {REFUND}</p>
    </Dialog>
  );
}

function AddWindow({ testMode, demo, first, then, onClose, onAdded }: {
  testMode: boolean; demo?: boolean; first: boolean; then?: unknown; onClose: () => void;
  onAdded: (id: string, label: string, wasDefault: boolean) => { id: string; wasDefault: boolean } | void;
}) {
  const [tab, setTab] = useState<"momo" | "card">("momo");
  const [network, setNetwork] = useState("mtn");
  const [number, setNumber] = useState("");
  const [card, setCard] = useState("visa4242");
  const [mk, setMk] = useState(false);
  const [step, setStep] = useState<"form" | "wait" | "ok" | "fail">("form");
  const [err, setErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<string | null>(null);
  const [left, setLeft] = useState(45);
  const [added, setAdded] = useState<{ id: string; label: string; isDefault: boolean } | null>(null);
  const [working, setWorking] = useState(false);
  const router = useRouter();
  useEffect(() => { if (step !== "wait") return; const t = window.setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000); return () => window.clearInterval(t); }, [step]);
  const send = async () => {
    setErr(null); setFieldErr(null);
    if (!testMode) { setStep("fail"); setErr("Adding a payment method opens when paid plans start."); return; }
    if (tab === "momo" && number.replace(/\D/g, "").length < 9) { setFieldErr("Type a Ghana mobile money number, like 024 123 4567."); return; }
    setLeft(45); setStep(tab === "momo" ? "wait" : "form"); setWorking(true);
    const pause = new Promise((r) => setTimeout(r, tab === "momo" ? 1800 : 400));
    const res = demo ? { message: tab === "momo" ? `Mobile money ending ${number.replace(/\D/g, "").slice(-4)}` : "Card", id: "demo" } : await addMethod(tab === "momo" ? { kind: "momo", network, number, makeDefault: mk } : { kind: "card", card, makeDefault: mk });
    await pause; setWorking(false);
    if (res.error) { if (/already saved/.test(res.error) || /Type a Ghana/.test(res.error)) { setFieldErr(res.error); setStep("form"); } else { setErr(res.error); setStep("fail"); } return; }
    const label = (res.message ?? "").replace(/ added\.$/, "") || "Payment method";
    const out = onAdded(res.id ?? "", label, mk || first);
    if (out) { setAdded({ id: out.id, label, isDefault: out.wasDefault }); setStep("ok"); }
  };
  const err1 = fieldErr;
  if (step === "wait") return (
    <Dialog open onClose={onClose} width={440} title="Check your phone">
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <span className="h-14 w-14 animate-spin rounded-full border-[5px] border-line border-t-accent" aria-hidden />
        <p className="text-[13px] text-muted">We sent a prompt to {NETWORKS.find((n) => n.brand === network)?.name} 0{number.replace(/\D/g, "").replace(/^(233)?0?/, "").slice(0, 2)} *** {number.replace(/\D/g, "").slice(-4)}. Approve it with your PIN.</p>
        <p className="text-[13px] font-semibold">Waiting… 0:{String(left).padStart(2, "0")}</p>
        {testMode && <p className="text-xs text-muted">Test mode: it approves itself in a moment.</p>}
      </div>
      <div className="flex gap-2.5"><button type="button" disabled className={cx(light, "min-h-11 flex-1 text-sm")}>Resend prompt</button><button type="button" onClick={onClose} className={cx(light, "min-h-11 flex-1 text-sm")}>Cancel</button></div>
    </Dialog>
  );
  if (step === "ok" && added) return (
    <Dialog open onClose={onClose} width={440}>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-ok text-2xl font-bold text-white">✓</span>
        <h2 role="status" className="text-xl font-semibold">{added.label} added</h2>
        <p className="text-[13px] text-muted">{tab === "momo" ? "You renew by hand with mobile money, and we email you 3 days before." : "Your card is saved. It renews by itself once you pick a plan."}</p>
      </div>
      <div className="flex gap-2.5">
        {!added.isDefault && <button type="button" disabled={working} onClick={async () => { setWorking(true); const r = demo ? { message: "demo" } : await makeDefault(added.id); setWorking(false); if (!r.error) { router.refresh(); onClose(); } }} className={cx(light, "min-h-11 flex-1 text-sm")}>Make default</button>}
        <button type="button" onClick={onClose} className={cx(dark, "min-h-11 flex-1 text-sm")}>Done</button>
      </div>
    </Dialog>
  );
  if (step === "fail") return (
    <Dialog open onClose={onClose} width={440}>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-danger text-2xl font-bold text-white">!</span>
        <h2 className="text-xl font-semibold">We could not add this</h2>
        <p className="text-[13px] text-muted">{err ?? "The prompt timed out or the PIN was wrong."} Nothing was charged.</p>
      </div>
      <button type="button" onClick={() => setStep("form")} className={cx(orange, wide)}>Try again</button>
      <button type="button" onClick={() => { setTab(tab === "momo" ? "card" : "momo"); setStep("form"); }} className={cx(light, wide)}>{tab === "momo" ? "Use a card instead" : "Use mobile money instead"}</button>
      <button type="button" onClick={onClose} className="min-h-11 text-[13px] font-semibold text-muted">Cancel</button>
    </Dialog>
  );
  return (
    <Dialog open onClose={onClose} width={480} title="Add a payment method" sub={then && then !== "manage" ? "Saved for your plan. Then you pay." : "Saved for your plan. You can have as many as you like."}>
      <Seg value={tab} onChange={(v) => { setTab(v as "momo" | "card"); setFieldErr(null); }} options={[{ v: "momo", label: "Mobile money" }, { v: "card", label: "Card" }]} />
      {tab === "momo" ? (
        <>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Network
            <select value={network} onChange={(e) => setNetwork(e.target.value)} className="min-h-11 rounded-[10px] border border-[#d5d7da] bg-surface px-3 text-sm font-normal outline-none focus:border-ink">{NETWORKS.map((n) => <option key={n.brand} value={n.brand}>{n.name}</option>)}</select>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Mobile money number
            <span className="flex gap-2"><span className="grid min-h-11 place-items-center rounded-[10px] border border-[#d5d7da] px-3 text-sm font-normal">GH +233</span>
              <input value={number} onChange={(e) => { setNumber(e.target.value); setFieldErr(null); }} inputMode="tel" autoComplete="tel-national" placeholder="24 123 4567" maxLength={16} aria-invalid={!!err1} className={cx("min-h-11 min-w-0 flex-1 rounded-[10px] border px-3 text-base font-normal outline-none focus:border-ink sm:text-sm", err1 ? "border-2 border-danger" : "border-[#d5d7da]")} /></span>
            {err1 && <span className="text-xs font-normal text-danger">{err1}</span>}
          </label>
          <p className="flex gap-2.5 rounded-xl bg-subtle px-3.5 py-3 text-xs text-muted"><b className="text-ink">i</b>We send a prompt to check this number. We may take GH₵1 and give it back right away. Nothing else is charged.</p>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2.5 rounded-[14px] bg-app p-4">
            <p className="text-sm font-semibold">Secure card page</p>
            <p className="text-[13px] text-muted">You enter your card details on our payment partner&apos;s secure page. Rink never sees or stores your card number. Visa and Mastercard work.</p>
            {testMode && <div className="flex flex-col gap-2"><p className="text-xs font-semibold text-[#B54708]">Test mode: pick a pretend card</p>
              <Radio on={card === "visa4242"} onClick={() => setCard("visa4242")} title="Visa ending 4242" sub="Test card" />
              <Radio on={card === "mc5555"} onClick={() => setCard("mc5555")} title="Mastercard ending 5555" sub="Test card" />
              <Radio on={card === "visa0002"} onClick={() => setCard("visa0002")} title="Visa ending 0002" sub="Test card that is always declined" /></div>}
          </div>
          <p className="flex gap-2.5 rounded-xl bg-subtle px-3.5 py-3 text-xs text-muted"><b className="text-ink">i</b>We may take GH₵1 to check the card and give it back right away.</p>
        </>
      )}
      {!first && <label className="flex items-center gap-2.5 text-[13px]"><input type="checkbox" checked={mk} onChange={(e) => setMk(e.target.checked)} className="h-[18px] w-[18px] accent-ink" />Make this my default</label>}
      <button type="button" onClick={send} disabled={working} className={cx(orange, wide)}>{tab === "momo" ? "Send prompt" : testMode ? "Add this card" : "Continue to secure page"}</button>
      {tab === "momo" && <p className="text-center text-xs text-muted">Rink never sees your PIN.</p>}
    </Dialog>
  );
}

function BlockDefault({ methods, id, pending, err, onClose, onGo }: { methods: Method[]; id: string; pending: boolean; err: string | null; onClose: () => void; onGo: (newId: string) => void }) {
  const others = methods.filter((m) => m.id !== id);
  const [sel, setSel] = useState((others.find((m) => m.is_backup) ?? others[0])?.id ?? "");
  const m = methods.find((x) => x.id === id);
  if (!m) return null;
  return (
    <Dialog open onClose={onClose} width={460} title={`${methodTitle(m)} is your default`} sub="Choose a new default first. Then you can remove this one.">
      <div className="flex flex-col gap-2">{others.map((o) => <Radio key={o.id} on={sel === o.id} onClick={() => setSel(o.id)} title={methodTitle(o)} sub={o.is_backup ? "Your backup now" : o.kind === "card" ? `Expires ${String(o.exp_month).padStart(2, "0")}/${String(o.exp_year).slice(-2)}` : "Mobile money"} />)}</div>
      {err && <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-[13px] text-danger">{err}</p>}
      <div className="flex gap-2.5"><button type="button" onClick={onClose} className={cx(light, "min-h-11 flex-1 text-sm")}>Cancel</button><button type="button" disabled={pending || !sel} onClick={() => onGo(sel)} className={cx(dark, "min-h-11 flex-1 text-sm")}>{pending ? "Working…" : "Make default and remove"}</button></div>
    </Dialog>
  );
}

function RenameWindow({ m, pending, err, onClose, onSave }: { m?: Method; pending: boolean; err: string | null; onClose: () => void; onSave: (name: string) => void }) {
  const [v, setV] = useState(m?.nickname ?? "");
  if (!m) return null;
  return (
    <Dialog open onClose={onClose} width={440} title="Rename this method" sub="Only you see this name. It helps you tell them apart.">
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Name
        <input value={v} onChange={(e) => setV(e.target.value)} maxLength={40} placeholder={m.masked} autoFocus className="min-h-11 rounded-[10px] border border-[#d5d7da] px-3 text-base font-normal outline-none focus:border-ink sm:text-sm" />
      </label>
      {err && <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-[13px] text-danger">{err}</p>}
      <div className="flex gap-2.5"><button type="button" onClick={onClose} className={cx(light, "min-h-11 flex-1 text-sm")}>Cancel</button><button type="button" disabled={pending} onClick={() => onSave(v)} className={cx(dark, "min-h-11 flex-1 text-sm")}>Save</button></div>
    </Dialog>
  );
}
