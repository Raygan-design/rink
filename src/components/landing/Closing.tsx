"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import { QS } from "@/components/landing/faq";
import { ClaimForm } from "@/components/landing/ClaimForm";
import { Reveal, Tween } from "@/components/landing/motion";
import { Eyebrow } from "@/components/landing/parts";
import { cx } from "@/lib/utils";
import { CURRENCIES, currencyForCountry, money, PRICE_CURRENCIES, PRICES } from "@/lib/currency";

/** Pricing, Questions and the final call (Figma L1/L2). */

type Feat = [string, boolean?];
const PLANS: { name: string; key: "free" | "starter" | "pro"; lead?: string; hot?: boolean; features: Feat[]; cta: string }[] = [
  { name: "Free", key: "free", cta: "Start free", features: [["Unlimited links and tiles"], ["Ready-made looks and 1 font"], ["YouTube and Spotify players"], ["Short links and QR codes"], ["7 days of page insights"], ["Two-step sign-in"], ["See examples of invoices and forms"], ["“Made with Rink” footer"]] },
  { name: "Starter", key: "starter", lead: "Everything in Free, plus:", cta: "Choose Starter", features: [["Up to 10 invoices a month"], ["Up to 4 forms, 500 answers a month"], ["90 days of page insights, 3 fonts"], ["Remove “Made with Rink”", true], ["Passwords and expiry on links"], ["Countdown and WhatsApp cards"]] },
  { name: "Pro", key: "pro", lead: "Everything in Starter, plus:", hot: true, cta: "Choose Pro", features: [["Unlimited invoices and forms"], ["All-time page insights"], ["Smart page rules"], ["Data export (CSV) for insights, forms and invoices"], ["Tip jar and form cards"]] },
];
/** the currency a visitor last picked here, so it stays picked */
const KEY = "rk-price-currency";

export function Pricing() {
  const [yearly, setYearly] = useState(false);
  // US dollars until we know better: the country the visitor is in decides, and they can switch
  const [cur, setCur] = useState("USD");
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* private mode */ }
    if (saved && PRICES[saved]) { setCur(saved); return; }
    let live = true;
    fetch("/api/geo").then((r) => r.json()).then((d: { country?: string }) => {
      const c = currencyForCountry(d.country);
      if (live && PRICES[c]) setCur(c);
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  const pick = (c: string) => { setCur(c); try { localStorage.setItem(KEY, c); } catch { /* private mode */ } };
  const price = (key: "free" | "starter" | "pro", y: boolean) => (key === "free" ? 0 : PRICES[cur][key][y ? 0 : 1]);
  const fmt = (n: number) => money(cur, n);
  return (
    <section id="pricing" className="mx-auto flex w-full max-w-[820px] xl:max-w-[1440px] flex-col items-center gap-[22px] px-6 py-14 xl:gap-10 xl:px-[120px] xl:py-28">
      <Reveal className="flex flex-col items-center gap-3 text-center xl:gap-3.5">
        <Eyebrow>Pricing</Eyebrow>
        <h2 className="font-display text-[32px] font-bold leading-[35px] tracking-[-0.02em] xl:text-[52px] xl:leading-[56px]">Start free.<br className="hidden xl:block" /> Upgrade when you need more.</h2>
        <p className="text-sm text-muted xl:text-base">It’s completely free to get started. Paid plans open soon: pick one now and we save it. Cancel any time.</p>
      </Reveal>
      <div className="flex flex-wrap items-center justify-center gap-3">
      <div role="group" aria-label="Billing" className="relative flex gap-1 rounded-[14px] border border-line bg-surface p-1">
        {([[false, "Monthly"], [true, "Yearly"]] as const).map(([v, l]) => (
          <button key={l} type="button" onClick={() => setYearly(v)} aria-pressed={yearly === v}
            className={cx("flex min-h-11 items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors duration-200 xl:min-h-0 xl:px-[18px] xl:py-2.5 xl:text-sm", yearly === v ? "bg-ink text-white" : "text-muted")}>
            {l}{v && <span className={cx("rounded-full px-2.5 py-1 text-[10px] font-semibold text-white xl:text-[11px]", yearly ? "bg-white/20" : "bg-ink")}>Save {Math.max(...((["starter", "pro"] as const).map((k) => Math.round((1 - PRICES[cur][k][0] / PRICES[cur][k][1]) * 100))))}%</span>}
          </button>
        ))}
      </div>
      <label className="relative flex min-h-[52px] items-center rounded-[14px] border border-line bg-surface">
        <span className="sr-only">Show prices in</span>
        <select value={cur} onChange={(e) => pick(e.target.value)} className="h-full min-h-[50px] cursor-pointer appearance-none rounded-[14px] bg-transparent py-2 pl-4 pr-10 text-[13px] font-semibold xl:text-sm">
          {PRICE_CURRENCIES.map((c) => <option key={c} value={c}>{c} · {CURRENCIES[c].label}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-3.5 text-muted" />
      </label>
      </div>
      <Reveal className="grid w-full gap-4 md:grid-cols-3">
        {PLANS.map((p) => {
          const dk = !!p.hot;
          return (
            <div key={p.name} className={cx("rk-lift flex flex-col rounded-[22px] p-[22px] xl:rounded-3xl xl:p-[26px]", dk ? "bg-ink text-white shadow-[0_14px_36px_rgba(20,19,15,0.16)]" : "border border-line bg-surface")}>
              <div className="flex h-7 items-center"><p className="font-display text-xl font-bold tracking-[-0.01em]">{p.name}</p>{dk && <span className="ml-auto rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-white">Most picked</span>}</div>
              <div className="mt-2 flex items-end gap-2 xl:mt-4 xl:flex-col xl:items-start xl:gap-0">
                <p className="font-display text-[34px] font-bold tracking-[-0.015em] xl:text-[40px]"><Tween value={price(p.key, yearly)} format={fmt} /></p>
                <p className={cx("pb-1.5 text-xs xl:pb-0", dk ? "text-[#A4A7AE]" : "text-muted")}>{p.name === "Free" ? "forever" : yearly ? "/ month, billed yearly" : "/ month, billed monthly"}</p>
              </div>
              <p className={cx("min-h-[15px] text-[11px] font-semibold", dk ? "text-[#FFB4A3]" : "text-accent")}>
                {p.key === "free" ? "" : yearly ? `${fmt(price(p.key, false))} billed monthly` : `Save ${Math.round((1 - price(p.key, true) / price(p.key, false)) * 100)}% billed yearly`}
              </p>
              <div className="mt-3 flex flex-1 flex-col gap-2 xl:mt-[18px] xl:gap-[9px]">
                {p.lead && <p className={cx("text-xs font-semibold", dk ? "text-[#A4A7AE]" : "text-muted")}>{p.lead}</p>}
                {p.features.map(([f, soon]) => (
                  <p key={f} className="flex items-start gap-2 text-[13px] leading-[18px]">
                    <Check size={13} strokeWidth={3} className={cx("mt-[3px] shrink-0", dk ? "text-accent" : "text-ok-ink")} />
                    <span className="flex-1">{f}</span>
                    {soon && <span className={cx("shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold", dk ? "bg-[#2E2D29] text-[#A4A7AE]" : "bg-subtle text-muted")}>Soon</span>}
                  </p>
                ))}
              </div>
              {p.name === "Free"
                ? <Link href="/signup" className="mt-[22px] flex min-h-12 items-center justify-center rounded-xl bg-ink text-center text-sm font-semibold text-white transition active:scale-[0.97]">Start free</Link>
                : <Link href={`/signup?plan=${p.name.toLowerCase()}&billing=${yearly ? "yearly" : "monthly"}`} className={cx("mt-[22px] flex min-h-12 items-center justify-center rounded-xl text-center text-sm font-semibold transition active:scale-[0.97]", dk ? "bg-accent text-white" : "border border-ink text-ink")}>{p.cta}</Link>}
            </div>
          );
        })}
      </Reveal>
      <p className="max-w-[560px] text-center text-xs text-muted">The price is the same everywhere, shown in your currency. When you pay, you are charged in cedis in Ghana and in US dollars everywhere else.</p>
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

