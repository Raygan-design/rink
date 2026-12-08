"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronRight, Copy, Sparkles, X } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { PLAN_KEY } from "@/components/auth/KeepPlan";
import { savePlanInterest } from "@/app/dashboard/settings/billing-actions";
import { useModal } from "@/components/useModal";
import { cx } from "@/lib/utils";

/**
 * Copies text, falling back to the old way when the clipboard is blocked
 * (some in-app browsers block it). True when it worked.
 */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* try the old way */ }
  try {
    const t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  } catch { return false; }
}

/** One optional next step: copy a link (and say where it goes) or open an app. */
export interface WelcomeStep { k: string; title: string; body: string; copy?: string; where?: string; href?: string }

/**
 * You are live (Figma E4): a modal over Home right after sign-up, so people
 * already see where they are. Their link with Copy, then three
 * optional ways to get the first visitors. Nothing is required: "Skip for now"
 * or ✕ closes it, and it becomes "Done" once they've done anything.
 * There is no Share button here (owner): Copy is enough, and Share lives on Home.
 */
export function WelcomeModal({ url, steps, savedPlan, skipped = 0 }: { url: string; steps: WelcomeStep[]; savedPlan?: string; /** links that could not be saved while the page was made */ skipped?: number }) {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<string | null>(savedPlan ?? null);
  const [note, setNote] = useState<{ k: string; text: string } | null>(null);
  useEffect(() => { setMounted(true); try {
      // the plan picked before sign-up is saved on the account now, then forgotten here
      const v = localStorage.getItem(PLAN_KEY);
      if (v) { const [plan, period] = v.split(":"); savePlanInterest(plan, period).then((r) => { if (!r.error) { setPicked(v); localStorage.removeItem(PLAN_KEY); } }).catch(() => {}); }
    } catch {}
  }, []);
  const box = useRef<HTMLDivElement>(null);
  useModal(open && mounted, box, () => close());
  const shown = url.replace(/^https?:\/\//, "");
  const mark = (k: string) => setDone((d) => new Set(d).add(k));
  // closing takes ?welcome=1 off the address, so a reload doesn't bring it back
  const close = () => { setOpen(false); router.replace(path, { scroll: false }); };

  if (!open || !mounted) return null;
  return createPortal(
    <div ref={box} tabIndex={-1} className="fixed inset-0 z-50 flex items-end justify-center font-sans text-ink outline-none sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Your page is live">
      <button type="button" aria-label="Close" onClick={close} className="absolute inset-0 bg-ink/40" />
      <div className="rise relative flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[520px] sm:rounded-3xl sm:p-7">
        <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-app hover:text-ink"><X size={20} /></button>

        <h2 className=" font-display text-[26px] font-bold leading-tight">Your page is live 🎉</h2>
        <p className="mt-1 text-sm text-muted">Share it so people can find you. Everything here is optional.</p>
        {skipped > 0 && <p role="status" className="mt-3 rounded-xl bg-[#FFF7E6] px-3.5 py-2.5 text-[13px] font-medium text-ink">{skipped === 1 ? "One of your links" : `${skipped} of your links`} could not be saved. Add {skipped === 1 ? "it" : "them"} again from your Page.</p>}

        {/* phone: the link on its own line, Copy full width under it; computer: one row */}
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[14px] bg-app p-2.5 sm:flex-nowrap sm:py-2 sm:pl-3.5 sm:pr-2">
          <a href={url} target="_blank" rel="noopener noreferrer" className="w-full min-w-0 truncate px-1 font-display text-[17px] font-bold hover:underline sm:w-auto sm:flex-1 sm:px-0">{shown}</a>
          <button type="button" onClick={async () => { if (await copyText(url)) mark("link"); }}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-white sm:flex-none">
            {done.has("link") ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}
          </button>
        </div>

        <a href="/dashboard/settings?plans=1" className="row-tap mt-5 flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-accent text-white"><Sparkles size={16} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{picked ? `Your ${picked.startsWith("pro") ? "Pro" : "Starter"} pick is saved` : "Choose your plan"}</span>
            <span className="block text-xs text-muted">You are on Free. {picked ? "Nothing was charged. We will email you when you can pay." : "Upgrade any time."}</span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-muted" />
        </a>

        <p className="mb-2 mt-5 text-[13px] font-semibold text-muted">Get your first visitors</p>
        <ul className="flex flex-col gap-2">
          {steps.map((s, i) => {
            const ticked = done.has(s.k);
            const inner = (
              <>
                <BrandTile k={s.k} size={32} radius={9} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{s.title}</span>
                  <span className="block text-xs text-muted">{note?.k === s.k ? <span className="text-ok-ink">{note.text}</span> : s.body}</span>
                </span>
                {ticked ? <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ok text-white"><Check size={14} strokeWidth={3} /></span> : <ChevronRight size={16} className="shrink-0 text-muted" />}
              </>
            );
            const cls = cx("row-tap flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left", ticked && "border-ok/40 bg-ok-soft/40");
            return (
              <li key={s.k} className="rise" style={{ animationDelay: `${120 + i * 70}ms` }}>
                {s.copy
                  ? <button type="button" className={cls} onClick={async () => { if (await copyText(s.copy!)) { mark(s.k); setNote({ k: s.k, text: `Copied. ${s.where ?? ""}`.trim() }); } }}>{inner}</button>
                  : <a href={s.href} target="_blank" rel="noopener noreferrer" className={cls} onClick={() => mark(s.k)}>{inner}</a>}
              </li>
            );
          })}
        </ul>

        <div className="mt-5 flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center">
          <p className="text-center text-xs text-muted sm:flex-1 sm:text-left">You can do these later from Home.</p>
          <button type="button" onClick={close} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Skip for now</button>
          {done.size > 0 && <button type="button" onClick={close} className="min-h-11 rounded-xl bg-ink px-5 text-sm font-semibold text-white">Done</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
