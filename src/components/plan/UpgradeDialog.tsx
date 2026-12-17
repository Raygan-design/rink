"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { Dialog } from "@/components/Dialog";
import { PRICES } from "@/lib/currency";
import { cx } from "@/lib/utils";
import type { Gate } from "@/lib/plan-gate";

/** The small "Starter plan" lock that sits on a button a Free person cannot use yet (Figma I1). */
export function StarterTag({ className }: { className?: string }) {
  return (
    <span className={cx("ml-1 inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold leading-none text-white", className)}>
      <Lock size={10} strokeWidth={2.6} aria-hidden /> Starter plan
    </span>
  );
}

const PLANS_HREF = "/dashboard/settings?plans=1";
const usd = (k: "starter" | "pro", i: 0 | 1) => PRICES.USD[k][i];
const ghs = (k: "starter" | "pro", i: 0 | 1) => PRICES.GHS[k][i];

const COPY = {
  invoices: { title: "Unlock invoices with Starter", body: "Make an invoice in a minute, send the link on WhatsApp, and tick it off when the money lands.", noun: "invoices" },
  forms: { title: "Unlock forms with Starter", body: "Collect answers, bookings and orders from one link, and read every answer in one place.", noun: "forms" },
} as const;

function PlanCard({ name, tag, hot, price, monthly, feats, cta }: { name: string; tag?: string; hot?: boolean; price: number; monthly: number; feats: string[]; cta: string }) {
  return (
    <div className={cx("flex flex-col gap-3.5 rounded-2xl border bg-surface p-5", hot ? "border-2 border-accent" : "border-line")}>
      <div className="flex items-center gap-2">
        <p className="text-base font-semibold">{name}</p>
        {tag && <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-bold text-white", hot ? "bg-accent" : "bg-ink")}>{tag}</span>}
      </div>
      <p className="flex items-end gap-1.5"><span className="font-display text-[34px] font-bold leading-none">US${price}</span><span className="pb-0.5 text-sm text-muted">a month</span></p>
      <p className="text-[13px] text-muted">Paid yearly. Or US${monthly} if you pay monthly.</p>
      <ul className="flex flex-col gap-2.5">
        {feats.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-[13px] font-medium"><Check size={15} strokeWidth={2.8} className="mt-px shrink-0 text-ok-ink" aria-hidden />{f}</li>
        ))}
      </ul>
      <Link href={PLANS_HREF} className={cx("hit mt-auto inline-flex h-11 items-center justify-center rounded-[10px] text-sm font-semibold", hot ? "bg-accent text-white hover:brightness-95" : "border border-line hover:bg-app")}>{cta}</Link>
    </div>
  );
}

/**
 * The window a blocked New button opens. Free: both plans side by side, the one that unlocks it outlined.
 * Starter at the limit: when the count starts again, and Pro for no limit.
 */
export function UpgradeDialog({ gate, open, onClose }: { gate: Gate; open: boolean; onClose: () => void }) {
  const c = COPY[gate.feature];
  if (gate.locked) {
    return (
      <Dialog open={open} onClose={onClose} title={c.title} width={760}>
        <p className="-mt-2 text-sm leading-[21px] text-muted">{c.body}</p>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <PlanCard name="Starter" tag={`Unlocks ${c.noun}`} hot price={usd("starter", 0)} monthly={usd("starter", 1)}
            feats={["Up to 10 invoices a month", "Up to 4 forms, unlimited answers", "Remove “Made with Rink”"]} cta="Choose Starter" />
          <PlanCard name="Pro" tag="Most picked" price={usd("pro", 0)} monthly={usd("pro", 1)}
            feats={["Unlimited invoices and forms", "All-time page insights", "Smart page rules and data export"]} cta="Choose Pro" />
        </div>
        <p className="text-center text-xs leading-[18px] text-muted">
          In Ghana you pay in cedis: Starter GH₵{ghs("starter", 0)} a month yearly (GH₵{ghs("starter", 1)} monthly), Pro GH₵{ghs("pro", 0)} (GH₵{ghs("pro", 1)}). Cancel any time. Everything you make stays yours.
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
      <div className="rounded-xl border border-line bg-app p-[18px]">
        <p className="text-sm font-semibold">Pro · US${usd("pro", 0)} a month, paid yearly</p>
        <p className="mt-1.5 text-[13px] leading-[19px] text-muted">Unlimited invoices and forms, all-time page insights, data export. Upgrading takes effect straight away.</p>
      </div>
      <Link href={PLANS_HREF} className="hit inline-flex h-12 items-center justify-center rounded-[10px] bg-accent text-sm font-semibold text-white hover:brightness-95">Upgrade to Pro</Link>
      <button type="button" onClick={onClose} className="hit inline-flex h-12 items-center justify-center rounded-[10px] border border-line text-sm font-semibold hover:bg-app">
        {gate.feature === "invoices" ? `Wait until ${gate.resets}` : "Not now"}
      </button>
      <p className="text-center text-xs text-muted">In Ghana, Pro is GH₵{ghs("pro", 0)} a month yearly.</p>
    </Dialog>
  );
}

/** A button that opens the upgrade window instead of doing the thing (the plan cannot, or the count is used up). */
export function GateButton({ gate, className, children }: { gate: Gate; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>{children}{gate.locked && <StarterTag />}{gate.full && <span className="ml-1 rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold leading-none text-white">Full</span>}</button>
      <UpgradeDialog gate={gate} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
