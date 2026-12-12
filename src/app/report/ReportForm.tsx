"use client";

import { useActionState, useState } from "react";
import { reportLink, type ReportState } from "./actions";
import { KIND_LABEL, REPORT_KINDS, REPORT_REASONS, type ReportKind } from "./reasons";

const input = "w-full rounded-xl border border-line bg-app px-3.5 py-3 text-sm placeholder:text-muted/70 focus:border-ink focus:bg-surface";

export function ReportForm({ initial, initialKind = "link" }: { initial?: string; initialKind?: ReportKind }) {
  const [kind, setKind] = useState<ReportKind>(initialKind);
  const [state, action, pending] = useActionState<ReportState, FormData>(reportLink, {});
  if (state.ok) {
    return <p role="status" className="rounded-2xl bg-ok-soft p-5 text-sm font-semibold text-[#0f6b49]">Thanks. A person will look at this. If it breaks our rules we will take it down.</p>;
  }
  return (
    <form action={action} className="space-y-4 rounded-[20px] border border-line bg-surface p-5 md:p-6">
      {/* bots fill this in, people never see it */}
      <input name="contact_pref" tabIndex={-1} autoComplete="off" maxLength={100} className="hidden" aria-hidden />
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold">What are you reporting?</span>
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as ReportKind)} className={input}>
          {REPORT_KINDS.map((k) => <option key={k} value={k}>{`A ${KIND_LABEL[k].noun}`}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold">{KIND_LABEL[kind].field}</span>
        <input name="link" required maxLength={200} defaultValue={initial} placeholder={KIND_LABEL[kind].placeholder} className={input} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold">What is wrong?</span>
        <select name="reason" required defaultValue="" className={input}>
          <option value="" disabled>Choose one</option>
          {REPORT_REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold">Details (optional)</span>
        <textarea name="details" rows={3} maxLength={1000} placeholder="Anything that helps us check it" className={`${input} resize-y`} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold">Your email (optional)</span>
        <input name="contact" type="email" maxLength={120} autoComplete="email" placeholder="So we can tell you what we did" className={input} />
      </label>
      {state.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
      <button disabled={pending} className="min-h-[44px] rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Send report"}</button>
    </form>
  );
}
