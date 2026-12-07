"use client";

import { useState } from "react";
import Link from "next/link";
import { Chip } from "@/components/ui";
import { CURRENCIES, type Currency } from "@/lib/currency";
import { bestSavingFor, PLANS, priceLabel } from "@/lib/plans";
import { cx } from "@/lib/utils";

export function BillingPlans({ mode = "settings", currency = "GHS", narrow }: { mode?: "settings" | "public"; currency?: Currency; /** two across at most, for the 700px Settings column */ narrow?: boolean }) {
  const [yearly, setYearly] = useState(true);
  const pub = mode === "public";
  const best = bestSavingFor(currency);
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-center gap-3">
        {pub ? (
          <div className="inline-flex gap-1 rounded-[14px] border border-line bg-surface p-1" role="group" aria-label="Billing period">
            {([[true, "Yearly"], [false, "Monthly"]] as const).map(([v, n]) => (
              <button key={n} type="button" onClick={() => setYearly(v)}
                className={cx("flex items-center gap-2 rounded-[10px] px-[18px] py-2.5 text-sm font-semibold", yearly === v ? "bg-ink text-white" : "text-muted")}>
                {n}
                {v && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-white">Save up to {best}%</span>}
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="inline-flex rounded-xl bg-subtle p-1" role="group" aria-label="Billing period">
              {([[false, "Monthly"], [true, `Yearly · save up to ${best}%`]] as const).map(([v, n]) => (
                <button key={n} type="button" onClick={() => setYearly(v)}
                  className={cx("rounded-lg px-4 py-3 text-[13px]", yearly === v ? "bg-surface font-semibold" : "font-medium text-muted")}>{n}</button>
              ))}
            </div>
            <p className="text-xs text-muted">Prices in {CURRENCIES[currency].label} ({CURRENCIES[currency].symbol}). Cancel any time.</p>
          </>
        )}
      </div>

      <div className={cx("grid gap-4", narrow ? "sm:grid-cols-2" : "md:grid-cols-3 xl:items-stretch")}>
        {PLANS.map((p) => {
                    const dark = p.hot && !pub;
          return (
            <div key={p.key} className={cx("flex flex-col p-6", pub ? cx("rounded-3xl bg-surface", p.hot ? "p-[27px]" : "p-7") : "min-h-[440px] rounded-[22px]", dark ? "bg-ink text-white" : pub && p.hot ? "border-2 border-accent" : "border border-line bg-surface")}>
              <div className="flex h-8 items-center justify-between"><h3 className="font-display text-xl font-bold">{p.name}</h3>{p.hot && <Chip>Most popular</Chip>}</div>
              <p className={cx("font-display font-bold", pub ? "mt-3 text-[44px] leading-none" : "mt-4 text-4xl")}>{priceLabel(p, currency, yearly)}</p>
              <p className={cx("text-xs", dark ? "text-white/60" : "text-muted")}>{p.key === "free" ? "forever" : yearly ? "/ month, billed yearly" : "/ month, billed monthly"}</p>
              <p className={cx("mt-1 h-4 text-xs font-semibold", dark ? "text-[#FFB4A3]" : "text-accent")}>
                {p.key === "free" ? "" : yearly ? `${priceLabel(p, currency, false)} billed monthly` : `${priceLabel(p, currency, true)} / month if billed yearly`}
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-[13px]">
                {p.lead && <li className={cx("text-xs font-semibold", dark ? "text-white/60" : "text-muted")}>{p.lead}</li>}
                {p.features.map((f) => (
                  <li key={f.t} className="flex items-start gap-2">
                    <span className={cx("mt-px", dark ? "text-accent" : "text-ok-ink")}>✓</span>
                    <span className="flex-1">{f.t}</span>
                    {f.soon && <span className={cx("rounded-md px-1.5 py-0.5 text-xs font-semibold", dark ? "bg-white/15" : "bg-subtle text-muted")}>Soon</span>}
                  </li>
                ))}
              </ul>
              {mode === "public" && p.key === "free" ? (
                <Link href="/signup" className="mt-6 rounded-xl border border-transparent bg-ink py-3 text-center text-sm font-semibold text-white">Create your page, free</Link>
              ) : mode === "public" ? (
                <Link href={`/signup?plan=${p.key}&billing=monthly`} className={cx("mt-6 rounded-xl py-3 text-center text-sm font-semibold", p.hot ? "bg-accent text-white" : "border border-ink text-ink")}>Choose {p.name}</Link>
              ) : (
                <button disabled className={cx("mt-6 rounded-xl py-3 text-sm font-semibold", p.hot ? "border border-transparent bg-accent text-white opacity-75" : "border border-line opacity-75")}>
                  {p.key === "free" ? "Current plan" : "Coming soon"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
