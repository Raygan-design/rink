"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { addMethod, cancelPlan, makeBackup, makeDefault, moreReceipts, payAgain, removeMethod, renameMethod, resumePlan, savePlanInterest, setCardFallback, startPlan, switchPeriod, switchPlan, testState, type BillingResult } from "@/app/dashboard/settings/billing-actions";
import { Check, CreditCard, Plus, Smartphone, X } from "lucide-react";
import { Dialog } from "@/components/Dialog";
import {
  awaitMomoApproval, billedFor, billedLine, canRemove, canSettle, chargeFor, momoAmount, chargeCurrencyFor, CURRENCY_REFUSAL, dayLong, expiryState, fmtMoney, keepUntil, maskCard, maskMomo, methodTitle,
  MOMO_RESEND_AFTER, MOMO_WAIT_SECONDS, momoNumberError, NETWORKS, perMonth, receiptNumber, renewalTerms, saveTag, subView, switchQuote,
  type Method, type Period, type Receipt, type Sub, type SubRow,
} from "@/lib/billing";
import { BRAND } from "@/lib/brand";
import { billingCurrency, PRICES, type BillingCurrency, type PaidPlan } from "@/lib/currency";

import { FootNote, noticeBtn, PeriodToggle, PlanFeatures, PlanHeading, PlanNotice, PlanPrice, Segmented } from "@/components/plan/PlanBits";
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
  | { t: "wait"; method: Method; run: () => Promise<BillingResult> } | { t: "paid"; text: string }
  | { t: "manage" } | { t: "cancel" } | { t: "another"; method?: string } | { t: "remove"; id: string } | { t: "blockDefault"; id: string }
  | { t: "blockOnly"; id: string } | { t: "rename"; id: string } | { t: "confirm"; text: string; run: () => Promise<BillingResult> };

const PLAN_NAME: Record<string, string> = { starter: "Starter", pro: "Pro", studio: "Pro" };
const btn = `${hit} rounded-[10px] px-4 py-2.5 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50`;
const dark = `${btn} bg-ink text-white hover:opacity-90`;
const light = `${btn} border border-[#d5d7da] bg-surface text-ink hover:bg-subtle`;
const orange = `${btn} bg-accent text-white hover:opacity-90`;
const danger = `${btn} bg-danger text-white hover:opacity-90`;
const wide = "w-full min-h-11 text-sm!";
const card = "flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5";

function Note({ tone, title, children, action }: { tone: "ok" | "warn" | "bad" | "info"; title: string; children?: ReactNode; action?: ReactNode }) {
  return <PlanNotice tone={tone} title={title} action={action}>{children}</PlanNotice>;
}
function Pill({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "dark" | "bad" | "warn" | "ok" }) {
  const c = { muted: "bg-subtle text-muted", dark: "bg-ink text-white", bad: "bg-[#FEF3F2] text-danger", warn: "bg-[#FFFAEB] text-[#B54708]", ok: "bg-ok-soft text-ok-ink" }[tone];
  return <span className={cx("shrink-0 rounded-full px-2 py-[3px] text-xs font-semibold leading-[15px]", c)}>{children}</span>;
}
function Brand({ m }: { m: Pick<Method, "brand"> }) {
  const d: Record<string, [string, string, string]> = { visa: ["bg-[#1A3380] text-white", "VISA", ""], mastercard: ["border border-line bg-subtle text-[#EB5A2D]", "MC", ""], mtn: ["bg-[#F5C518] text-ink", "MoMo", ""], telecel: ["bg-[#E60000] text-white", "Telecel", ""], airteltigo: ["bg-[#D71920] text-white", "AT", ""] };
  const x = d[m.brand] ?? d.visa;
  return <span className={cx("grid h-[30px] w-11 shrink-0 place-items-center rounded-md text-[10px] font-semibold", x[0])} aria-hidden>{x[1]}</span>;
}
function Radio({ on, title, sub, onClick, disabled, icon: Ico }: { icon?: typeof Plus; on: boolean; title: ReactNode; sub?: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} className={cx("flex items-center gap-3 rounded-xl px-3.5 py-3 text-left disabled:opacity-50", on ? "border-2 border-ink" : "border border-line hover:bg-app")}>
      <span className={cx("grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.5px]", on ? "border-ink" : "border-[#d5d7da]")}>{on && <i className="block h-2 w-2 rounded-full bg-ink" />}</span>
      {Ico && <Ico size={18} aria-hidden className="shrink-0 text-muted" />}
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-[17px]">{title}</span>{sub && <span className="block text-xs leading-[15px] text-muted">{sub}</span>}</span>
    </button>
  );
}
/** Same look as the Monthly / Yearly switch on the landing page (one component: PlanBits). */
const Seg = Segmented;

/**
 * Used from a locked Invoices / Forms screen: only the pay windows show, over the page the person is on (Figma U2 and U3).
 * `start` is the plan they picked; `onBack` goes back to the two-plan window, `onPaid` shows the "You are on …" window.
 */
export interface InPlace { start: { plan: PaidPlan; period: Period }; onBack: () => void; onClose: () => void; onPaid: () => void }

export function BillingScreen({ b, demo, inPlace }: { b: BillingProps; demo?: boolean; inPlace?: InPlace }) {
  const router = useRouter();
  const { sub, receipts, country, testMode } = b;
  // the demo can add a way to pay with fake data (nothing is saved): they only live in this window
  const [demoAdded, setDemoAdded] = useState<Method[]>([]);
  const methods = demo ? [...b.methods, ...demoAdded] : b.methods;
  const cur: BillingCurrency = "USD"; // prices are shown in US$; mobile money is charged in cedis (see momoLine)
  const now = useMemo(() => new Date(), []);
  const view = subView(sub, methods, now);
  const planName = sub ? PLAN_NAME[sub.plan] : "Free";
  const [w, setW] = useState<Win | null>(() => (inPlace ? (b.methods.length ? { t: "pay", plan: inPlace.start.plan, period: inPlace.start.period } : { t: "add", then: inPlace.start }) : null));
  const [err, setErrRaw] = useState<string | null>(null);
  const [errFix, setErrFix] = useState(false);
  const setErr = (e: string | null, fix?: boolean) => { setErrRaw(e); setErrFix(!!fix); };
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
    if (r.error) { setErr(r.error, r.fix === "renew"); return; }
    // the server wants a clear yes first (it says what will be charged): ask, then run `again`
    if (r.confirm && again) { setErr(null); setMenu(null); setW({ t: "confirm", text: r.confirm, run: again }); return; }
    setErr(null); if (r.message) say(r.message);
    after?.(r); if (!inPlace) router.refresh();
  });

  /**
   * Take a payment. Mobile money first shows "Check your phone" (the same window the add-number step uses); a card goes straight through.
   * A demo walks the same screens with fake data and saves nothing.
   */
  const payFlow = (m: Method | undefined, run: () => Promise<BillingResult>, owes = true) => {
    const paid = (r: BillingResult) => { if (inPlace) { inPlace.onPaid(); return; } setW({ t: "paid", text: demo ? "This is a demo. Nothing was charged or saved." : r.message ?? "Thank you." }); if (!demo) router.refresh(); };
    if (m?.kind === "momo" && owes) { setErr(null); setMenu(null); setW({ t: "wait", method: m, run: demo ? async () => ({ message: "Paid." }) : run }); return; }
    start(async () => {
      // demo only: ?refuse=renew shows the answer a plan that is past due gets (the "Renew now" link under the error)
      if (demo && /[?&]refuse=renew\b/.test(window.location.search)) { setErr("Your last payment did not go through. Renew your plan first, then you can switch plans.", true); return; }
      if (demo) { await new Promise((r) => setTimeout(r, 900)); paid({ message: "Paid." }); return; }
      const r = await run();
      if (r.error) { setErr(r.error, r.fix === "renew"); return; }
      if (r.confirm) { setErr(null); setW({ t: "confirm", text: r.confirm, run: async () => run() }); return; }
      setErr(null); paid(r);
    });
  };
  const usable = methods.filter((m) => expiryState(m) !== "expired");
  const defaultId = methods.find((m) => m.is_default)?.id;
  const methodOf = (id: string | null | undefined) => methods.find((m) => m.id === id);
  // the plan is kept 7 days from its end date (never from the day a payment failed)
  const graceEnd = sub ? dayLong(keepUntil(sub.period_end)) : "";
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
      {view === "free" && <Note tone="info" title="Upgrade to unlock more">Invoices, forms, saved clients, longer page insights and more.</Note>}
      {view === "active" && sub && row?.pending_plan && <Note tone="info" title={`${PLAN_NAME[row.pending_plan]} starts on ${dayLong(sub.period_end)}`}>You keep {planName} until then. Nothing more is charged today.</Note>}
      {view === "active" && sub && methodOf(sub.method_id)?.kind === "momo" && <Note tone="info" title={`Renew by ${dayLong(sub.period_end)}. We email you 3 days before.`} action={<button type="button" onClick={() => open({ t: "manage" })} className={noticeBtn}>See billing details</button>}>Mobile money is paid by you each time, on your phone. {methodTitle(methodOf(sub.method_id)!)}.</Note>}
      {view === "active" && sub && methodOf(sub.method_id)?.kind !== "momo" && <Note tone="info" title={`Your next bill of ${fmtMoney(sub.currency, row?.pending_plan || row?.pending_period ? chargeFor(row.pending_plan ?? (sub.plan as PaidPlan), sub.currency, row.pending_period ?? sub.period) : sub.amount)} will be charged on ${dayLong(sub.period_end)}`} action={<button type="button" onClick={() => open({ t: "manage" })} className={noticeBtn}>See billing details</button>}>To {methodOf(sub.method_id) ? methodTitle(methodOf(sub.method_id)!) : "your payment method"}.</Note>}
      {view === "ending" && sub && <Note tone="info" title="Your plan is cancelled" action={<button type="button" disabled={pending} onClick={() => act(() => resumePlan(), undefined, () => resumePlan(true))} className={noticeBtn}>Keep {planName}</button>}>You keep {planName} until {dayLong(sub.period_end)}. After that your page moves to Free. Nothing is deleted.</Note>}
      {view === "ends_soon" && sub && (ended
        ? <Note tone="warn" title={`${planName} ended on ${dayLong(sub.period_end)}`} action={<button type="button" onClick={() => open({ t: "another" })} className={noticeBtn}>Renew now</button>}>Mobile money does not renew by itself. {graceEnd ? `Pay by ${graceEnd} to keep ${planName}.` : `Pay again to keep ${planName}.`} Nothing on your page was deleted.</Note>
        : <Note tone="warn" title={`${planName} ends on ${dayLong(sub.period_end)}`} action={<button type="button" onClick={() => open({ t: "another" })} className={noticeBtn}>Renew now</button>}>Mobile money does not renew by itself. Pay again before then to keep {planName}. We also email you 3 days before.</Note>)}
      {view === "failed" && <Note tone="bad" title="Your payment did not go through" action={<button type="button" onClick={() => open({ t: "another" })} className={noticeBtn}>Try again</button>}>You keep {planName} until {graceEnd}. Try again or pay another way and nothing changes.</Note>}
      {sub && <div className="flex flex-col gap-0.5"><p className="flex items-baseline gap-2"><span className="font-display text-[34px] font-bold leading-[40px] tracking-[-0.015em]">{fmtMoney(sub.currency, per)}</span><span className="text-sm text-muted">a month</span></p><p className="text-[13px] leading-[18px] text-muted">{billedLine(sub.period, sub.currency, sub.amount || chargeFor(sub.plan, sub.currency, sub.period))}{view === "ending" ? " · will not be charged again" : ""}</p></div>}
      {!sub && <PlanPrice plan="free" period="monthly" />}
      <div className="flex flex-wrap gap-2">
        {!sub && <button type="button" onClick={() => open({ t: "plans" })} className={dark}>Upgrade</button>}
        {sub && view !== "ending" && sub.plan !== "pro" && (sub.plan as string) !== "studio" && <button type="button" onClick={() => open({ t: "plans" })} className={dark}>Upgrade</button>}
        {sub && <button type="button" onClick={() => open({ t: "manage" })} className={light}>Manage billing</button>}
        {sub && view !== "ending" && <button type="button" onClick={() => open({ t: "cancel" })} className={cx(light, "text-danger!")}>Cancel plan</button>}
      </div>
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
              <button type="button" aria-label={`Actions for ${methodTitle(m)}`} aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? null : m.id)} className={cx(hit, "grid h-8 w-8 place-items-center rounded-lg -my-px text-lg font-semibold text-muted hover:bg-surface", menu === m.id && "border border-[#d5d7da] bg-surface")}>⋯</button>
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
        {([["fail", "Make a payment fail"], ["expire", "Make the card expire"], ["near_end", "2 days left"], ["ended", "Period ended"], ["grace_over", "Grace days over"], ["reset", "Clear test data"]] as const).map(([k, l]) => (
          <button key={k} type="button" disabled={pending} onClick={() => act(() => testState(k))} className={cx(light, "py-2 text-xs")}>{l}</button>
        ))}
      </div>
    </section>
  );

  /* ───────────── windows ───────────── */
  const close = () => open(null);
  const ErrorLine = () => (err ? (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-lg bg-[#FEF3F2] px-3 py-2 text-[13px] text-danger">
      <p>{err}</p>
      {errFix && sub && <button type="button" onClick={() => open({ t: "another" })} className={cx(hit, "font-semibold underline")}>Renew now</button>}
    </div>
  ) : null);
  return (
    <>
      {!inPlace && <>{planCard}{methodsCard}{receiptsCard}{tools}</>}
      {toast && <div role="status" className="fixed left-1/2 top-5 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-xl bg-ink px-4 py-3 text-[13px] font-medium text-white shadow-lg"><span className="font-bold text-[#17B26A]">✓</span>{toast}</div>}

      {w?.t === "plans" && <PlansWindow {...{ cur, country, sub, testMode, pending }} onClose={close} onPick={(plan, period) => (methods.length ? open({ t: "pay", plan, period }) : open({ t: "add", then: { plan, period } }))} onSave={(plan, period) => act(() => savePlanInterest(plan, period), () => open(null))} onFree={() => open({ t: "cancel" })} onKeep={() => sub && act(() => switchPlan(sub.plan, sub.period), close)} />}

      {w?.t === "pay" && (() => {
        const p = w;
        // switching from a running plan: upgrade pays the difference for the days left; downgrade waits for the end of the period
        const q = sub && sub.status === "active" ? switchQuote(sub, p.plan, now) : null;
        // a running plan is paid in its own money: cedis by mobile money, dollars by card
        const payable = sub ? usable.filter((m) => canSettle(sub, m)) : usable;
        const sel = (p.method && payable.some((m) => m.id === p.method) ? p.method : undefined) ?? (payable.find((m) => m.id === defaultId) ?? payable[0])?.id;
        const selMethod = methods.find((m) => m.id === sel);
        const pc = sub ? sub.currency : chargeCurrencyFor(selMethod?.kind);
        const amt = q?.kind === "upgrade" ? q.charge : q?.kind === "downgrade" ? 0 : chargeFor(p.plan, pc, p.period);
        const later = fmtMoney(pc, chargeFor(p.plan, pc, p.period));
        const gone = q?.kind === "ended";
        return (
          <Dialog open onClose={close} title={`${sub?.plan === p.plan ? "Pay for" : q?.kind === "downgrade" ? "Switch to" : "Upgrade to"} ${PLAN_NAME[p.plan]}`} sub={PLANS.find((x) => x.key === p.plan)!.blurb} back={{ label: "Back to plans", onClick: () => open({ t: "plans" }) }}>
            <PeriodToggle period={p.period} setPeriod={(v) => setW({ ...p, period: v })} tag={saveTag([p.plan], cur)} />
            <div className="flex flex-col gap-2"><p className="text-[13px] font-semibold leading-4">Pay with</p>
              {payable.map((m) => <Radio key={m.id} icon={m.kind === "momo" ? Smartphone : CreditCard} on={sel === m.id} onClick={() => setW({ ...p, method: m.id })} title={methodTitle(m)} sub={m.kind === "momo" ? "You approve on your phone and renew by hand" : "Renews by itself"} />)}
              {sub && payable.length === 0 && <p className="rounded-lg bg-app px-3 py-2 text-xs text-muted">{CURRENCY_REFUSAL(sub)} Add one below.</p>}
              <button type="button" onClick={() => open({ t: "add", then: { plan: p.plan, period: p.period } })} className="flex items-center gap-2 rounded-xl border border-[#d5d7da] px-3.5 py-3 text-left text-[13px] font-semibold leading-4 hover:bg-app"><Plus size={15} aria-hidden /> Add a payment method</button>
            </div>
            <hr className="border-line" />
            <div className="flex items-start text-[13px] leading-4"><span className="text-muted">{PLAN_NAME[p.plan]} · {p.period === "yearly" ? "Yearly" : "Monthly"}</span><span className="ml-auto text-right text-muted">{fmtMoney(cur, perMonth(p.plan, cur, p.period))} a month<br /><span className="text-xs leading-[15px]">{billedFor(p.plan, cur, p.period)}</span></span></div>
            {pc === "GHS" && !sub && <p className="text-xs text-muted">Mobile money is charged in cedis: {momoAmount(p.plan, p.period)}.</p>}
            <div className="flex items-baseline"><span className="text-[13px] leading-4 text-muted">Pay today</span><span className="ml-auto text-sm font-semibold leading-[17px]">{fmtMoney(pc, amt)}</span></div>
            {q?.kind === "upgrade" && <p className="text-xs text-muted">You pay {fmtMoney(pc, q.charge)} now for the rest of this period ({fmtMoney(pc, q.credit)} you already paid for {planName} is taken off). From {dayLong(sub!.period_end)}, {PLAN_NAME[p.plan]} is {later} {p.period === "yearly" ? "a year" : "a month"}.{(sub as SubRow).cancel_at_period_end ? " This also keeps your plan going: it will no longer end on " + dayLong(sub!.period_end) + "." : ""}</p>}
            {q?.kind === "downgrade" && <p className="text-xs text-muted">You keep {planName} until {dayLong(sub!.period_end)}. Then you move to {PLAN_NAME[p.plan]} at {later} {p.period === "yearly" ? "a year" : "a month"}. Nothing is charged today.</p>}
            {gone && <Note tone="warn" title="Your plan has ended" action={<button type="button" onClick={() => open({ t: "another" })} className={noticeBtn}>Renew now</button>}>Renew it first, then you can switch plans.</Note>}
            {!testMode && <Note tone="info" title="Payments aren't switched on yet">Nothing is charged. Choosing a plan in the list saves your pick, and we tell you when you can pay.</Note>}
            <ErrorLine />
            <button type="button" disabled={pending || !sel || (!testMode && !demo) || gone} onClick={() => payFlow(selMethod, () => (q && q.kind !== "same" ? switchPlan(p.plan, p.period, sel!, true) : startPlan(p.plan, p.period, sel!)), amt > 0)} className={cx(orange, wide)}>{pending ? "Working…" : q?.kind === "downgrade" ? `Switch on ${dayLong(sub!.period_end)}` : `Pay ${fmtMoney(pc, amt)}`}</button>
            <FootNote>{testMode ? "Test mode: this is pretend. No real money moves." : "Rink never sees your card number or mobile money PIN."} Cancel any time. {REFUND}</FootNote>
          </Dialog>
        );
      })()}

      {w?.t === "add" && <AddWindow testMode={testMode} demo={demo} country={country} first={methods.length === 0} onClose={close} then={w.then} onBack={() => open({ t: "plans" })}
        onAdded={(id, label, wasDefault, m) => { if (demo && m) setDemoAdded((x) => [...x.map((y) => (wasDefault ? { ...y, is_default: false } : y)), m]); router.refresh(); const t = w.then; if (t && t !== "manage") { say(`${label} added.`); setW({ t: "pay", plan: t.plan, period: t.period, method: id }); } else return { id, wasDefault }; }} />}

      {w?.t === "wait" && <MomoWait key={w.method.id} label={w.method.masked} last4={w.method.last4} testMode={testMode} run={w.run}
        onApproved={(r) => { if (inPlace) { inPlace.onPaid(); return; } setW({ t: "paid", text: demo ? "This is a demo. Nothing was charged or saved." : r.message ?? "Thank you." }); if (!demo) router.refresh(); }} onClose={close} />}

      {w?.t === "paid" && (
        <Dialog open onClose={close} width={440}>
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-ok-ink text-white" aria-hidden><Check size={28} strokeWidth={2.6} /></span>
            <h2 role="status" className="text-xl font-semibold">Payment received</h2>
            <p className="text-[13px] text-muted">{w.text} Your receipt is in Plan and billing.</p>
          </div>
          <button type="button" onClick={close} className={cx(dark, wide)}>Done</button>
        </Dialog>
      )}

      {w?.t === "another" && sub && (() => {
        // the amount is what the renewal really charges (a waiting downgrade or period switch comes in now): the same number payAgain uses
        const terms = renewalTerms(sub as SubRow);
        const payable = usable.filter((m) => canSettle(sub, m));
        const own = payable.find((m) => m.id === sub.method_id);
        // a mobile money plan that is ending: its own number first. A declined card: pick a different way.
        const sel = (w.method && payable.some((m) => m.id === w.method) ? w.method : undefined) ?? (view === "ends_soon" ? (own ?? payable[0]) : (payable.find((m) => m.id !== sub.method_id) ?? payable[0]))?.id;
        const selMethod = methods.find((m) => m.id === sel);
        const forWhat = `${PLAN_NAME[terms.plan]}, ${terms.period}`;
        return (
          <Dialog open onClose={close} title={view === "ends_soon" ? `Renew ${planName}` : "Pay with another method"} sub={`${view === "failed" ? `Your ${methodOf(sub.method_id) ? methodTitle(methodOf(sub.method_id)!) : "payment"} was declined. ` : ""}Pick one to pay ${fmtMoney(sub.currency, terms.amount)} now for ${forWhat}.`}>
            <div className="flex flex-col gap-2">
              {payable.map((m) => <Radio key={m.id} icon={m.kind === "momo" ? Smartphone : CreditCard} on={sel === m.id} onClick={() => setW({ t: "another", method: m.id })} title={methodTitle(m)} sub={m.kind === "momo" ? "You approve on your phone" : `Expires ${String(m.exp_month).padStart(2, "0")}/${String(m.exp_year).slice(-2)}`} />)}
              {payable.length === 0 && <p className="rounded-lg bg-app px-3 py-2 text-xs text-muted">{CURRENCY_REFUSAL(sub)} Add one below.</p>}
              <button type="button" onClick={() => open({ t: "add", then: "manage" })} className="rounded-xl border border-[#d5d7da] px-3.5 py-3 text-left text-[13px] font-semibold leading-4 hover:bg-app">+ Add a new payment method</button>
            </div>
            <div className="flex items-baseline"><span className="text-[13px] leading-4 text-muted">{forWhat}</span></div>
            <div className="flex items-baseline"><span className="text-[13px] leading-4 text-muted">Pay today</span><span className="ml-auto text-sm font-semibold leading-[17px]">{fmtMoney(sub.currency, terms.amount)}</span></div>
            <ErrorLine />
            <button type="button" disabled={pending || !sel} onClick={() => payFlow(selMethod, () => payAgain(sel!))} className={cx(orange, wide)}>{pending ? "Working…" : `Pay ${fmtMoney(sub.currency, terms.amount)}`}</button>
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
          <div className="flex items-center gap-3 rounded-xl bg-app px-3.5 py-3"><div className="flex-1"><p className="text-xs text-muted">Receipts go to</p><p className="text-sm font-semibold">{b.email}</p></div></div>
          <ErrorLine />
          <button type="button" onClick={close} className={cx(dark, wide)}>Done</button>
        </Dialog>
      )}

      {w?.t === "cancel" && sub && (() => {
        const failing = sub.status === "past_due";
        const day = failing ? graceEnd : dayLong(sub.period_end);
        return (
          <Dialog open onClose={close} width={460} title={`Cancel ${planName}?`} sub={failing
            ? `Your last payment did not go through. You keep ${planName} until ${graceEnd} if you pay before then. If you cancel now, we stop trying to charge you and your page moves to Free. Nothing is deleted.`
            : `You keep ${planName} until ${dayLong(sub.period_end)}. After that your page moves to Free. Nothing is deleted.`}>
            <div className="flex flex-col gap-2 rounded-xl bg-app px-3.5 py-3"><p className="text-[13px] font-semibold">{failing ? "What changes when your page moves to Free" : `What changes on ${day}`}</p>
              {[
                "New invoices, new forms and new saved clients stop. Everything you already made stays, and you can still open and download it.",
                "Smart rules pause. They come back if you return.",
                "QR codes come with Starter and Pro. CSV downloads need Pro.",
                "Insights go back to 7 days.",
              ].map((t) => <p key={t} className="flex gap-2 text-[13px] text-muted"><span>•</span>{t}</p>)}</div>
            <ErrorLine />
            <div className="flex gap-2.5"><button type="button" onClick={close} className={cx(dark, "min-h-11 flex-1 text-sm!")}>Keep {planName}</button><button type="button" disabled={pending} onClick={() => act(cancelPlan, close)} className={cx(light, "min-h-11 flex-1 text-sm! text-danger!")}>{pending ? "Working…" : "Cancel plan"}</button></div>
          </Dialog>
        );
      })()}

      {w?.t === "remove" && (() => { const m = methodOf(w.id); if (!m) return null; return (
        <Dialog open onClose={close} width={440} title={`Remove ${methodTitle(m)}?`} sub="It will no longer be used for payments. Your plan is not affected.">
          <ErrorLine />
          <div className="flex gap-2.5"><button type="button" onClick={close} className={cx(light, "min-h-11 flex-1 text-sm!")}>Keep it</button><button type="button" disabled={pending} onClick={() => act(() => removeMethod(m.id), close)} className={cx(danger, "min-h-11 flex-1 text-sm!")}>{pending ? "Removing…" : "Remove"}</button></div>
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
          <div className="flex gap-2.5"><button type="button" onClick={close} className={cx(light, "min-h-11 flex-1 text-sm!")}>Not now</button><button type="button" disabled={pending} onClick={() => act(c.run, close)} className={cx(dark, "min-h-11 flex-1 text-sm!")}>{pending ? "Working…" : "Yes, go ahead"}</button></div>
        </Dialog>); })()}

      {w?.t === "rename" && <RenameWindow m={methodOf(w.id)} pending={pending} err={err} onClose={close} onSave={(n) => act(() => renameMethod(w.id, n), close)} />}
    </>
  );
}

/* ───────────── pieces of windows ───────────── */

function PlansWindow({ sub, testMode, pending, onClose, onPick, onSave, onFree, onKeep }: {
  cur: BillingCurrency; country: string | null; sub: Sub | null; testMode: boolean; pending: boolean; onClose: () => void; onPick: (p: PaidPlan, period: Period) => void; onSave: (p: PaidPlan, period: Period) => void; onFree: () => void; onKeep: () => void;
}) {
  const view: BillingCurrency = "USD";
  // opens on the person's own period, so the price they see is the price they pay
  const [period, setPeriod] = useState<Period>(sub?.period ?? "yearly");
  const waiting = !!(sub as SubRow | null)?.pending_plan;
  const rank = (k: string) => (k === "pro" ? 2 : k === "starter" ? 1 : 0);
  const mine = rank(sub?.plan ?? "free");
  return (
    <Dialog open onClose={onClose} width={880} title="Choose a plan" sub="Pick the plan that fits. You can change or cancel any time.">
      <PeriodToggle period={period} setPeriod={setPeriod} tag={saveTag(["starter", "pro"], view)} />
      <div className="grid gap-3.5 sm:grid-cols-3">
        {PLANS.map((p) => {
          const current = (sub?.plan ?? "free") === p.key;
          const paid = p.key !== "free";
          const verb = !sub ? "Choose" : rank(p.key) > mine ? "Upgrade to" : "Switch to";
          return (
            <div key={p.key} className={cx("group flex flex-col gap-4 rounded-2xl bg-surface p-5 transition", current ? "border-2 border-ink" : cx("border border-line", paid && "hover:border-accent focus-within:border-accent"))}>
              <PlanHeading plan={p.key} badge={current ? <span className="inline-block rounded-full bg-subtle px-3 py-1.5 text-xs font-semibold leading-[14px] text-muted">Your plan</span> : undefined} />
              <PlanPrice plan={p.key} period={period} cur={view} />
              <div className="flex-1"><PlanFeatures plan={p.key} /></div>
              {p.key === "free"
                ? <button type="button" disabled={!sub} onClick={onFree} className={cx(light, "min-h-11 text-sm!")}>{sub ? "Switch to Free" : "Current plan"}</button>
                : current && waiting
                ? <button type="button" disabled={pending} onClick={onKeep} className={cx(light, "min-h-11 text-sm!")}>Keep {p.name}</button>
                : <button type="button" disabled={current || pending} onClick={() => (testMode ? onPick(p.key as PaidPlan, period) : onSave(p.key as PaidPlan, period))}
                    className={cx(light, "min-h-11 text-sm!", !current && "hover:border-accent! hover:bg-accent! hover:text-white! group-hover:border-accent group-hover:bg-accent group-hover:text-white group-focus-within:border-accent group-focus-within:bg-accent group-focus-within:text-white")}>{current ? "Current plan" : `${verb} ${p.name}`}</button>}
            </div>
          );
        })}
      </div>
      <FootNote icon={CreditCard}>Prices and card payments are in US dollars. {REFUND}</FootNote>
    </Dialog>
  );
}

/**
 * "Check your phone": the one window that waits for a mobile money approval. Used when a number is added AND when a saved
 * number pays. It calls awaitMomoApproval (billing.ts) and then `run` (the server action). 45 seconds, then it times out.
 * Resend prompt starts a new wait after 20 seconds (the server action is idempotent: the same payment can never be taken twice).
 * In test mode and in the demo the approval is pretend; real Paystack only has to replace awaitMomoApproval.
 */
function MomoWait({ label, last4, testMode, run, onApproved, onClose }: {
  label: string; last4: string; testMode: boolean; onClose: () => void;
  run: () => Promise<BillingResult & { id?: string }>; onApproved: (r: BillingResult & { id?: string }) => void;
}) {
  const [stage, setStage] = useState<"wait" | "working" | "timeout" | "declined" | "error">("wait");
  const [left, setLeft] = useState(MOMO_WAIT_SECONDS);
  const [round, setRound] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const runRef = useRef(run); runRef.current = run;
  const okRef = useRef(onApproved); okRef.current = onApproved;
  useEffect(() => {
    if (stage !== "wait") return;
    let alive = true;
    const ac = new AbortController();
    setLeft(MOMO_WAIT_SECONDS);
    const tick = window.setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000);
    awaitMomoApproval({ last4, signal: ac.signal }).then(async (out) => {
      if (!alive) return;
      if (out === "declined") { setStage("declined"); return; }
      if (out !== "approved") return;
      window.clearInterval(tick); setStage("working");
      const r = await runRef.current();
      if (r.error) { setMsg(r.error); setStage("error"); } else okRef.current(r);
    });
    return () => { alive = false; ac.abort(); window.clearInterval(tick); };
  }, [stage, round, last4]);
  useEffect(() => { if (stage === "wait" && left <= 0) setStage("timeout"); }, [left, stage]);
  const again = () => { setMsg(null); setResent(false); setStage("wait"); setRound((x) => x + 1); };
  const canResend = stage === "wait" && left <= MOMO_WAIT_SECONDS - MOMO_RESEND_AFTER;
  if (stage === "timeout" || stage === "declined" || stage === "error") return (
    <Dialog open onClose={onClose} width={440}>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-danger text-white" aria-hidden><X size={28} strokeWidth={2.6} /></span>
        <h2 className="text-xl font-semibold">We could not take this</h2>
        <p role="alert" className="text-[13px] text-muted">{stage === "error" ? `${msg} ` : stage === "declined" ? "The PIN was wrong. " : "The prompt timed out or the PIN was wrong. "}Nothing was charged.</p>
      </div>
      <button type="button" onClick={again} className={cx(orange, wide)}>Try again</button>
      <button type="button" onClick={onClose} className="min-h-11 text-[13px] font-semibold text-muted">Cancel</button>
    </Dialog>
  );
  return (
    <Dialog open onClose={onClose} width={440} title={stage === "working" ? "Taking your payment" : "Check your phone"}>
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <span className="h-14 w-14 animate-spin rounded-full border-[5px] border-line border-t-accent" aria-hidden />
        {stage === "working"
          ? <p className="text-[13px] text-muted">Approved. One moment…</p>
          : <>
              <p className="text-[13px] text-muted">We sent a prompt to {label}. Approve it with your PIN.</p>
              <p role="timer" className="text-[13px] font-semibold">Waiting… 0:{String(left).padStart(2, "0")}</p>
              {resent && <p className="text-xs text-muted">We sent it again.</p>}
              {testMode && <p className="text-xs text-muted">Test mode: it approves itself in a moment. A number ending 1111 gets the wrong PIN, one ending 0000 never answers.</p>}
            </>}
      </div>
      <div className="flex gap-2.5">
        <button type="button" disabled={!canResend} onClick={() => { setResent(true); setRound((x) => x + 1); }} className={cx(light, "min-h-11 flex-1 text-sm!")}>Resend prompt</button>
        <button type="button" onClick={onClose} disabled={stage === "working"} className={cx(light, "min-h-11 flex-1 text-sm!")}>Cancel</button>
      </div>
    </Dialog>
  );
}

function AddWindow({ testMode, demo, country, first, then, onClose, onBack, onAdded }: {
  testMode: boolean; demo?: boolean; country: string | null; first: boolean; then?: { plan: PaidPlan; period: Period } | "manage"; onClose: () => void; onBack: () => void;
  onAdded: (id: string, label: string, wasDefault: boolean, m?: Method) => { id: string; wasDefault: boolean } | void;
}) {
  // mobile money exists only for Ghana accounts; it comes first for them. Everyone else adds a card.
  const gh = (country ?? "").toUpperCase() === "GH";
  const [tab, setTab] = useState<"momo" | "card">(gh ? "momo" : "card");
  const [network, setNetwork] = useState("mtn");
  const [number, setNumber] = useState("");
  const [card, setCard] = useState("visa4242");
  const [mk, setMk] = useState(false);
  const [step, setStep] = useState<"form" | "wait" | "ok" | "fail">("form");
  const [err, setErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<string | null>(null);
  const [added, setAdded] = useState<{ id: string; label: string; isDefault: boolean } | null>(null);
  const [working, setWorking] = useState(false);
  const router = useRouter();
  const asMethod = (id: string): Method => tab === "momo"
    ? { id, kind: "momo", brand: network as Method["brand"], last4: number.replace(/\D/g, "").slice(-4), masked: maskMomo(network as "mtn", number), exp_month: null, exp_year: null, nickname: null, is_default: mk || first, is_backup: false }
    : { id, kind: "card", brand: "visa", last4: "4242", masked: maskCard("visa", "4242"), exp_month: 8, exp_year: new Date().getUTCFullYear() + 2, nickname: null, is_default: mk || first, is_backup: false };
  /** saves the way to pay (a demo makes up one and saves nothing) */
  const save = async (): Promise<BillingResult & { id?: string }> => demo
    ? { message: `${asMethod("demo").masked} added.`, id: `demo-${Date.now()}` }
    : addMethod(tab === "momo" ? { kind: "momo", network, number, makeDefault: mk } : { kind: "card", card, makeDefault: mk });
  const finish = (res: BillingResult & { id?: string }) => {
    if (res.error) { if (/already saved/.test(res.error) || /Ghana/.test(res.error) || /looks like/.test(res.error)) { setFieldErr(res.error); setStep("form"); } else { setErr(res.error); setStep("fail"); } return; }
    const label = (res.message ?? "").replace(/ added\.$/, "") || "Payment method";
    const id = res.id ?? "";
    const out = onAdded(id, label, mk || first, demo ? asMethod(id) : undefined);
    if (out) { setAdded({ id: out.id, label, isDefault: out.wasDefault }); setStep("ok"); }
  };
  const send = async () => {
    setErr(null); setFieldErr(null);
    if (!testMode && !demo) { setStep("fail"); setErr("Adding a payment method opens when paid plans start."); return; }
    if (tab === "momo") {
      const bad = momoNumberError(number, network); // the same check the server runs
      if (bad) { setFieldErr(bad); return; }
      setStep("wait"); return;
    }
    setWorking(true);
    const [res] = await Promise.all([save(), new Promise((r) => setTimeout(r, 400))]);
    setWorking(false); finish(res);
  };
  const err1 = fieldErr;
  const recap = then && then !== "manage" ? `${PLAN_NAME[then.plan]} · ${then.period === "yearly" ? "Yearly" : "Monthly"} · ${fmtMoney("USD", chargeFor(then.plan, "USD", then.period))} ${then.period === "yearly" ? "a year" : "a month"}` : null;
  if (step === "wait") return <MomoWait label={maskMomo(network as "mtn", number)} last4={number.replace(/\D/g, "").slice(-4)} testMode={testMode || !!demo} run={save} onApproved={finish} onClose={() => setStep("form")} />;
  if (step === "ok" && added) return (
    <Dialog open onClose={onClose} width={440}>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-ok-ink text-white" aria-hidden><Check size={28} strokeWidth={2.6} /></span>
        <h2 role="status" className="text-xl font-semibold">{added.label} added</h2>
        <p className="text-[13px] text-muted">{tab === "momo" ? "You renew by hand with mobile money, and we email you 3 days before." : "Your card is saved. It renews by itself once you pick a plan."}</p>
      </div>
      <div className="flex gap-2.5">
        {!added.isDefault && <button type="button" disabled={working} onClick={async () => { setWorking(true); const r = demo ? { message: "demo" } : await makeDefault(added.id); setWorking(false); if (!r.error) { router.refresh(); onClose(); } }} className={cx(light, "min-h-11 flex-1 text-sm!")}>Make default</button>}
        <button type="button" onClick={onClose} className={cx(dark, "min-h-11 flex-1 text-sm!")}>Done</button>
      </div>
    </Dialog>
  );
  if (step === "fail") return (
    <Dialog open onClose={onClose} width={440}>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-danger text-white" aria-hidden><X size={28} strokeWidth={2.6} /></span>
        <h2 className="text-xl font-semibold">We could not add this</h2>
        <p className="text-[13px] text-muted">{err ?? "The prompt timed out or the PIN was wrong."} Nothing was charged.</p>
      </div>
      <button type="button" onClick={() => setStep("form")} className={cx(orange, wide)}>Try again</button>
      {gh && <button type="button" onClick={() => { setTab(tab === "momo" ? "card" : "momo"); setStep("form"); }} className={cx(light, wide)}>{tab === "momo" ? "Use a card instead" : "Use mobile money instead"}</button>}
      <button type="button" onClick={onClose} className="min-h-11 text-[13px] font-semibold text-muted">Cancel</button>
    </Dialog>
  );
  return (
    <Dialog open onClose={onClose} width={480} title="Add a payment method" sub={then && then !== "manage" ? "Saved for your plan. Then you pay." : "Saved for your plan. You can have as many as you like."} back={then && then !== "manage" ? { label: "Back to plans", onClick: onBack } : undefined}>
      {recap && <p className="rounded-xl bg-app px-3.5 py-2.5 text-[13px] font-semibold leading-4">{recap}</p>}
      {gh && <Seg value={tab} onChange={(v) => { setTab(v as "momo" | "card"); setFieldErr(null); }} options={[{ v: "momo", label: "Mobile money" }, { v: "card", label: "Card" }]} />}
      {tab === "momo" && gh ? (
        <>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold leading-4">Network
            <select value={network} onChange={(e) => { setNetwork(e.target.value); setFieldErr(null); }} className="min-h-11 rounded-[10px] border border-[#d5d7da] bg-surface px-3 text-sm font-normal outline-none focus:border-ink">{NETWORKS.map((n) => <option key={n.brand} value={n.brand}>{n.name}</option>)}</select>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold leading-4">Mobile money number
            <input value={number} onChange={(e) => { setNumber(e.target.value); setFieldErr(null); }} inputMode="tel" autoComplete="tel-national" placeholder="024 123 4567" maxLength={18} aria-invalid={!!err1} className={cx("min-h-11 min-w-0 rounded-[10px] border px-3 text-base font-normal outline-none focus:border-ink sm:text-sm", err1 ? "border-2 border-danger" : "border-[#d5d7da]")} />
            {err1 && <span role="alert" className="text-xs font-normal text-danger">{err1}</span>}
          </label>
          <p className="flex gap-2.5 rounded-xl bg-subtle px-3.5 py-3 text-xs leading-[18px] text-muted"><b className="font-semibold text-ink">i</b>We send a prompt to check this number. We may take GH₵1 and give it back right away. Nothing else is charged.</p>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2.5 rounded-[14px] bg-app p-4">
            <p className="text-sm font-semibold leading-[17px]">Secure card page</p>
            <p className="text-[13px] text-muted">You enter your card details on our payment partner&apos;s secure page. Rink never sees or stores your card number. Visa and Mastercard work.</p>
            {testMode && <div className="flex flex-col gap-2"><p className="text-xs font-semibold text-[#B54708]">Test mode: pick a pretend card</p>
              <Radio on={card === "visa4242"} onClick={() => setCard("visa4242")} title="Visa ending 4242" sub="Test card" />
              <Radio on={card === "mc5555"} onClick={() => setCard("mc5555")} title="Mastercard ending 5555" sub="Test card" />
              <Radio on={card === "visa0002"} onClick={() => setCard("visa0002")} title="Visa ending 0002" sub="Test card that is always declined" /></div>}
          </div>
          <p className="flex gap-2.5 rounded-xl bg-subtle px-3.5 py-3 text-xs leading-[18px] text-muted"><b className="font-semibold text-ink">i</b>We may take a small amount to check the card and give it back right away.</p>
        </>
      )}
      {!first && <label className="flex items-center gap-2.5 text-[13px]"><input type="checkbox" checked={mk} onChange={(e) => setMk(e.target.checked)} className="h-[18px] w-[18px] accent-ink" />Make this my default</label>}
      <button type="button" onClick={send} disabled={working} className={cx(orange, wide)}>{working ? "Working…" : tab === "momo" && gh ? "Send prompt" : testMode || demo ? "Add this card" : "Continue to secure page"}</button>
      {tab === "momo" && gh && <p className="text-center text-xs leading-[15px] text-muted">Rink never sees your PIN.</p>}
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
      <div className="flex gap-2.5"><button type="button" onClick={onClose} className={cx(light, "min-h-11 flex-1 text-sm!")}>Cancel</button><button type="button" disabled={pending || !sel} onClick={() => onGo(sel)} className={cx(dark, "min-h-11 flex-1 text-sm!")}>{pending ? "Working…" : "Make default and remove"}</button></div>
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
      <div className="flex gap-2.5"><button type="button" onClick={onClose} className={cx(light, "min-h-11 flex-1 text-sm!")}>Cancel</button><button type="button" disabled={pending} onClick={() => onSave(v)} className={cx(dark, "min-h-11 flex-1 text-sm!")}>Save</button></div>
    </Dialog>
  );
}
