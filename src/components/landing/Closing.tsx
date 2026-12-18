"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import { QS } from "@/components/landing/faq";
import { ClaimForm } from "@/components/landing/ClaimForm";
import { Reveal } from "@/components/landing/motion";
import { Eyebrow } from "@/components/landing/parts";
import { cx } from "@/lib/utils";
import { PlanFeatures, PlanHeading, PlanPrice, PeriodToggle } from "@/components/plan/PlanBits";
import { momoBoth, saveTag, type Period } from "@/lib/billing";
import { PLANS } from "@/lib/plans";

/** Pricing, Questions and the final call (Figma L1/L2). */

const CTA = { free: "Start free", starter: "Choose Starter", pro: "Choose Pro" } as const;

export function Pricing() {
  const [period, setPeriod] = useState<Period>("yearly");
  const yearly = period === "yearly";
  // prices are in US dollars everywhere; mobile money in Ghana is charged in cedis (shown under the plans)
  const cur = "USD" as const;
  return (
    <section id="pricing" className="mx-auto flex w-full max-w-[820px] xl:max-w-[1440px] flex-col items-center gap-[22px] px-6 py-14 xl:gap-10 xl:px-[120px] xl:py-28">
      <Reveal className="flex flex-col items-center gap-3 text-center xl:gap-3.5">
        <Eyebrow>Pricing</Eyebrow>
        <h2 className="font-display text-[32px] font-bold leading-[35px] tracking-[-0.02em] xl:text-[52px] xl:leading-[56px]">Start free.<br className="hidden xl:block" /> Upgrade when you need more.</h2>
        <p className="text-sm text-muted xl:text-base">It’s completely free to get started. Upgrade any time, and cancel any time.</p>
      </Reveal>
      <PeriodToggle period={period} setPeriod={setPeriod} tag={saveTag(["starter", "pro"], cur)} />
      <Reveal className="grid w-full gap-4 md:grid-cols-3">
        {PLANS.map((p) => {
          const dk = !!p.hot;
          return (
            <div key={p.key} className={cx("rk-lift flex flex-col gap-4 rounded-[22px] p-[22px] xl:rounded-3xl xl:p-[26px]", dk ? "bg-ink text-white shadow-[0_14px_36px_rgba(20,19,15,0.16)]" : "border border-line bg-surface")}>
              <PlanHeading plan={p.key} dark={dk} badge={dk ? <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-white">Most picked</span> : undefined} />
              <PlanPrice plan={p.key} period={period} cur={cur} dark={dk} />
              <div className="flex-1"><PlanFeatures plan={p.key} dark={dk} /></div>
              {p.key === "free"
                ? <Link href="/signup" className="flex min-h-12 items-center justify-center rounded-xl bg-ink text-center text-sm font-semibold text-white transition active:scale-[0.97]">{CTA.free}</Link>
                : <Link href={`/signup?plan=${p.key}&billing=${period}`} className={cx("flex min-h-12 items-center justify-center rounded-xl text-center text-sm font-semibold transition active:scale-[0.97]", dk ? "bg-accent text-white" : "border border-ink text-ink")}>{CTA[p.key]}</Link>}
            </div>
          );
        })}
      </Reveal>
      <p className="max-w-[560px] text-center text-xs text-muted">Prices and card payments are in US dollars. {momoBoth(period)}</p>
    </section>
  );
}


export function Questions() {
  const [open, setOpen] = useState(0);
  return (
    <section id="questions" className="bg-app">
      <div className="mx-auto flex w-full max-w-[820px] xl:max-w-[1440px] flex-col gap-5 px-6 py-14 xl:flex-row xl:items-start xl:gap-16 xl:px-[120px] xl:py-[104px]">
        <Reveal className="flex flex-col gap-3 xl:w-[420px] xl:shrink-0 xl:gap-4">
          <Eyebrow>Before you get started</Eyebrow>
          <h2 className="font-display text-[34px] font-bold leading-[37px] tracking-[-0.02em] xl:text-5xl xl:leading-[52px]">Good questions.<br className="hidden xl:block" /> Straight answers.</h2>
          <p className="hidden text-lg text-muted xl:block">The essentials, without the fine print.</p>
        </Reveal>
        <Reveal className="flex flex-1 flex-col">
          {QS.map(([q, a], i) => (
            <div key={q} className={cx("py-4 xl:py-[22px]", i > 0 && "border-t border-line")}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} aria-controls={`faq-${i}`} id={`faq-btn-${i}`} className="flex min-h-11 w-full items-center gap-3 text-left">
                <span className="flex-1 text-[15px] font-semibold xl:text-[19px]">{q}</span>
                <span className={cx("grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full transition-colors", open === i ? "bg-ink text-white" : "bg-surface")}>{open === i ? <Minus size={14} /> : <Plus size={14} />}</span>
              </button>
              <div id={`faq-${i}`} role="region" aria-labelledby={`faq-btn-${i}`} className="rk-acc" data-open={open === i}><div><p className="pt-2.5 text-sm leading-[21px] text-muted xl:max-w-[640px] xl:text-[15px] xl:leading-[23px]">{a}</p></div></div>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

export function FinalCall() {
  return (
    <section className="mx-auto w-full max-w-[820px] xl:max-w-[1440px] px-4 py-10 xl:px-[120px] xl:py-24">
      <Reveal className="flex flex-col items-center gap-4 rounded-[28px] bg-accent px-[22px] py-10 text-center xl:gap-[22px] xl:rounded-[36px] xl:px-16 xl:py-[72px]">
        <h2 className="font-display text-4xl font-bold leading-[38px] tracking-[-0.02em] text-white xl:text-[64px] xl:leading-[66px]">Make room for<br className="hidden xl:block" /> what’s next.</h2>
        <p className="text-[15px] leading-[22px] text-accent-soft xl:text-[19px]">Your next link. Your next client. Your next chapter.</p>
        <div className="w-full xl:w-[540px]"><ClaimForm dark /></div>
        <p className="text-xs font-medium text-accent-soft xl:text-[13px]">Free to start. No credit card needed.</p>
      </Reveal>
    </section>
  );
}

