import { GateButton } from "@/components/plan/UpgradeDialog";
import { PlanIcon } from "@/components/plan/PlanIcon";
import { noticeBtn, PlanNotice } from "@/components/plan/PlanBits";
import { limitCopy } from "@/lib/plan-copy";
import { nearAt, proMonthLine, SLOT_NOT_BACK } from "@/lib/invoice-copy";
import type { Gate } from "@/lib/plan-gate";

/**
 * "You have used 8 of 10 invoices this month" (Figma S1, S2, S4). Shows only for a plan with a limit that is
 * nearly or fully used. Says when the count starts again and that Pro has no limit.
 * `hasData`: the person already has invoices (or forms). A Free person who never paid but has some sees them, with a calm banner.
 */
export function UsageBanner({ gate, className, hasData }: { gate: Gate; className?: string; hasData?: boolean }) {
  const noun = gate.feature === "invoices" ? "invoices" : "forms";
  if (gate.locked && gate.former) {
    const f = gate.former;
    const name = f.plan === "pro" ? "Pro" : "Starter";
    return (
      <PlanNotice tone="warn" className={className} icon={<PlanIcon name={gate.feature} size={20} />}
        title={f.ranOut ? `Your ${name} plan ran out on ${f.endedOn}` : `Your ${name} plan ended on ${f.endedOn}`}
        action={<GateButton gate={gate} plain className={noticeBtn}>{f.ranOut ? "Pay again" : `Renew ${name}`}</GateButton>}>
        {f.ranOut ? `Your last payment did not go through. Your ${noun} are all still here. Pay again to make new ones.` : gate.feature === "invoices" ? "Your invoices are all still here: open, share and download them any time. Renew to make new ones." : "Your forms still collect answers, and you can read every answer. Renew to make new forms."}
      </PlanNotice>
    );
  }
  // Free with old work (never paid, or the paid history is not known): the list stays, with a calm line (owner, 18 Dec)
  if (gate.locked && hasData) {
    return (
      <PlanNotice tone="info" className={className} icon={<PlanIcon name={gate.feature} size={20} />}
        title={`Your ${noun} are all still here`}
        action={<GateButton gate={gate} plain className={noticeBtn}>Upgrade</GateButton>}>
        Upgrade to make new ones.
      </PlanNotice>
    );
  }
  if (gate.locked || gate.max === null || gate.plan === "pro") return null;
  const near = gate.used >= nearAt(gate.max);
  if (!gate.full && !near) return null;
  const title = gate.full
    ? (gate.feature === "invoices" ? limitCopy.invoicesFull(gate.max) : limitCopy.formsFull(gate.max))
    : gate.feature === "invoices" ? limitCopy.invoicesNear(gate.used, gate.max) : `You have used ${gate.used} of ${gate.max} forms on Starter`;
  // a Starter who made more than 10 this month (they were on Pro): one short line, no warning screen
  const fromPro = gate.feature === "invoices" && gate.full && gate.used > gate.max;
  const body = gate.feature === "invoices"
    ? (fromPro ? proMonthLine(gate.used, gate.resets) : `Your count starts again on ${gate.resets}. ${SLOT_NOT_BACK} Upgrade to Pro for unlimited invoices.${gate.full ? " Everything you made stays yours." : ""}`)
    : gate.full ? limitCopy.formsBody : "Your forms keep collecting answers. Upgrade to Pro for unlimited forms.";
  const shown = Math.min(gate.used, gate.max);
  const pct = Math.min(100, Math.round((shown / gate.max) * 100));
  return (
    <PlanNotice tone="warn" className={className} icon={<PlanIcon name={gate.feature} size={20} />} title={title}
      aside={<div className="w-[220px] max-md:w-full">
        <p className="mb-1.5 text-xs font-semibold text-[#B54708]">{shown} of {gate.max} used</p>
        <div className="h-2 overflow-hidden rounded-full bg-white" aria-hidden><div className="h-full rounded-full bg-[#B54708]" style={{ width: `${pct}%` }} /></div>
        <span className="sr-only">{noun}</span>
      </div>}
      action={<GateButton gate={gate} plain className={noticeBtn}>Upgrade to Pro</GateButton>}>
      {body}
    </PlanNotice>
  );
}
