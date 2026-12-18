import { GateButton } from "@/components/plan/UpgradeDialog";
import { PlanIcon } from "@/components/plan/PlanIcon";
import { noticeBtn, PlanNotice } from "@/components/plan/PlanBits";
import { limitCopy } from "@/lib/plan-copy";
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
      <PlanNotice tone="warn" className={className} icon={<PlanIcon name={gate.feature} size={20} />}
        title={f.ranOut ? `Your ${name} plan ran out on ${f.endedOn}` : `Your ${name} plan ended on ${f.endedOn}`}
        action={<GateButton gate={gate} plain className={noticeBtn}>{f.ranOut ? "Pay again" : `Renew ${name}`}</GateButton>}>
        {f.ranOut ? `Your last payment did not go through. Your ${noun} are all still here. Pay again to make new ones.` : gate.feature === "invoices" ? "Your invoices are all still here: open, share and download them any time. Renew to make new ones." : "Your forms still collect answers, and you can read every answer. Renew to make new forms."}
      </PlanNotice>
    );
  }
  if (gate.locked || gate.max === null || gate.plan === "pro") return null;
  const near = gate.feature === "invoices" && gate.used >= Math.ceil(gate.max * 0.8);
  if (!gate.full && !near) return null;
  const noun = gate.feature === "invoices" ? "invoices" : "forms";
  const title = gate.full
    ? (gate.feature === "invoices" ? limitCopy.invoicesFull(gate.max) : limitCopy.formsFull(gate.max))
    : limitCopy.invoicesNear(gate.used, gate.max);
  const body = gate.feature === "invoices" ? limitCopy.invoicesBody(gate.resets, gate.full) : limitCopy.formsBody;
  const pct = Math.min(100, Math.round((gate.used / gate.max) * 100));
  return (
    <PlanNotice tone="warn" className={className} icon={<PlanIcon name={gate.feature} size={20} />} title={title}
      aside={<div className="w-[220px] max-md:w-full">
        <p className="mb-1.5 text-xs font-semibold text-[#B54708]">{gate.used} of {gate.max} used</p>
        <div className="h-2 overflow-hidden rounded-full bg-white" aria-hidden><div className="h-full rounded-full bg-[#B54708]" style={{ width: `${pct}%` }} /></div>
        <span className="sr-only">{noun}</span>
      </div>}
      action={<GateButton gate={gate} plain className={noticeBtn}>Upgrade to Pro</GateButton>}>
      {body}
    </PlanNotice>
  );
}
