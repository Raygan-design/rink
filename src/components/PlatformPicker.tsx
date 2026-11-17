"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, Loader2, Plus } from "lucide-react";
import { buildUrl, FEATURED_PLATFORMS, LINK_PLATFORMS, platformByKey, titleFor, type LinkPlatform } from "@/lib/platforms";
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
 * "Add a link" for the editor. Tap a platform and its address is filled in,
 * so people only type their handle. Paste a full link and that works too.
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
  const [more, setMore] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const p = platformByKey(key);
  const extra = LINK_PLATFORMS.filter((x) => !FEATURED_PLATFORMS.includes(x));

  const pick = (k: string) => { setKey(k); setMore(false); onClearError(); setTimeout(() => input.current?.focus(), 0); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim() || busy) return;
    const ok = await onAdd(buildUrl(p, value), titleFor(p, value));
    if (ok) { setValue(""); input.current?.focus(); }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-[20px] border border-line bg-surface p-4">
      <div>
        <p className="mb-2 text-xs font-semibold">Where does the link go?</p>
        <div className="flex flex-wrap gap-1.5">
          {FEATURED_PLATFORMS.map((x) => (
            <button key={x.key} type="button" onClick={() => pick(x.key)}
              className={cx("flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-[13px] font-medium transition", key === x.key ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
              <PlatformBadge p={x} size={22} /> {x.label}
            </button>
          ))}
          <div className="relative">
            <button type="button" onClick={() => setMore(!more)}
              className={cx("flex items-center gap-1.5 rounded-full border px-3 py-[7px] text-[13px] font-medium", extra.some((x) => x.key === key) ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
              {extra.some((x) => x.key === key) ? p.label : "More"} <ChevronDown size={14} />
            </button>
            {more && (
              <div className="absolute left-0 z-30 mt-2 w-56 rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
                {extra.map((x) => (
                  <button key={x.key} type="button" onClick={() => pick(x.key)} className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-medium hover:bg-app">
                    <PlatformBadge p={x} size={26} /> {x.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line bg-app px-3.5 focus-within:border-ink focus-within:bg-surface">
          {p.prefix && <span className="shrink-0 select-none text-sm text-muted">{p.prefix}</span>}
          <input
            ref={input} value={value} onChange={(e) => { setValue(e.target.value); onClearError(); }}
            placeholder={p.placeholder} autoComplete="off" inputMode={p.key === "whatsapp" ? "tel" : "url"} aria-label={`${p.label} link`}
            className="min-w-0 flex-1 bg-transparent py-3 text-sm font-medium outline-none"
          />
        </div>
        <button disabled={busy || !value.trim()} className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add
        </button>
      </div>
      <p className="text-xs text-muted">
        {p.key === "website" ? "Paste any web address." : `Just type your ${p.key === "whatsapp" ? "number, with the country code" : "handle"}. You can also paste the full link.`}
      </p>
      {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
    </form>
  );
}
