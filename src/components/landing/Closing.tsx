"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus } from "lucide-react";
import { ClaimForm } from "@/components/landing/ClaimForm";
import { Reveal, Tween } from "@/components/landing/motion";
import { Eyebrow } from "@/components/landing/parts";
import { cx } from "@/lib/utils";

/** Pricing, Questions and the final call (Figma L1/L2). */

type Feat = [string, boolean?];
const PLANS: { name: string; yearly: number; monthly: number; lead?: string; hot?: boolean; features: Feat[]; cta: string }[] = [
  { name: "Free", yearly: 0, monthly: 0, cta: "Start free", features: [["Unlimited links and tiles"], ["List, Bento and Featured layouts"], ["Themes, fonts and card pictures"], ["YouTube and Spotify players"], ["Short links, 1,000 tracked clicks a month"], ["3 bio links, 1 Smart page rule"], ["7-day analytics, QR code"], ["Invoices"], ["“Made with Rink” footer"]] },
  { name: "Starter", yearly: 35, monthly: 45, lead: "Everything in Free, plus:", cta: "Coming soon", features: [["10,000 tracked clicks a month"], ["10 bio links, 3 Smart rules"], ["30-day analytics + CSV download"], ["Password and expiry on short links"], ["Schedule tiles", true]] },
  { name: "Pro", yearly: 70, monthly: 85, lead: "Everything in Starter, plus:", hot: true, cta: "Coming soon", features: [["Remove the footer", true], ["Your own domain", true], ["100,000 tracked clicks"], ["Unlimited bio links and Smart rules"], ["12-month analytics"], ["Email sign-up block", true]] },
  { name: "Studio", yearly: 175, monthly: 200, lead: "Everything in Pro, plus:", cta: "Coming soon", features: [["5 pages for clients", true], ["Team seats", true], ["Unlimited tracked clicks"], ["All-time analytics"], ["Priority support on WhatsApp"]] },
];
const cedi = (n: number) => `GH₵${Math.round(n).toLocaleString("en-US")}`;

export function Pricing() {
  const [yearly, setYearly] = useState(true);
  return (
    <section id="pricing" className="mx-auto flex w-full max-w-[1440px] flex-col items-center gap-[22px] px-6 py-14 lg:gap-10 lg:px-[120px] lg:py-28">
      <Reveal className="flex flex-col items-center gap-3 text-center lg:gap-3.5">
        <Eyebrow>Pricing</Eyebrow>
        <h2 className="font-display text-[32px] font-bold leading-[35px] tracking-[-0.02em] lg:text-[52px] lg:leading-[56px]">Start free.<br className="hidden lg:block" /> Upgrade when you need more.</h2>
        <p className="text-sm text-muted lg:text-base">Prices in cedis. Cancel any time.</p>
      </Reveal>
      <div role="group" aria-label="Billing" className="relative flex gap-1 rounded-[14px] border border-line bg-surface p-1">
        {([[true, "Yearly"], [false, "Monthly"]] as const).map(([v, l]) => (
          <button key={l} type="button" onClick={() => setYearly(v)} aria-pressed={yearly === v}
            className={cx("flex min-h-11 items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors duration-200 lg:min-h-0 lg:px-[18px] lg:py-2.5 lg:text-sm", yearly === v ? "bg-ink text-white" : "text-muted")}>
            {l}{v && <span className="rounded-full bg-accent px-2 py-[3px] text-[10px] font-semibold text-white lg:text-[11px]">Save up to 22%</span>}
          </button>
        ))}
      </div>
      <Reveal className="grid w-full gap-4 lg:grid-cols-4">
        {PLANS.map((p) => {
          const dk = !!p.hot;
          return (
            <div key={p.name} className={cx("rk-lift flex flex-col rounded-[22px] p-[22px] lg:rounded-3xl lg:p-[26px]", dk ? "bg-ink text-white shadow-[0_14px_36px_rgba(20,19,15,0.16)]" : "border border-line bg-surface")}>
              <div className="flex h-7 items-center"><p className="font-display text-xl font-bold tracking-[-0.01em]">{p.name}</p>{dk && <span className="ml-auto rounded-full bg-accent px-[9px] py-1 text-[11px] font-semibold text-white">Most popular</span>}</div>
              <div className="mt-2 flex items-end gap-2 lg:mt-4 lg:flex-col lg:items-start lg:gap-0">
                <p className="font-display text-[34px] font-bold tracking-[-0.015em] lg:text-[40px]"><Tween value={yearly ? p.yearly : p.monthly} format={cedi} /></p>
                <p className={cx("pb-1.5 text-xs lg:pb-0", dk ? "text-[#A4A7AE]" : "text-muted")}>{p.name === "Free" ? "forever" : yearly ? "/ month, billed yearly" : "/ month, billed monthly"}</p>
              </div>
              <p className={cx("min-h-[15px] text-[11px] font-semibold", dk ? "text-[#FFB4A3]" : "text-accent")}>
                {p.name === "Free" ? "" : yearly ? `${cedi(p.monthly)} billed monthly` : `Save ${Math.round((1 - p.yearly / p.monthly) * 100)}% billed yearly`}
              </p>
              <div className="mt-3 flex flex-1 flex-col gap-2 lg:mt-[18px] lg:gap-[9px]">
                {p.lead && <p className={cx("text-xs font-semibold", dk ? "text-[#A4A7AE]" : "text-muted")}>{p.lead}</p>}
                {p.features.map(([f, soon]) => (
                  <p key={f} className="flex items-start gap-2 text-[13px] leading-[18px]">
                    <Check size={13} strokeWidth={3} className={cx("mt-[3px] shrink-0", dk ? "text-accent" : "text-ok-ink")} />
                    <span className="flex-1">{f}</span>
                    {soon && <span className={cx("shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold", dk ? "bg-[#2E2D29] text-[#A4A7AE]" : "bg-subtle text-muted")}>Soon</span>}
                  </p>
                ))}
              </div>
              {p.name === "Free"
                ? <Link href="/signup" className="mt-[22px] flex min-h-12 items-center justify-center rounded-xl bg-ink text-center text-sm font-semibold text-white transition active:scale-[0.97]">Start free</Link>
                : <span aria-disabled className={cx("mt-[22px] rounded-xl py-[13px] text-center text-sm font-semibold", dk ? "bg-accent text-white opacity-85" : "border border-line text-muted")}>Coming soon</span>}
            </div>
          );
        })}
      </Reveal>
    </section>
  );
}

const QS: [string, string][] = [
  ["Is Rink just a link-in-bio tool?", "No. Your link-in-bio page and your invoices live in the same app, so everything you do is in one place."],
  ["Is it free to get started?", "Yes. Start free, no card needed. Paid plans are coming soon; until then, everything is free."],
  ["How do I share an invoice?", "Send the link or a PDF, by WhatsApp, email or wherever you already talk to your clients."],
  ["Can I see where each invoice stands?", "Yes. Each invoice shows when it was sent, when your client opened it, and when you marked it paid. Late ones are flagged, and your totals stay up to date."],
  ["Can I make it look like my brand?", "Yes. Pick a look for your page, then change colours, fonts and buttons. Invoices get your colour, logo and font too."],
];

export function Questions() {
  const [open, setOpen] = useState(0);
  return (
    <section id="questions" className="bg-app">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-6 py-14 lg:flex-row lg:items-start lg:gap-16 lg:px-[120px] lg:py-[104px]">
        <Reveal className="flex flex-col gap-3 lg:w-[420px] lg:shrink-0 lg:gap-4">
          <Eyebrow>Before you get started</Eyebrow>
          <h2 className="font-display text-[34px] font-bold leading-[37px] tracking-[-0.02em] lg:text-5xl lg:leading-[52px]">Good questions.<br className="hidden lg:block" /> Straight answers.</h2>
          <p className="hidden text-lg text-muted lg:block">The essentials, without the fine print.</p>
        </Reveal>
        <Reveal className="flex flex-1 flex-col">
          {QS.map(([q, a], i) => (
            <div key={q} className={cx("py-4 lg:py-[22px]", i > 0 && "border-t border-line")}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex min-h-11 w-full items-center gap-3 text-left">
                <span className="flex-1 text-[15px] font-semibold lg:text-[19px]">{q}</span>
                <span className={cx("grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full transition-colors", open === i ? "bg-ink text-white" : "bg-surface")}>{open === i ? <Minus size={14} /> : <Plus size={14} />}</span>
              </button>
              <div className="rk-acc" data-open={open === i}><div><p className="pt-2.5 text-sm leading-[21px] text-muted lg:max-w-[640px] lg:text-[15px] lg:leading-[23px]">{a}</p></div></div>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

export function FinalCall() {
  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-10 lg:px-[120px] lg:py-24">
      <Reveal className="flex flex-col items-center gap-4 rounded-[28px] bg-accent px-[22px] py-10 text-center lg:gap-[22px] lg:rounded-[36px] lg:px-16 lg:py-[72px]">
        <h2 className="font-display text-4xl font-bold leading-[38px] tracking-[-0.02em] text-white lg:text-[64px] lg:leading-[66px]">Make room for<br className="hidden lg:block" /> what’s next.</h2>
        <p className="text-[15px] leading-[22px] text-accent-soft lg:text-[19px]">Your next link. Your next client. Your next chapter.</p>
        <div className="w-full lg:w-[540px]"><ClaimForm dark /></div>
        <p className="text-xs font-medium text-accent-soft lg:text-[13px]">Free to start. No credit card needed.</p>
      </Reveal>
    </section>
  );
}

