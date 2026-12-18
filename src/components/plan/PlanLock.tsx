"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { FeatureUpgradeDialog } from "@/components/plan/UpgradeDialog";
import type { BillingProps } from "@/components/settings/BillingScreen";
import { LOCKS, lockBody, lockButton, lockTitle, type LockKey } from "@/lib/plan-copy";
import type { PlanKey } from "@/lib/plan-limits";
import { cx } from "@/lib/utils";

type Ctx = { plan: PlanKey; ask: (key: LockKey) => void; /** are the paid limits in force? Off: nothing is locked (QR codes stay open to everyone) */ enforced: boolean };
const PlanLockCtx = createContext<Ctx | null>(null);

/**
 * Mounted once in the dashboard layout. Any locked thing on any screen calls `ask(key)` (or uses <LockTrigger>) and the
 * same upgrade window opens over the screen, with the words from plan-copy.ts. The person pays in that window: no
 * detour through Settings.
 */
export function PlanLockProvider({ plan, billing, enforced = true, children }: { plan: PlanKey; billing?: BillingProps; enforced?: boolean; children: ReactNode }) {
  const [key, setKey] = useState<LockKey | null>(null);
  const ask = useCallback((k: LockKey) => setKey(k), []);
  const value = useMemo(() => ({ plan, ask, enforced }), [plan, ask, enforced]);
  return (
    <PlanLockCtx.Provider value={value}>
      {children}
      {key && <FeatureUpgradeDialog open current={plan} onClose={() => setKey(null)} billing={billing} need={LOCKS[key].tag === "Pro" ? "pro" : "starter"} feature={LOCKS[key].noun} title={lockTitle(key)} body={lockBody(key, plan)} />}
    </PlanLockCtx.Provider>
  );
}

export const usePlanLock = () => useContext(PlanLockCtx);

/** The small tag on every locked thing: a lock and the plan that has it ("Starter" or "Pro"). */
export function LockTag({ tag, className }: { tag: "Starter" | "Pro"; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-full bg-subtle px-2 py-[3px] text-[11px] font-semibold leading-[13px] text-muted", className)}><Lock size={11} strokeWidth={2.4} aria-hidden />{tag}</span>;
}

/** A button or row that opens the upgrade window for one locked thing. Without the provider (a page outside the dashboard) it goes to the plans in Settings. */
export function LockTrigger({ lock, className, children, label, title }: { lock: LockKey; className?: string; children: ReactNode; label?: string; title?: string }) {
  const c = usePlanLock();
  const aria = label ?? `${lockButton(lock, c?.plan ?? "free")}. ${LOCKS[lock].tag} plan`;
  if (!c) return <a href="/dashboard/settings?tab=billing" className={className} aria-label={aria} title={title}>{children}</a>;
  return <button type="button" onClick={() => c.ask(lock)} className={className} aria-label={aria} title={title}>{children}</button>;
}

/** Demo pages only: the plan comes from ?plan=free|starter|pro (default free) so the locked states can be looked at. */
export function DemoPlanLock({ children }: { children: ReactNode }) {
  const sp = useSearchParams();
  const p = sp.get("plan");
  const plan: PlanKey = p === "starter" || p === "pro" ? p : "free";
  return <PlanLockProvider plan={plan} billing={{ country: null, sub: null, methods: [], receipts: [], testMode: false, email: "" }}>{children}</PlanLockProvider>;
}
