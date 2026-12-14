"use client";

import { useId, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cx } from "@/lib/utils";
import { suggest, type PayCountry } from "@/lib/pay-providers";

/**
 * The first field of a mobile money or bank way to pay (Figma F5a-c): type to search or open the list.
 * It starts with the owner's country; typing also finds other countries. A name that isn't listed is kept as typed.
 */
export function ProviderPicker({ kind, home, value, onChange, className }: {
  kind: "mobile_money" | "bank"; home: PayCountry; /** "" means nothing chosen yet */ value: string; onChange: (name: string) => void; className: string;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false); // false: show the whole list of their country, even though a name is filled in
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const items = suggest(kind, home, typed ? value : "", typed ? 60 : 1000);
  const bank = kind === "bank";
  const placeholder = bank ? "Search for a bank" : "Choose mobile money provider";
  const choose = (name: string) => { onChange(name); setOpen(false); setTyped(false); };
  const q = value.trim();
  const custom = typed && q && !items.some((o) => o.name.toLowerCase() === q.toLowerCase());
  const empty = !items.length && !custom;
  // one heading per country, in the order they come: the owner's country first
  const groups: { country: string; here: boolean; list: typeof items }[] = [];
  for (const o of items) { const g = groups[groups.length - 1]; if (g && g.country === o.country) g.list.push(o); else groups.push({ country: o.country, here: o.here, list: [o] }); }
  const head = "px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted";
  const row = (o: { name: string; country: string }, withCountry: boolean) => (
    <li key={o.name + o.country} role="option" aria-selected={o.name === value}>
      <button type="button" onMouseDown={(e) => { e.preventDefault(); choose(o.name); }}
        className={cx("flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-app", o.name === value && "bg-accent-soft")}>
        <span className="min-w-0 flex-1">
          <span className={cx("block truncate text-[13px]", o.name === value ? "font-semibold" : "font-medium")}>{o.name}</span>
          {withCountry && <span className="block text-[11px] text-muted">{o.country}</span>}
        </span>
        {o.name === value && <Check size={15} className="shrink-0 text-accent" />}
      </button>
    </li>
  );
  return (
    <div ref={box} className="relative">
      <div className="relative">
        {bank && <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />}
        <input value={value} role="combobox" aria-expanded={open} aria-controls={id} aria-label={bank ? "Bank" : "Mobile money provider"} autoComplete="off"
          placeholder={placeholder} maxLength={60}
          onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); setTyped(false); }}
          onChange={(e) => { onChange(e.target.value); setTyped(true); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); } }}
          className={cx(className, "pr-10", bank && "pl-10")} />
        <button type="button" tabIndex={-1} aria-label="Show the list" onMouseDown={(e) => { e.preventDefault(); setOpen((v) => !v); }}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:bg-subtle"><ChevronDown size={16} /></button>
      </div>
      {open && !empty && (
        <ul id={id} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-[300px] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface pb-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
          {groups.map((g, i) => (
            <li key={g.country} role="presentation">
              <p className={cx(head, i > 0 && "pt-3")}>{g.here ? `${bank ? "Banks" : "Mobile money"} in ${home.name}` : g.country}</p>
              <ul role="presentation">{g.list.map((o) => row(o, !g.here))}</ul>
            </li>
          ))}
          {custom && (
            <li role="presentation" className="mt-1 border-t border-line">
              <button type="button" onMouseDown={(e) => { e.preventDefault(); choose(q); }} className="w-full px-3 py-2 text-left hover:bg-app">
                <span className="block truncate text-[13px] font-medium">Use “{q}” as the {bank ? "bank" : "provider"} name</span>
                <span className="block text-[11px] text-muted">Not in the list? Type it yourself</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
