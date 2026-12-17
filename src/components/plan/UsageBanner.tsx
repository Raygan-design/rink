import { GateButton } from "@/components/plan/UpgradeDialog";
import { cx } from "@/lib/utils";
import type { Gate } from "@/lib/plan-gate";

/**
 * "You have used 8 of 10 invoices this month" (Figma S1, S2, S4). Shows only for a plan with a limit that is
 * nearly or fully used. Says when the count starts again and that Pro has no limit.
 */
export function UsageBanner({ gate, className }: { gate: Gate; className?: string }) {
  if (gate.locked && gate.former) {
    const f = gate.former; const noun = gate.feature === "invoices" ? "invoices" : "forms";
    const name = f.plan === "pro" ? "Pro" : "Starter";
    return (
      <div role="status" className={cx("flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-[#F5D98B] bg-[#FFF4D6] px-[18px] py-3.5", className)}>
        <div className="min-w-[220px] flex-1">
          <p className="text-sm font-semibold">{f.ranOut ? `Your ${name} plan ran out on ${f.endedOn}` : `Your ${name} plan ended on ${f.endedOn}`}</p>
          <p className="mt-1 text-[13px] leading-[19px] text-muted">{f.ranOut ? `Your last payment did not go through. Your ${noun} are all still here. Pay again to make new ones.` : gate.feature === "invoices" ? "Your invoices are all still here: open, share and download them any time. Renew to make new ones." : "Your forms still collect answers, and you can read every answer. Renew to make new forms."}</p>
        </div>
        <GateButton gate={gate} plain className="hit inline-flex h-10 items-center rounded-lg bg-accent px-3.5 text-[13px] font-semibold text-white hover:brightness-95">{f.ranOut ? "Pay again" : `Renew ${name}`}</GateButton>
      </div>
    );
  }
  if (gate.locked || gate.max === null || gate.plan === "pro") return null;
  const near = gate.feature === "invoices" && gate.used >= Math.ceil(gate.max * 0.8);
  if (!gate.full && !near) return null;
  const noun = gate.feature === "invoices" ? "invoices" : "forms";
  const title = gate.full
    ? (gate.feature === "invoices" ? `You have used all ${gate.max} invoices this month` : `You have used all ${gate.max} forms on Starter`)
    : `You have used ${gate.used} of ${gate.max} invoices this month`;
  const body = gate.feature === "invoices"
    ? `Your count starts again on ${gate.resets}. Upgrade to Pro for unlimited invoices.${gate.full ? " Everything you made stays yours." : ""}`
    : "Your forms keep collecting answers. Delete one you no longer need, or upgrade to Pro for unlimited forms.";
  const pct = Math.min(100, Math.round((gate.used / gate.max) * 100));
  return (
    <div role="status" className={cx("flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border px-[18px] py-3.5", gate.full ? "border-[#B54708] bg-[#FFFAEB]" : "border-accent bg-[#FFF1ED]", className)}>
      <div className="min-w-[220px] flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-[13px] leading-[19px] text-muted">{body}</p>
      </div>
      <div className="w-[220px] max-md:w-full">
        <p className={cx("mb-1.5 text-xs font-semibold", gate.full ? "text-[#B54708]" : "text-accent")}>{gate.used} of {gate.max} used</p>
        <div className="h-2 overflow-hidden rounded-full bg-white" aria-hidden><div className={cx("h-full rounded-full", gate.full ? "bg-[#B54708]" : "bg-accent")} style={{ width: `${pct}%` }} /></div>
        <span className="sr-only">{noun}</span>
      </div>
      <GateButton gate={gate} plain className="hit inline-flex h-10 items-center rounded-lg bg-accent px-3.5 text-[13px] font-semibold text-white hover:brightness-95">Upgrade to Pro</GateButton>
    </div>
  );
}
