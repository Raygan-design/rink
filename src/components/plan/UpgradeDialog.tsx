"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Check, CreditCard, Crown, Lock, Receipt, X } from "lucide-react";
import { Dialog } from "@/components/Dialog";
import { FootNote, PeriodToggle, PlanBreakdown, PlanFeatures, PlanHeading, PlanPill, PlanPrice } from "@/components/plan/PlanBits";
import { BillingScreen, type BillingProps } from "@/components/settings/BillingScreen";
import type { PaidPlan } from "@/lib/currency";
import { saveTag, type Period } from "@/lib/billing";
import { cx } from "@/lib/utils";
import type { Gate } from "@/lib/plan-gate";

const COPY = {
  invoices: { title: "Unlock invoices", body: "Make an invoice in a minute, send the link on WhatsApp, and tick it off when the money lands.", noun: "invoices", made: "Make your first invoice" },
  forms: { title: "Unlock forms", body: "Collect answers, bookings and orders from one link, and read every answer in one place.", noun: "forms", made: "Make your first form" },
} as const;

const NAME: Record<PaidPlan, string> = { starter: "Starter", pro: "Pro" };
const TAG = saveTag(["starter", "pro"], "USD");

/**
 * A plan card. Starter and Pro look the same on purpose: the person picks. On hover the card gets the orange border
 * and its button turns orange (Figma "hovering a plan"). Name, price, features: all from src/lib/plans.ts.
 */
function PlanCard({ plan, period, cta, onChoose, lead, ghana, more }: { plan: PaidPlan; ghana?: boolean; /** show "See full breakdown" (the locked-feature window) */ more?: boolean; period: Period; cta: string; onChoose: () => void; /** the thing the person tried to use: ticked if this plan has it, crossed if not */ lead?: { label: string; ok: boolean } }) {
  return (
    <div className="group flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 transition hover:border-accent focus-within:border-accent">
      <PlanHeading plan={plan} />
      <PlanPrice plan={plan} period={period} />
      <PlanFeatures plan={plan} lead={lead && (lead.ok
        ? <li className="flex items-start gap-2.5 rounded-lg bg-ok-soft px-2.5 py-2 text-[13px] font-semibold text-ok-ink"><Check size={15} strokeWidth={2.8} className="mt-px shrink-0" aria-hidden />{lead.label}</li>
        : <li className="flex items-start gap-2.5 rounded-lg bg-app px-2.5 py-2 text-[13px] font-medium text-muted"><X size={15} strokeWidth={2.4} className="mt-px shrink-0" aria-hidden /><span>{lead.label} <span className="sr-only">not included</span></span></li>)} />
      {more && <PlanBreakdown plan={plan} />}
      <button type="button" onClick={onChoose} className="hit mt-auto inline-flex h-11 items-center justify-center rounded-[10px] border border-line text-sm font-semibold transition group-hover:border-accent group-hover:bg-accent group-hover:text-white group-focus-within:border-accent group-focus-within:bg-accent group-focus-within:text-white">{cta}</button>
    </div>
  );
}

type Step = { t: "plans" } | { t: "pay"; plan: PaidPlan; period: Period };

const KEY = "rink:upgraded";
/** the page refreshes as soon as the payment goes through, so the "You are on …" window is shown by UpgradedWindow after it */
function rememberUpgrade(plan: PaidPlan) { try { sessionStorage.setItem(KEY, plan); } catch { /* private mode */ } window.dispatchEvent(new Event(KEY)); }

/** The last step (Figma U3): "You are on Starter", over the same screen. Mounted once in the dashboard layout. */
export function UpgradedWindow() {
  const path = usePathname();
  const [plan, setPlan] = useState<PaidPlan | null>(null);
  useEffect(() => {
    const read = () => { try { const v = sessionStorage.getItem(KEY); if (v === "starter" || v === "pro") setPlan(v); } catch { /* ignore */ } };
    read(); window.addEventListener(KEY, read); return () => window.removeEventListener(KEY, read);
  }, []);
  if (!plan) return null;
  const made = path.startsWith("/dashboard/forms") ? COPY.forms.made : path.startsWith("/dashboard/invoices") ? COPY.invoices.made : "Done";
  const close = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setPlan(null); };
  return (
    <Dialog open onClose={close} width={480}>
      <span className="grid h-14 w-14 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={28} strokeWidth={3} aria-hidden /></span>
      <h2 className="-mt-1 text-xl font-semibold leading-tight">You are on {NAME[plan]}</h2>
      <p className="-mt-2 text-sm leading-[21px] text-muted">Thank you. Everything in {NAME[plan]} is open now.</p>
      <p className="flex items-center gap-2 rounded-xl bg-app px-3.5 py-3 text-[13px] leading-[18px] text-muted"><Receipt size={16} aria-hidden className="shrink-0 text-ink" />Your receipt is in Plan and billing, and in your email.</p>
      <button type="button" onClick={close} className="hit inline-flex h-12 items-center justify-center rounded-[10px] bg-accent text-sm font-semibold text-white hover:brightness-95">{made}</button>
      <p className="text-center text-xs text-muted">{plan === "pro" ? "Pro: unlimited invoices and forms." : "Starter: up to 10 invoices a month and 4 forms."}</p>
    </Dialog>
  );
}

/** The pay windows (add a way to pay, then pay) over whatever screen the person is on. */
function PayInPlace({ bill, step, setStep, onClose }: { bill: BillingProps; step: { plan: PaidPlan; period: Period }; setStep: (s: Step) => void; onClose: () => void }) {
  return <BillingScreen b={bill} inPlace={{ start: step, onBack: () => setStep({ t: "plans" }), onClose: () => { setStep({ t: "plans" }); onClose(); }, onPaid: () => { setStep({ t: "plans" }); onClose(); rememberUpgrade(step.plan); } }} />;
}

/** prices are always shown in US$; Ghana mobile money is charged in cedis (a line under the price) */
const isGh = (bill?: BillingProps) => (bill?.country ?? "").toUpperCase() === "GH";

/**
 * The window a blocked button opens, and the whole way to paying, without leaving the screen (Figma I1 → U2 → U3).
 * Free: both plans with the same look, Yearly / Monthly, then pay, then "You are on …".
 * Was paid before: the same window, saying the plan ended and that the old work is still here (Figma Q3, Q5).
 * Starter at the limit: Pro only.
 */
export function UpgradeDialog({ gate, open, onClose }: { gate: Gate; open: boolean; onClose: () => void }) {
  const [step, setStep] = useState<Step>({ t: "plans" });
  const [period, setPeriod] = useState<Period>("yearly");
  const c = COPY[gate.feature];
  const bill = gate.billing;
  const ghana = isGh(bill);
  const choose = (plan: PaidPlan) => setStep({ t: "pay", plan, period });

  if (step.t === "pay" && bill) return <PayInPlace bill={bill} step={step} setStep={setStep} onClose={onClose} />;

  if (gate.locked) {
    const f = gate.former;
    const title = f ? `Renew to make new ${c.noun}` : c.title;
    const body = f
      ? `${f.ranOut ? `We could not take your last payment, so your ${NAME[f.plan]} plan ended on ${f.endedOn}.` : `Your ${NAME[f.plan]} plan ended on ${f.endedOn}.`} Everything you made is still here. Pick a plan to make new ${c.noun}.`
      : c.body;
    return (
      <Dialog open={open} onClose={onClose} title={title} width={760}>
        <PlanPill>{f ? `${NAME[f.plan]} ended` : "Included in Starter and Pro"}</PlanPill>
        <p className="-mt-1 text-sm leading-[21px] text-muted">{body}</p>
        <PeriodToggle period={period} setPeriod={setPeriod} tag={TAG} />
        <div className="grid gap-3.5 sm:grid-cols-2">
          {(["starter", "pro"] as const).map((p) => (
            <PlanCard key={p} more plan={p} ghana={ghana} period={period} onChoose={() => choose(p)} cta={f?.plan === p ? (f.ranOut ? "Pay again" : `Renew ${NAME[p]}`) : `Choose ${NAME[p]}`} />
          ))}
        </div>
        <FootNote icon={CreditCard}>Prices are in US dollars. Cancel any time.</FootNote>
      </Dialog>
    );
  }
  const title = gate.feature === "invoices" ? (gate.full ? `You have used all ${gate.max} invoices this month` : `You have used ${gate.used} of ${gate.max} invoices this month`) : `You have used all ${gate.max} forms on Starter`;
  const body = gate.feature === "invoices"
    ? `Starter includes ${gate.max} invoices a month. Everything you have made stays yours: open it, edit it, share it and download it any time. Your count starts again on ${gate.resets}.`
    : "Your forms keep collecting answers. Delete one you no longer need to make room, or upgrade to Pro for unlimited forms.";
  return (
    <Dialog open={open} onClose={onClose} title={title} width={520}>
      <PlanPill icon={Crown}>Pro has no limits</PlanPill>
      <p className="-mt-1 text-sm leading-[21px] text-muted">{body}</p>
      <PeriodToggle period={period} setPeriod={setPeriod} tag={saveTag(["pro"], "USD")} />
      <PlanCard plan="pro" ghana={ghana} period={period} cta="Upgrade to Pro" onChoose={() => choose("pro")} />
      <button type="button" onClick={onClose} className="hit inline-flex h-12 items-center justify-center rounded-[10px] border border-line text-sm font-semibold hover:bg-app">
        {gate.feature === "invoices" ? `Wait until ${gate.resets}` : "Not now"}
      </button>
      <FootNote icon={CreditCard}>Upgrading takes effect straight away. Cancel any time.</FootNote>
    </Dialog>
  );
}

/**
 * A button that opens the upgrade window instead of doing the thing (the plan cannot, or the count is used up).
 * `variant="header"` is the dark pill in the top bar (Figma I1): it stands apart from the orange buttons.
 */
export function GateButton({ gate, className, children, lockLabel, variant, plain }: { gate: Gate; className?: string; children: ReactNode; lockLabel?: string; variant?: "header"; plain?: boolean }) {
  const [open, setOpen] = useState(false);
  const header = variant === "header";
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cx(className, gate.locked && "gap-1.5", header && "!rounded-full !bg-ink !px-4 text-white hover:!bg-ink/90")}>
        {gate.locked ? <>{!plain && <Lock size={15} strokeWidth={2.4} aria-hidden className={header ? "text-accent" : undefined} />} {lockLabel ?? children}</> : <>{children}{gate.full && !plain && <span className="ml-1 rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-bold leading-none text-white">Full</span>}</>}
      </button>
      <UpgradeDialog gate={gate} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/**
 * The window for a locked card (Figma H3, H3b): says what the card needs, then shows both plans side by side so the
 * person can compare and pick. The card they tried is ticked on the plan that has it and crossed on the one that doesn't.
 */
export function FeatureUpgradeDialog({ open, onClose, title, body, need, feature, billing, current }: {
  /** the plan the person is on now: a Starter person is only offered Pro */ current?: "free" | "starter" | "pro";
  open: boolean; onClose: () => void; title: string; body: string; need: PaidPlan; /** "Tip jar card" */ feature: string; billing?: BillingProps;
}) {
  const [step, setStep] = useState<Step>({ t: "plans" });
  const [period, setPeriod] = useState<Period>("yearly");
  const ghana = isGh(billing);
  if (step.t === "pay" && billing) return <PayInPlace bill={billing} step={step} setStep={setStep} onClose={onClose} />;
  return (
    <Dialog open={open} onClose={onClose} title={title} width={760}>
      <PlanPill>{need === "pro" ? "Included in Pro" : "Included in Starter and Pro"}</PlanPill>
      <p className="-mt-1 text-sm leading-[21px] text-muted">{body}{current === "starter" ? "" : " Compare the plans and pick the one you want."}</p>
      <PeriodToggle period={period} setPeriod={setPeriod} tag={TAG} />
      <div className={current === "starter" ? "mx-auto grid w-full max-w-[360px] gap-3.5" : "grid gap-3.5 sm:grid-cols-2"}>
        {(current === "starter" ? ["pro"] as const : ["starter", "pro"] as const).map((p) => (
          <PlanCard key={p} more plan={p} ghana={ghana} period={period} lead={{ label: feature, ok: p === "pro" || need === "starter" }} cta={current === "starter" ? "Upgrade to Pro" : `Choose ${NAME[p]}`} onChoose={() => setStep({ t: "pay", plan: p, period })} />
        ))}
      </div>
      <FootNote icon={CreditCard}>You pay in this window. Cancel any time. Your page and data stay as they are.</FootNote>
    </Dialog>
  );
}
