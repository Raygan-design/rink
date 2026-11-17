"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, Loader2, Plus } from "lucide-react";
import { buildUrl, LINK_PLATFORMS, platformByKey, titleFor, type LinkPlatform } from "@/lib/platforms";
import { cx } from "@/lib/utils";

export function PlatformBadge({ p, size = 28 }: { p: LinkPlatform; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-lg font-bold text-white" style={{ background: p.color, width: size, height: size, fontSize: size * 0.38 }}>
      {p.key === "website" ? <Globe size={size * 0.55} /> : p.abbr}
    </span>
  );
}

/** Compact dropdown with every platform. Used on each row in onboarding. */
export function PlatformSelect({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const p = platformByKey(value);
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" onClick={() => setOpen(!open)} aria-label={`Platform: ${p.label}`}
        className="flex items-center gap-1.5 rounded-lg bg-app py-1.5 pl-1.5 pr-2 hover:bg-subtle">
        <PlatformBadge p={p} /> <ChevronDown size={14} className="text-muted" />
      </button>
      {open && (
        <div className="absolute left-0 z-30 mt-2 grid max-h-72 w-60 grid-cols-1 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
          {LINK_PLATFORMS.map((x) => (
            <button key={x.key} type="button" onClick={() => { onChange(x.key); setOpen(false); }}
              className={cx("flex items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-medium hover:bg-app", x.key === value && "bg-app")}>
              <PlatformBadge p={x} size={26} /> {x.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * "Add a link" for the editor: one row. Pick a platform, type a handle, press Enter.
 * Paste a full link and the platform is detected for you.
 */
export function LinkAdder({
  onAdd, busy, error, onClearError,
}: {
  onAdd: (url: string, title: string) => Promise<boolean>;
  busy: boolean;
  error: string;
  onClearError: () => void;
}) {
  const [key, setKey] = useState("instagram");
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const p = platformByKey(key);

  const pick = (k: string) => { setKey(k); onClearError(); setTimeout(() => input.current?.focus(), 0); };

  const change = (v: string) => {
    setValue(v);
    onClearError();
    if (/[./]/.test(v)) {
      const hit = LINK_PLATFORMS.find((x) => x.prefix && v.toLowerCase().includes(x.prefix.split("/")[0]));
      if (hit && hit.key !== key) setKey(hit.key);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim() || busy) return;
    const ok = await onAdd(buildUrl(p, value), titleFor(p, value));
    if (ok) { setValue(""); input.current?.focus(); }
  };

  return (
    <form onSubmit={submit} className="rounded-[20px] border border-line bg-surface p-3">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1 rounded-xl border border-line bg-app pl-1.5 pr-3 focus-within:border-ink focus-within:bg-surface">
          <PlatformSelect value={key} onChange={pick} />
          {p.prefix && <span className="hidden shrink-0 select-none text-sm text-muted sm:inline">{p.prefix}</span>}
          <input
            ref={input} value={value} onChange={(e) => change(e.target.value)}
            placeholder={p.prefix ? p.placeholder : "Paste a link"} autoComplete="off" inputMode={p.key === "whatsapp" ? "tel" : "url"} aria-label={`${p.label} link`}
            className="min-w-0 flex-1 bg-transparent py-3 text-sm font-medium outline-none"
          />
        </div>
        <button disabled={busy || !value.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
    </form>
  );
}
