"use client";

import type { ComponentType, ReactNode } from "react";
import {
  Check, ChevronDown, Crown, Leaf, ShieldCheck, Zap, CircleAlert, CircleCheck, Info, Lock, TriangleAlert, type LucideProps,
} from "lucide-react";
import { billedFor, billedLine, fmtMoney, perMonth, type Period } from "@/lib/billing";
import type { BillingCurrency, PaidPlan } from "@/lib/currency";
import { PLANS, type Plan } from "@/lib/plans";
import { cx } from "@/lib/utils";

/**
 * The pieces every plan card is made of, so the landing page, the plan window in Settings, the upgrade windows and the
 * locked-card window all look and read the same: icon + name, a big price with "a month" beside it, ONE quiet line
 * ("Billed US$36 once a year" / "Billed monthly"), the yearly saving once, then the feature list.
 * Plan copy comes from src/lib/plans.ts; amounts from PRICES (through src/lib/billing.ts).
 */

type Icon = ComponentType<LucideProps>;
export const PLAN_ICON: Record<Plan["key"], Icon> = { free: Leaf, starter: Zap, pro: Crown };
export const planByKey = (k: Plan["key"]) => PLANS.find((p) => p.key === k)!;

/** Icon and plan name: the same header on every card. */
export function PlanHeading({ plan, dark, badge }: { plan: Plan["key"]; dark?: boolean; badge?: ReactNode }) {
  const I = PLAN_ICON[plan];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex h-7 items-center gap-2">
        <span className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-lg", dark ? "bg-white/10 text-accent" : "bg-app text-ink")}><I size={16} strokeWidth={2.2} aria-hidden /></span>
        <p className="font-display text-xl font-bold tracking-[-0.01em]">{planByKey(plan).name}</p>
        {badge && <span className="ml-auto">{badge}</span>}
      </div>
    </div>
  );
}

/**
 * The price block. Same sizes and same order everywhere:
 *   US$3  a month          (34px, "a month" beside it; "forever" for Free)
 *   Billed US$36 once a year   /   Billed monthly     (one quiet line)
 *   Save US$12 a year      (only while Yearly is picked; the space is kept so cards do not jump)
 * `amount` lets Settings show what someone really pays (their own price) instead of the price table.
 */
export function PlanPrice({ plan, period, cur = "USD", dark }: { plan: Plan["key"]; period: Period; cur?: BillingCurrency; dark?: boolean }) {
  const quiet = dark ? "text-[#A4A7AE]" : "text-muted";
  if (plan === "free") {
    return (
      <div className="flex flex-col gap-0.5">
        <p className="leading-[40px]"><span className="font-display align-baseline text-[34px] font-bold tracking-[-0.015em]">{fmtMoney(cur, 0)}</span><span className={cx("ml-1.5 align-baseline text-sm font-normal", quiet)}>forever</span></p>
        <p className={cx("text-[13px] leading-[18px]", quiet)}>No card needed</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-0.5">
      <p className="leading-[40px]"><span className="font-display align-baseline text-[34px] font-bold tracking-[-0.015em]">{fmtMoney(cur, perMonth(plan, cur, period))}</span><span className={cx("ml-1.5 align-baseline text-sm font-normal", quiet)}>a month</span></p>
      <p className={cx("text-[13px] leading-[18px]", quiet)}>{billedFor(plan, cur, period)}</p>
    </div>
  );
}

/** The quiet line for a price someone already pays (Settings summary): uses their own amount. */
export const paidLine = billedLine;

/** The feature list: "Everything in Free, plus", then one line per feature with its small icon (15px). */
export function PlanFeatures({ plan, dark, lead }: { plan: Plan["key"]; dark?: boolean; /** the card the person tried to use: ticked if this plan has it, crossed if not */ lead?: ReactNode }) {
  const p = planByKey(plan);
  return (
    <ul className="flex flex-col gap-2.5">
      {p.lead && <li className={cx("text-xs font-semibold", dark ? "text-[#A4A7AE]" : "text-muted")}>{p.lead}:</li>}
      {lead}
      {p.features.map((f) => {
        return (
          <li key={f.t} className="flex items-start gap-2.5 text-[13px] leading-[18px]">
            <span aria-hidden className={cx("grid size-[18px] shrink-0 place-items-center rounded-full", dark ? "bg-accent/15 text-accent" : "bg-ok-soft text-ok-ink")}><Check size={11} strokeWidth={3} /></span>
            <span className="flex-1">{f.t}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** "See full breakdown": every line of what the plan includes, folded away until tapped. Used in the locked-feature window. */
export function PlanBreakdown({ plan }: { plan: Plan["key"] }) {
  const p = planByKey(plan);
  if (!p.details?.length) return null;
  return (
    <details className="group rounded-xl bg-app px-3.5 py-2.5 text-[13px] leading-[18px]">
      <summary className="hit flex cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
        See full breakdown <ChevronDown size={16} aria-hidden className="transition group-open:rotate-180" />
      </summary>
      <p className="mb-1.5 mt-2.5 text-xs font-semibold text-muted">{p.name} includes{p.lead ? ` everything in ${p.lead.replace("Everything in ", "").replace(", plus", "")}, and` : ""}:</p>
      <ul className="flex flex-col gap-1.5">
        {p.details.map((d) => <li key={d} className="flex items-start gap-2"><Check size={14} strokeWidth={2.8} aria-hidden className="mt-0.5 shrink-0 text-ok-ink" /><span>{d}</span></li>)}
      </ul>
    </details>
  );
}

/**
 * Monthly / Yearly switch. One look everywhere (landing page, app, windows): rounded-[14px] border, p-1, 44px tabs, ink when picked.
 * The pill sits on the Yearly side; it stays readable when that side is picked.
 */
export function Segmented({ value, onChange, options, label = "Billing" }: { value: string; onChange: (v: string) => void; options: { v: string; label: string; tag?: string }[]; label?: string }) {
  return (
    <div className="relative inline-flex w-fit gap-1 rounded-[14px] border border-line bg-surface p-1" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)} aria-pressed={value === o.v}
          className={cx("flex min-h-11 items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors duration-200", value === o.v ? "bg-ink text-white" : "text-muted hover:text-ink")}>
          {o.label}{o.tag && <span className={cx("rounded-full px-2 py-[3px] text-[10px] font-semibold text-white", value === o.v ? "bg-white/20" : "bg-ink")}>{o.tag}</span>}
        </button>
      ))}
    </div>
  );
}

/** Monthly | Yearly with the saving pill. `tag` comes from saveTag() in billing.ts, never typed by hand. */
export function PeriodToggle({ period, setPeriod, tag }: { period: Period; setPeriod: (p: Period) => void; tag?: string }) {
  return <Segmented value={period} onChange={(v) => setPeriod(v as Period)} label="How you pay" options={[{ v: "monthly", label: "Monthly" }, { v: "yearly", label: "Yearly", tag }]} />;
}

/**
 * ONE look for every notice, banner and warning on a plan screen (usage banner, "plan ended", Clients full, Plan and billing).
 * info = quiet grey, warn = the one amber (limit reached, plan ending), bad = the one red (payment failed), ok = green.
 * Always: rounded-xl, 1px border, px-4 py-3.5, a 20px icon on the left, title 14px semibold, one line of body 13px muted,
 * the button on the right (ink fill, `noticeBtn`). Never an orange border or orange fill for a notice.
 */
export type NoticeTone = "info" | "warn" | "bad" | "ok";
const TONE: Record<NoticeTone, { box: string; ico: string; Def: Icon }> = {
  info: { box: "border-line bg-app", ico: "text-muted", Def: Info },
  warn: { box: "border-[#FEDF89] bg-[#FFFAEB]", ico: "text-[#B54708]", Def: TriangleAlert },
  bad: { box: "border-[#FDA29B] bg-[#FEF3F2]", ico: "text-danger", Def: CircleAlert },
  ok: { box: "border-[#ABEFC6] bg-ok-soft", ico: "text-ok-ink", Def: CircleCheck },
};
/** the button inside a notice: ink fill, white text, 40px tall */
export const noticeBtn = "hit inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[10px] bg-ink px-4 text-[13px] font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
export function PlanNotice({ tone, title, children, action, icon, aside, className }: { tone: NoticeTone; title: ReactNode; children?: ReactNode; action?: ReactNode; /** replaces the tone's default icon (a feature icon) */ icon?: ReactNode; /** extra block between the words and the button (the "3 of 10 used" bar) */ aside?: ReactNode; className?: string }) {
  const t = TONE[tone];
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cx("flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border px-4 py-3.5", t.box, className)}>
      <span className={cx("shrink-0", t.ico)} aria-hidden>{icon ?? <t.Def size={20} strokeWidth={1.9} />}</span>
      <div className="min-w-[200px] flex-1">
        <p className="text-sm font-semibold leading-5">{title}</p>
        {children && <p className="mt-0.5 text-[13px] leading-[19px] text-muted">{children}</p>}
      </div>
      {aside}
      {action}
    </div>
  );
}

/** The small grey pill that says a thing needs a plan ("Starter", "Pro"). Same colours as LockTag; the window version is a size up. */
export function PlanPill({ children, icon: I = Lock, className }: { children: ReactNode; icon?: Icon; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1.5 self-start rounded-full bg-subtle px-3 py-1.5 text-xs font-semibold leading-[14px] text-muted", className)}><I size={13} strokeWidth={2.2} aria-hidden />{children}</span>;
}

/** The last line of every plan window: a small icon and one short sentence, centred, 12px muted. */
export function FootNote({ icon: I = ShieldCheck, children }: { icon?: Icon; children: ReactNode }) {
  return <p className="flex items-start justify-center gap-1.5 text-center text-xs leading-[18px] text-muted"><I size={13} aria-hidden className="mt-[3px] shrink-0" /><span>{children}</span></p>;
}

export type { PaidPlan };
