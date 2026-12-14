"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Dialog } from "@/components/Dialog";
import { CURRENCIES, CURRENCY_LIST, type Currency } from "@/lib/currency";

/** The currencies shown first, after the owner's own country and US dollars. */
const ALWAYS: Currency[] = ["GHS", "NGN", "ZAR", "KES"];

/** The short list: the owner's country first, US dollars second, then cedis, naira, rand, shillings, then the ones they added. */
export function currencyChoices(home: Currency, added: Currency[], current: Currency): Currency[] {
  return [...new Set([home, "USD", ...ALWAYS, ...added, current])];
}

/**
 * Invoice currency (Figma F2 · Currency). A short list, and "More currencies…" opens a search over every currency
 * in the world. Picking one there adds it to the list, for next time, and uses it on this invoice.
 */
export function CurrencyPicker({ value, onChange, home, added, onAdd, className }: {
  value: Currency; onChange: (c: Currency) => void; home: Currency; added: Currency[]; onAdd: (c: Currency) => void; className?: string;
}) {
  const [more, setMore] = useState(false);
  const [q, setQ] = useState("");
  const list = currencyChoices(home, added, value);
  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return CURRENCY_LIST.filter((c) => !t || c.toLowerCase().includes(t) || CURRENCIES[c].label.toLowerCase().includes(t) || CURRENCIES[c].where.toLowerCase().includes(t));
  }, [q]);
  return (
    <>
      <select aria-label="Currency" value={value} className={className}
        onChange={(e) => { if (e.target.value === "__more") { setQ(""); setMore(true); } else onChange(e.target.value); }}>
        {list.map((c) => <option key={c} value={c}>{c} · {CURRENCIES[c].label}</option>)}
        <option value="__more">More currencies…</option>
      </select>
      <Dialog open={more} onClose={() => setMore(false)} width={440} title="More currencies" sub="Pick one and it stays in your list.">
        <label className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-app px-3">
          <Search size={16} aria-hidden className="shrink-0 text-muted" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: pounds, KES, Rwanda" aria-label="Search currencies" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
        </label>
        <ul className="-mx-1 flex max-h-[46dvh] flex-col overflow-y-auto">
          {found.map((c) => (
            <li key={c}>
              <button type="button" onClick={() => { onAdd(c); onChange(c); setMore(false); }}
                className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-subtle">
                <span className="w-12 shrink-0 text-[13px] font-semibold">{c}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm">{CURRENCIES[c].label}</span><span className="block truncate text-xs text-muted">{CURRENCIES[c].where}</span></span>
                {list.includes(c) && <span className="text-xs text-muted">In your list</span>}
              </button>
            </li>
          ))}
          {found.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No currency like that. Try its name or code.</li>}
        </ul>
      </Dialog>
    </>
  );
}
