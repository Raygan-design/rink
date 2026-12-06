"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing } from "lucide-react";
import { setAutoRemind } from "@/app/dashboard/invoices/actions";
import { Switch } from "@/components/forms/ui";

/**
 * "Remind {client} for me": an email to the client 3 days before the due date, and 3 and 10 days after,
 * until the invoice is paid. Off unless the owner switches it on, one invoice at a time.
 */
export function AutoRemind({ id, on, name, email, demo }: { id: string; on: boolean; name?: string; email: string; demo?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(on);
  const [error, setError] = useState("");
  const [pending, run] = useTransition();
  const who = name || "your client";
  const change = (v: boolean) => {
    setError("");
    if (demo) { setValue(v); return; }
    setValue(v);
    run(async () => {
      const r = await setAutoRemind(id, v);
      if (!r.ok) { setValue(!v); setError(r.error); return; }
      router.refresh();
    });
  };
  return (
    <section className="rounded-[20px] border border-line bg-surface p-[18px]">
      <div className="flex items-start gap-3">
        <span className="mt-px grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-subtle"><BellRing size={15} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold leading-[18px]">Remind {who} for me</h2>
          <p className="mt-1 text-xs leading-[17px] text-muted">
            {value ? `We email ${who} 3 days before it is due, then 3 and 10 days after, until it is paid.` : `Off. Turn it on and we email ${who} before and after the due date, until it is paid.`}
          </p>
        </div>
        <Switch on={value} onChange={change} label={`Remind ${who} automatically`} className={pending ? "opacity-60" : undefined} />
      </div>
      {!email.trim() && <p className="mt-3 rounded-[10px] bg-subtle px-3 py-2 text-xs leading-[17px] text-muted">Add {who}’s email on the Clients screen first. That is where the reminder goes.</p>}
      {error && <p role="alert" className="mt-3 rounded-[10px] bg-[#FEF3F2] px-3 py-2 text-xs font-medium text-danger">{error}</p>}
    </section>
  );
}
