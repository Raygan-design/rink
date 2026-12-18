"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Lock, X } from "lucide-react";
import { BottomSheet } from "@/components/BottomSheet";
import { hrefWith, type Controls, type MenuItem } from "@/lib/range";
import type { Filtering } from "@/lib/insights";
import { cx } from "@/lib/utils";
import { LockTag, LockTrigger } from "@/components/plan/PlanLock";
import { type LockKey } from "@/lib/plan-copy";

/** a locked period asks for Pro when Pro has it, otherwise Starter */
const lockFor = (tag: string | null): LockKey => (tag === "Pro" ? "insightRangeLong" : "insightRange");

/**
 * The period and the filters of an analytics screen (Figma "Date range and filters"): quick chips for 7, 14 and 30
 * days, a More menu (90 days, 12 months, this month, last month, this year, all time), Custom with two dates, and a
 * Filter button. A period the plan cannot open is shown with a lock and the plan that has it, and leads to the plans.
 */

/** Closes a popover on a click outside it or on Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open, close]);
  return ref;
}

/** True on a phone-sized screen, where the menus open from the bottom as sheets (like "Choose a period" on Insights before). */
function useIsPhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 767px)");
    const on = () => setPhone(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

const chip = "relative inline-flex h-[34px] items-center before:absolute before:-inset-y-[5px] before:inset-x-0 before:content-['']  gap-[5px] whitespace-nowrap rounded-full border px-3 text-[13px] font-semibold md:px-3.5";

function Quick({ it }: { it: MenuItem }) {
  if (it.lock) {
    return (
      <LockTrigger lock={lockFor(it.lock)} title={`${it.label}: ${it.lock} plan`} className={cx(chip, "border-line bg-surface text-muted hover:text-ink")}>
        <Lock size={12} strokeWidth={2.2} aria-hidden /> {it.label.replace("Last ", "")}
      </LockTrigger>
    );
  }
  return (
    <Link href={it.href} aria-current={it.current ? "true" : undefined} className={cx(chip, it.current ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
      {it.label.replace("Last ", "")}
    </Link>
  );
}

export function DateRange({ controls: c, label }: { controls: Controls; /** the chosen period's name, when it is not one of the quick chips */ label?: string }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const phone = useIsPhone();
  const close = () => { setOpen(false); setCustom(false); };
  const ref = useDismiss(open && !phone, close);
  const router = useRouter();
  const [from, setFrom] = useState(c.custom.from);
  const [to, setTo] = useState(c.custom.to);
  const inMore = c.more.some((i) => i.current) || c.custom.current;
  const bad = !from || !to || from > to || from < c.custom.min || to > c.custom.max;
  const apply = () => { if (bad) return; setOpen(false); setCustom(false); router.push(hrefWith(c.base, c.query, { range: "custom", from, to })); };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* four short chips fit a phone's width; the menu opens over the page, so nothing here scrolls or clips it */}
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2.5 md:gap-x-2">
        <span className="hidden md:contents">{c.quick.map((it) => <Quick key={it.key} it={it} />)}</span>
        <div ref={ref} className="relative shrink-0">
          <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)}
            className={cx(chip, "border-line bg-surface hover:bg-app", inMore && "md:border-ink md:bg-ink md:text-white md:hover:bg-ink")}>
            <span className="md:hidden">{label ?? "Choose a period"}</span><span className="hidden md:inline">{inMore ? (label ?? "More") : "More"}</span> <ChevronDown size={14} aria-hidden className={cx("transition", open && "rotate-180")} />
          </button>
          {open && (phone ? (
            <BottomSheet title={custom ? "Custom range" : "Choose a period"} half={custom ? 440 : 560} onClose={close}>
              <div className="px-3 pb-6">
              {!custom ? (
                <>
                  <ul>
                    {[...c.quick, ...c.more].map((it) => (
                      <li key={it.key}>
                        {it.lock ? (
                          <LockTrigger lock={lockFor(it.lock)} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-medium text-muted hover:bg-app">
                            <span className="flex-1">{it.label}</span><LockTag tag={it.lock as "Starter" | "Pro"} />
                          </LockTrigger>
                        ) : (
                          <Link href={it.href} onClick={() => setOpen(false)} aria-current={it.current ? "true" : undefined} className={cx("flex min-h-11 items-center gap-2 rounded-lg px-2.5 text-sm hover:bg-app", it.current ? "font-semibold" : "font-medium")}>
                            <span className="flex-1">{it.label}</span>{it.current && <Check size={16} className="text-accent" />}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                  <div className="my-1 border-t border-line" />
                  {c.custom.lock ? (
                    <LockTrigger lock={lockFor(c.custom.lock)} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-medium text-muted hover:bg-app">
                      <span className="flex-1">Custom range…</span><LockTag tag={c.custom.lock as "Starter" | "Pro"} />
                    </LockTrigger>
                  ) : (
                    <button type="button" onClick={() => setCustom(true)} className={cx("flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm hover:bg-app", c.custom.current ? "font-semibold" : "font-medium")}>
                      <span className="flex-1">Custom range…</span>{c.custom.current && <Check size={16} className="text-accent" />}
                    </button>
                  )}
                </>
              ) : (
                <div className="space-y-3 p-2">
                  <p className="text-[15px] font-semibold">Custom range</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block text-xs font-semibold">From
                      <input type="date" value={from} min={c.custom.min} max={to || c.custom.max} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-10 w-full rounded-[10px] border border-line bg-app px-2.5 text-sm font-normal outline-none focus:border-ink" />
                    </label>
                    <label className="block text-xs font-semibold">To
                      <input type="date" value={to} min={from || c.custom.min} max={c.custom.max} onChange={(e) => setTo(e.target.value)} className="mt-1 h-10 w-full rounded-[10px] border border-line bg-app px-2.5 text-sm font-normal outline-none focus:border-ink" />
                    </label>
                  </div>
                  <p className="text-xs leading-4 text-muted">Your plan shows back to {new Date(c.custom.min + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}. It is compared with the same number of days just before.</p>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setCustom(false)} className="min-h-11 rounded-[10px] border border-line px-4 text-[13px] font-semibold hover:bg-app">Back</button>
                    <button type="button" onClick={apply} disabled={bad} className="min-h-11 rounded-[10px] bg-ink px-4 text-[13px] font-semibold text-white disabled:opacity-40">Apply</button>
                  </div>
                </div>
              )}
              </div>
            </BottomSheet>
          ) : (
            <div role="dialog" aria-label="More periods" className="rise absolute left-0 top-[calc(100%+8px)] z-40 w-[min(320px,calc(100vw-40px))] rounded-2xl border border-line bg-surface p-2 shadow-[0_12px_28px_rgba(20,19,15,0.12)]">
              {!custom ? (
                <>
                  <ul>
                    {c.more.map((it) => (
                      <li key={it.key}>
                        {it.lock ? (
                          <LockTrigger lock={lockFor(it.lock)} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-medium text-muted hover:bg-app">
                            <span className="flex-1">{it.label}</span><LockTag tag={it.lock as "Starter" | "Pro"} />
                          </LockTrigger>
                        ) : (
                          <Link href={it.href} onClick={() => setOpen(false)} aria-current={it.current ? "true" : undefined} className={cx("flex min-h-11 items-center gap-2 rounded-lg px-2.5 text-sm hover:bg-app", it.current ? "font-semibold" : "font-medium")}>
                            <span className="flex-1">{it.label}</span>{it.current && <Check size={16} className="text-accent" />}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                  <div className="my-1 border-t border-line" />
                  {c.custom.lock ? (
                    <LockTrigger lock={lockFor(c.custom.lock)} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-medium text-muted hover:bg-app">
                      <span className="flex-1">Custom range…</span><LockTag tag={c.custom.lock as "Starter" | "Pro"} />
                    </LockTrigger>
                  ) : (
                    <button type="button" onClick={() => setCustom(true)} className={cx("flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm hover:bg-app", c.custom.current ? "font-semibold" : "font-medium")}>
                      <span className="flex-1">Custom range…</span>{c.custom.current && <Check size={16} className="text-accent" />}
                    </button>
                  )}
                </>
              ) : (
                <div className="space-y-3 p-2">
                  <p className="text-[15px] font-semibold">Custom range</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block text-xs font-semibold">From
                      <input type="date" value={from} min={c.custom.min} max={to || c.custom.max} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-10 w-full rounded-[10px] border border-line bg-app px-2.5 text-sm font-normal outline-none focus:border-ink" />
                    </label>
                    <label className="block text-xs font-semibold">To
                      <input type="date" value={to} min={from || c.custom.min} max={c.custom.max} onChange={(e) => setTo(e.target.value)} className="mt-1 h-10 w-full rounded-[10px] border border-line bg-app px-2.5 text-sm font-normal outline-none focus:border-ink" />
                    </label>
                  </div>
                  <p className="text-xs leading-4 text-muted">Your plan shows back to {new Date(c.custom.min + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}. It is compared with the same number of days just before.</p>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setCustom(false)} className="min-h-11 rounded-[10px] border border-line px-4 text-[13px] font-semibold hover:bg-app">Back</button>
                    <button type="button" onClick={apply} disabled={bad} className="min-h-11 rounded-[10px] bg-ink px-4 text-[13px] font-semibold text-white disabled:opacity-40">Apply</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const select = "mt-1 h-10 w-full rounded-[10px] border border-line bg-app px-2.5 text-sm outline-none focus:border-ink";

/** The Filter button, and the filters that are on, each with a × (Figma "FILTERS ON"). */
export function FilterBar({ filtering: f, controls: c }: { filtering: Filtering; controls: Controls }) {
  // Free: the button is shown but locked; tapping it opens the upgrade window (the database refuses filters on Free too)
  if (c.filtersLocked) {
    return (
      <LockTrigger lock="insightFilters" title="Filters: Starter plan" className="relative inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-semibold text-muted before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] hover:bg-app hover:text-ink active:scale-[0.97]">
        Filter <LockTag tag="Starter" />
      </LockTrigger>
    );
  }
  return <FilterMenu filtering={f} controls={c} />;
}

function FilterMenu({ filtering: f, controls: c }: { filtering: Filtering; controls: Controls }) {
  const [open, setOpen] = useState(false);
  const phone = useIsPhone();
  const close = () => setOpen(false);
  const ref = useDismiss(open && !phone, close);
  const router = useRouter();
  const q = c.query;
  const [src, setSrc] = useState(q.src ?? "");
  const [country, setCountry] = useState(q.country ?? "");
  const [city, setCity] = useState(q.city ?? "");
  const [device, setDevice] = useState(q.device ?? "");
  const [browser, setBrowser] = useState(q.browser ?? "");
  const [os, setOs] = useState(q.os ?? "");
  const none = { src: undefined, country: undefined, city: undefined, device: undefined, browser: undefined, os: undefined };
  const apply = () => { close(); router.push(hrefWith(c.base, q, { src: src || undefined, country: country || undefined, city: city || undefined, device: device || undefined, browser: browser || undefined, os: os || undefined })); };
  const clear = () => { close(); setSrc(""); setCountry(""); setCity(""); setDevice(""); setBrowser(""); setOs(""); router.push(hrefWith(c.base, q, none)); };
  const pick = (label: string, value: string, set: (v: string) => void, opts: { value: string; label: string; n: number }[]) => (
    // keep a chosen value in the list even when this period does not have it, so it can still be seen and removed
    opts.length === 0 && !value ? null : (
      <label className="block text-xs font-semibold">{label}
        <select value={value} onChange={(e) => set(e.target.value)} className={select}>
          <option value="">Any</option>
          {value && !opts.some((o) => o.value === value) && <option value={value}>{value}</option>}
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label} · {o.n}</option>)}
        </select>
      </label>
    )
  );
  const form = (
    <div className="space-y-3">
      {pick("Source", src, setSrc, f.options.sources)}
      {pick("Country", country, setCountry, f.options.countries)}
      {pick("City", city, setCity, f.options.cities)}
      {pick("Device", device, setDevice, f.options.devices)}
      {pick("Browser", browser, setBrowser, f.options.browsers)}
      {pick("System", os, setOs, f.options.systems)}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={clear} className="min-h-11 rounded-[10px] border border-line px-4 text-[13px] font-semibold hover:bg-app">Clear</button>
        <button type="button" onClick={apply} className="min-h-11 rounded-[10px] bg-ink px-4 text-[13px] font-semibold text-white">Apply</button>
      </div>
    </div>
  );
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="relative inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-semibold before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] hover:bg-app active:scale-[0.97]">
        Filter {f.active.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] text-white">{f.active.length}</span>}
      </button>
      {open && (phone ? (
        <BottomSheet title="Filter" half={560} onClose={close}><div className="px-5 pb-6">{form}</div></BottomSheet>
      ) : (
        <div role="dialog" aria-label="Filter" className="rise absolute right-0 top-[calc(100%+8px)] z-40 w-[min(340px,calc(100vw-40px))] rounded-2xl border border-line bg-surface p-4 shadow-[0_12px_28px_rgba(20,19,15,0.12)]">
          <p className="mb-3 text-[15px] font-semibold">Filter</p>
          {form}
        </div>
      ))}
    </div>
  );
}

/** The filters that are on, as removable chips, and how much of the period they leave. */
export function ActiveFilters({ filtering: f, controls: c, what }: { filtering: Filtering; controls: Controls; /** "visits" or "clicks" */ what: string }) {
  if (f.active.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2.5">
        {f.active.map((a) => (
          <Link key={a.key} href={hrefWith(c.base, c.query, { [a.key]: undefined })} aria-label={`Remove filter ${a.label}`}
            className="relative inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#FFD3C7] bg-[#FFF1ED] px-3.5 text-[13px] font-semibold before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] hover:brightness-95">
            {a.label} <X size={13} aria-hidden />
          </Link>
        ))}
        <Link href={hrefWith(c.base, c.query, { src: undefined, country: undefined, city: undefined, device: undefined, browser: undefined, os: undefined })} className="inline-flex min-h-11 items-center px-1 text-[13px] font-semibold text-accent hover:underline">Clear all</Link>
      </div>
      <p className="text-xs text-muted">Showing {f.shown.toLocaleString("en-US")} of {f.of.toLocaleString("en-US")} {what} in this period.</p>
    </div>
  );
}
