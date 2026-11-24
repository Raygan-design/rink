"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Sparkles, X } from "lucide-react";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { INSTAGRAM_GRADIENT } from "@/components/BrandIcon";
import { cx } from "@/lib/utils";

export interface SetupStep {
  key: string; done: boolean; title: string; body: string;
  action: { kind: "link"; label: string; href: string } | { kind: "copy"; label: string; text: string };
}

/** The "hide the setup checklist" choice lives in this browser; Settings has a button to bring it back. */
export const HIDE_SETUP_KEY = "rink-hide-setup";
const HIDE_TIP_KEY = "rink-hide-tip";

function useHidden(key: string) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { if (localStorage.getItem(key) === "1") setHidden(true); } catch { /* storage blocked */ } }, [key]);
  const set = (v: boolean) => {
    setHidden(v);
    try { if (v) localStorage.setItem(key, "1"); else localStorage.removeItem(key); } catch { /* storage blocked */ }
  };
  return [hidden, set] as const;
}

/** "Get set up" (Figma D1 · Home · First time): four small steps, with a Hide button and an Undo. */
export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const [hidden, setHidden] = useHidden(HIDE_SETUP_KEY);
  const [toast, setToast] = useState(false);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(false), 7000); return () => clearTimeout(t); }, [toast]);
  const done = steps.filter((s) => s.done).length;

  return (
    <>
      {!hidden && (
        <section aria-label="Get set up" className="flex flex-col gap-3.5 overflow-clip rounded-[20px] border border-line bg-surface p-4 md:p-[18px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold leading-tight">Get set up</h2>
              <p className="mt-[3px] text-[13px] text-muted"><span className="hidden md:inline">Four small steps. About five minutes in all.</span><span className="md:hidden">{done} of {steps.length} done</span></p>
            </div>
            <div className="order-3 flex w-full items-center gap-2.5 md:order-none md:w-auto">
              <span className="hidden whitespace-nowrap text-xs font-semibold text-muted md:inline">{done} of {steps.length} done</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-[3px] bg-subtle md:w-40 md:flex-none"><div className="h-full rounded-[3px] bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
            </div>
            <button type="button" onClick={() => { setHidden(true); setToast(true); }}
              className="hit inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-app hover:text-ink">
              Hide <X size={12} />
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {steps.map((s) => (
              <div key={s.key} className={cx("flex items-start gap-3 rounded-[14px] border p-3.5", s.done ? "border-[#A6F4C5] bg-ok-soft" : "border-line bg-app")}>
                {s.done
                  ? <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ok text-white"><Check size={14} strokeWidth={3} /></span>
                  : <span className="size-6 shrink-0 rounded-full border border-[#D0D5DD] bg-surface" />}
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">{s.title}</p>
                  <p className={cx("mt-[3px] text-xs leading-4", s.done ? "text-ok-ink" : "text-muted")}>{s.body}</p>
                  {!s.done && (s.action.kind === "link"
                    ? <Link href={s.action.href} className="hit mt-1 inline-flex items-center gap-1 pt-1 text-xs font-semibold text-accent hover:underline">{s.action.label} <ArrowRight size={12} /></Link>
                    : <CopyBtn text={s.action.text} icon={false} done="Copied" className="hit mt-1 inline-flex items-center gap-1 pt-1 text-xs font-semibold text-accent hover:underline"><Copy size={12} /> {s.action.label}</CopyBtn>)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {toast && (
        <div role="status" className="fixed inset-x-0 bottom-40 z-[70] flex justify-center px-4 md:bottom-6">
          <div className="flex items-center gap-3 rounded-[14px] bg-ink py-3 pl-4 pr-2 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(20,19,15,0.25)]">
            <Check size={16} strokeWidth={3} className="shrink-0 text-[#7CE3A9]" /> Setup checklist hidden. You can bring it back in Settings.
            <button type="button" onClick={() => { setHidden(false); setToast(false); }} className="hit rounded-lg px-2 py-1 font-semibold text-[#FFB4A3] hover:bg-white/10">Undo</button>
            <button type="button" onClick={() => setToast(false)} aria-label="Close message" className="hit grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"><X size={15} /></button>
          </div>
        </div>
      )}
    </>
  );
}

/** The dark "Start here" tip for a first-time Home. The little × hides it in this browser. */
export function FirstTip({ igUrl }: { igUrl: string }) {
  const [hidden, setHidden] = useHidden(HIDE_TIP_KEY);
  if (hidden) return null;
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-[20px] bg-ink p-5 text-white md:col-span-2 lg:col-span-1 lg:h-[276px]">
      <div className="flex items-center gap-1.5">
        <Sparkles size={14} className="text-accent" />
        <p className="text-xs font-semibold text-accent">Start here</p>
        <button type="button" onClick={() => setHidden(true)} aria-label="Hide this tip" className="hit ml-auto grid size-[26px] place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><X size={12} /></button>
      </div>
      <p className="font-display text-xl font-bold leading-[26px]">Put your link in your Instagram bio</p>
      <p className="text-[12.5px] leading-[18px] text-[#D5D7DA]">It takes 30 seconds, and most people get their first visit the same day.</p>
      <div className="flex flex-wrap gap-2">
        {([["Instagram", "#E1306C"], ["TikTok", "#25F4EE"], ["WhatsApp", "#25D366"]] as const).map(([n, c]) => (
          <span key={n} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 py-[5px] pl-2 pr-2.5 text-xs font-semibold"><i className="block size-2 rounded-full" style={{ background: n === "Instagram" ? INSTAGRAM_GRADIENT : c }} />{n}</span>
        ))}
      </div>
      <CopyBtn text={igUrl} label="Copy my Instagram link" className="hit mt-auto inline-flex h-11 items-center justify-center gap-[7px] rounded-[10px] bg-accent px-3.5 text-[13px] font-semibold text-white hover:brightness-95 md:h-[38px] [&_svg]:text-white" />
    </section>
  );
}
