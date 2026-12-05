"use client";

import { useState, useTransition } from "react";
import { setCountry } from "@/app/dashboard/settings/billing-actions";
import { COUNTRIES } from "@/lib/billing";
import { billingCurrency } from "@/lib/currency";

/** Country (Figma D6 Account): decides the currency prices and payments are in. US dollars unless it is Ghana. */
export function CountryRow({ country, demo }: { country: string | null; demo?: boolean }) {
  const [value, setValue] = useState(country ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  const cur = billingCurrency(value || null);
  return (
    <div id="country" className="scroll-mt-24">
      <div className="flex items-center gap-3 py-1">
        <label htmlFor="country-select" className="w-[120px] shrink-0 text-[13px] font-semibold">Country</label>
        <select id="country-select" value={value} disabled={pending} aria-busy={pending}
          onChange={(e) => {
            const v = e.target.value; setValue(v); setMsg(null);
            if (!v) return;
            if (demo) { setMsg({ ok: true, t: "This is a demo. Nothing is saved." }); return; }
            start(async () => { const r = await setCountry(v); setMsg(r.error ? { ok: false, t: r.error } : { ok: true, t: r.message ?? "Saved." }); });
          }}
          className="min-h-[39px] min-w-0 flex-1 rounded-[10px] border border-line bg-app px-3 text-sm outline-none focus:border-ink disabled:opacity-60">
          <option value="">Choose your country</option>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>
      <p className={msg && !msg.ok ? "mt-1 text-xs text-danger" : "mt-1 text-xs text-muted"} role={msg ? "status" : undefined}>
        {msg?.t ?? (cur === "GHS" ? "Decides your prices. You pay in cedis (GH₵)." : "Decides your prices. Everyone starts in US dollars (US$). Choose Ghana to pay in cedis (GH₵).")}
      </p>
    </div>
  );
}
