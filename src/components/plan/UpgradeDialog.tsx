"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Check, Lock } from "lucide-react";
import { Dialog } from "@/components/Dialog";
import { BillingScreen } from "@/components/settings/BillingScreen";
import { billingCurrency, type PaidPlan } from "@/lib/currency";
import { fmtMoney, perMonth, type Period } from "@/lib/billing";
import { cx } from "@/lib/utils";
import type { Gate } from "@/lib/plan-gate";

/** The small lock that sits on a button a Free person cannot use yet (Figma I1). */
export function StarterTag({ className }: { className?: string }) {
  return <Lock size={14} strokeWidth={2.4} aria-hidden className={className} />;
}

const COPY = {
  invoices: { title: "Unlock invoices with Starter", body: "Make an invoice in a minute, send the link on WhatsApp, and tick it off when the money lands.", noun: "invoices", made: "Make your first invoice" },
  forms: { title: "Unlock forms with Starter", body: "Collect answers, bookings and orders from one link, and read every answer in one place.", noun: "forms", made: "Make your first form" },
} as const;

const SHORT_NAME: Record<PaidPlan, string> = { starter: "Starter", pro: "Pro" };

function PlanCard({ name, tag, hot, cur, plan, period, feats, onChoose }: { name: string; tag?: string; hot?: boolean; cur: "GHS" | "USD"; plan: PaidPlan; period: Period; feats: string[]; onChoose: () => void }) {
  const yearly = period === "yearly";
  return (
    <div className={cx("flex flex-col gap-3.5 rounded-2xl border bg-surface p-5", hot ? "border-2 border-accent" : "border-line")}>
      <div className="flex items-center gap-2">
        <p className="text-base font-semibold">{name}</p>
        {tag && <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-bold text-white", hot ? "bg-accent" : "bg-ink")}>{tag}</span>}
      </div>
      <p className="flex items-end gap-1.5"><span className="font-display text-[34px] font-bold leading-none">{fmtMoney(cur, perMonth(plan, cur, period))}</span><span className="pb-0.5 text-sm text-muted">a month</span></p>
      <p className="text-[13px] text-muted">{yearly ? `Paid yearly. Or ${fmtMoney(cur, perMonth(plan, cur, "monthly"))} if you pay monthly.` : "Paid monthly. Pay yearly and save 25%."}</p>
      <ul className="flex flex-col gap-2.5">
        {feats.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-[13px] font-medium"><Check size={15} strokeWidth={2.8} className="mt-px shrink-0 text-ok-ink" aria-hidden />{f}</li>
        ))}
      </ul>
      <button type="button" onClick={onChoose} className={cx("hit mt-auto inline-flex h-11 items-center justify-center rounded-[10px] text-sm font-semibold", hot ? "bg-accent text-white hover:brightness-95" : "border border-line hover:bg-app")}>{`Choose ${name}`}</button>
    </div>
  );
}

type Step = { t: "plans" } | { t: "pay"; plan: PaidPlan; period: Period };

const KEY = "rink:upgraded";
/** the page refreshes as soon as the payment goes through, so the "You are on …" window is shown by UpgradedWindow after it */
function rememberUpgrade(plan: PaidPlan) { try { sessionStorage.setItem(KEY, plan); } catch { /* private mode */ } window.dispatchEvent(new Event(KEY)); }

/** The last step (Figma U3): "You are on Starter", over the same screen. */
export function UpgradedWindow() {
  const path = usePathname();
  const [plan, setPlan] = useState<PaidPlan | null>(null);
  useEffect(() => {
    const read = () => { try { const v = sessionStorage.getItem(KEY); if (v === "starter" || v === "pro") setPlan(v); } catch { /* ignore */ } };
    read(); window.addEventListener(KEY, read); return () => window.removeEventListener(KEY, read);
  }, []);
  if (!plan) return null;
  const forms = path.startsWith("/dashboard/forms");
  const c = forms ? COPY.forms : COPY.invoices;
  const close = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setPlan(null); };
  return (
    <Dialog open onClose={close} width={480}>
      <span className="grid h-14 w-14 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={28} strokeWidth={3} aria-hidden /></span>
      <h2 className="-mt-1 text-xl font-semibold leading-tight">You are on {SHORT_NAME[plan]}</h2>
      <p className="-mt-2 text-sm leading-[21px] text-muted">Thank you. {plan === "pro" ? "Invoices and forms have no limit now." : "Invoices and forms are open now."} Your receipt is in Plan and billing and in your email.</p>
      <button type="button" onClick={close} className="hit inline-flex h-12 items-center justify-center rounded-[10px] bg-accent text-sm font-semibold text-white hover:brightness-95">{c.made}</button>
      <p className="text-center text-xs text-muted">{plan === "pro" ? "Pro: unlimited invoices and forms." : "Starter: up to 10 invoices a month and 4 forms."}</p>
    </Dialog>
  );
}

/**
 * The window a blocked button opens, and the whole way to paying, without leaving the screen (Figma I1 → U2 → U3).
 * Free: both plans, Yearly / Monthly, then pay, then "You are on …". Starter at the limit: Pro only.
 */
export function UpgradeDialog({ gate, open, onClose }: { gate: Gate; open: boolean; onClose: () => void }) {
  const [step, setStep] = useState<Step>({ t: "plans" });
  const [period, setPeriod] = useState<Period>("yearly");
  const c = COPY[gate.feature];
  const bill = gate.billing;
  const cur: "GHS" | "USD" = bill ? (billingCurrency(bill.country) as "GHS" | "USD") : "USD";
    const choose = (plan: PaidPlan) => setStep({ t: "pay", plan, period });

  if (step.t === "pay" && bill) {
    return <BillingScreen b={bill} inPlace={{ start: { plan: step.plan, period: step.period }, onBack: () => setStep({ t: "plans" }), onClose: () => { setStep({ t: "plans" }); onClose(); }, onPaid: () => { setStep({ t: "plans" }); onClose(); rememberUpgrade(step.plan); } }} />;
  }
  const seg = (
    <div role="group" aria-label="How you pay" className="inline-flex self-start rounded-[10px] bg-app p-1">
      {([["yearly", "Yearly"], ["monthly", "Monthly"]] as const).map(([v, l]) => (
        <button key={v} type="button" aria-pressed={period === v} onClick={() => setPeriod(v)} className={cx("hit inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-semibold", period === v ? "bg-ink text-white" : "text-muted hover:text-ink")}>
          {l}{v === "yearly" && <span className={cx("rounded-full px-1.5 py-0.5 text-[10px] font-bold", period === v ? "bg-white/20" : "bg-ok-soft text-ok-ink")}>Save 25%</span>}
        </button>
      ))}
    </div>
  );

  if (gate.locked) {
    return (
      <Dialog open={open} onClose={onClose} title={c.title} width={760}>
        <p className="-mt-2 text-sm leading-[21px] text-muted">{c.body}</p>
        {seg}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <PlanCard name="Starter" tag={`Unlocks ${c.noun}`} hot cur={cur} plan="starter" period={period} onChoose={() => choose("starter")}
            feats={["Up to 10 invoices a month", "Up to 4 forms, unlimited answers", "Remove “Made with Rink”"]} />
          <PlanCard name="Pro" tag="Most picked" cur={cur} plan="pro" period={period} onChoose={() => choose("pro")}
            feats={["Unlimited invoices and forms", "All-time page insights", "Smart page rules and data export"]} />
        </div>
        <p className="text-center text-xs leading-[18px] text-muted">
          {cur === "GHS" ? "In Ghana you pay in cedis (GH₵). " : ""}Cancel any time. Everything you make stays yours.
        </p>
      </Dialog>
    );
  }
  const title = gate.feature === "invoices" ? `You have used all ${gate.max} invoices this month` : `You have used all ${gate.max} forms on Starter`;
  const body = gate.feature === "invoices"
    ? `Starter includes ${gate.max} invoices a month. Everything you have made stays yours: open it, edit it, share it and download it any time. Your count starts again on ${gate.resets}.`
    : "Your forms keep collecting answers. Delete one you no longer need to make room, or upgrade to Pro for unlimited forms.";
  return (
    <Dialog open={open} onClose={onClose} title={title} width={520}>
      <p className="-mt-2 text-sm leading-[21px] text-muted">{body}</p>
      {seg}
      <div className="rounded-xl border border-line bg-app p-[18px]">
        <p className="text-sm font-semibold">Pro · {fmtMoney(cur, perMonth("pro", cur, period))} a month, paid {period}</p>
        <p className="mt-1.5 text-[13px] leading-[19px] text-muted">Unlimited invoices and forms, all-time page insights, data export. Upgrading takes effect straight away.</p>
      </div>
      <button type="button" onClick={() => choose("pro")} className="hit inline-flex h-12 items-center justify-center rounded-[10px] bg-accent text-sm font-semibold text-white hover:brightness-95">Upgrade to Pro</button>
      <button type="button" onClick={onClose} className="hit inline-flex h-12 items-center justify-center rounded-[10px] border border-line text-sm font-semibold hover:bg-app">
        {gate.feature === "invoices" ? `Wait until ${gate.resets}` : "Not now"}
      </button>
    </Dialog>
  );
}

/** A button that opens the upgrade window instead of doing the thing (the plan cannot, or the count is used up). */
export function GateButton({ gate, className, children, lockLabel }: { gate: Gate; className?: string; children: ReactNode; lockLabel?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cx(className, gate.locked && "gap-1.5")}>
        {gate.locked ? <><Lock size={15} strokeWidth={2.4} aria-hidden /> {lockLabel ?? children}</> : <>{children}{gate.full && <span className="ml-1 rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold leading-none text-white">Full</span>}</>}
      </button>
      <UpgradeDialog gate={gate} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
