"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, Plus, X } from "lucide-react";
import { createForm } from "@/app/dashboard/forms/actions";
import { templateIcon } from "@/components/forms/icons";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { slugify, slugProblem, TEMPLATES, templateByKey } from "@/lib/forms";
import { cx } from "@/lib/utils";

const bar = "block h-[5px] rounded-sm bg-ink";
const lab = "block h-[3px] w-6 rounded-sm bg-[#D5D7DA]";
const field = "block h-[18px] w-full rounded-[5px] border border-line bg-surface";
const go = "block h-[14px] w-[34px] rounded-[5px] bg-accent";

/** The small drawing on each template card (Figma G5): what the form looks like, in a few bars. */
function Preview({ k }: { k: string }) {
  return (
    <span className="flex h-[112px] w-full flex-col gap-1.5 rounded-xl bg-app px-3.5 py-3">
      {k === "contact" && <><i className={cx(bar, "w-16")} /><i className={lab} /><i className={field} /><i className={lab} /><i className={field} /><i className={lab} /><i className={cx(field, "h-[26px]")} /></>}
      {k === "waitlist" && <><i className={cx(bar, "w-14")} /><i className="block h-[3px] w-[110px] rounded-sm bg-[#D5D7DA]" /><span className="mt-1 flex items-center gap-2"><i className={cx(field, "flex-1")} /><i className="block h-[18px] w-10 rounded-[5px] bg-accent" /></span></>}
      {k === "order" && <><i className={cx(bar, "w-16")} /><i className={field} /><span className="flex gap-2"><i className={field} /><i className={field} /></span><i className={cx(go, "mt-0.5")} /></>}
      {k === "booking" && <><i className={cx(bar, "w-16")} /><span className="flex gap-2"><i className={cx(field, "flex-[1.4]")} /><i className={cx(field, "flex-1")} /></span><i className={field} /><i className={cx(go, "mt-0.5")} /></>}
      {k === "feedback" && <><i className={cx(bar, "w-14")} /><span className="flex gap-1 text-[13px] leading-none text-[#D97F14]">★★★★<span className="text-[#D5D7DA]">★</span></span>
        <span className="flex items-center gap-1.5"><i className="block h-2.5 w-2.5 rounded-full border border-ink" /><i className="block h-[3px] w-14 rounded-sm bg-[#D5D7DA]" /></span>
        <span className="flex items-center gap-1.5"><i className="block h-2.5 w-2.5 rounded-full border border-[#D5D7DA]" /><i className="block h-[3px] w-14 rounded-sm bg-[#D5D7DA]" /></span><i className={cx(go, "mt-0.5")} /></>}
      {k === "blank" && <span className="grid h-full place-items-center text-muted"><Plus size={22} strokeWidth={1.5} /></span>}
    </span>
  );
}

/**
 * Make a form in two steps (Figma G5 pick a start, G5b name it): a window over the Forms list on a computer, a sheet from the bottom on a phone.
 * `back` is where Cancel and the X go.
 */
export function NewForm({ back = "/dashboard/forms", start, demo }: { back?: string; start?: string; demo?: boolean }) {
  const router = useRouter();
  const [key, setKey] = useState<string>(start && TEMPLATES.some((t) => t.key === start) ? start : "contact");
  const [step, setStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const t = templateByKey(key);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") router.push(back); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [router, back]);

  const next = () => { setTitle(t.title); setSlug(slugify(t.title)); setSlugTouched(false); setStep(2); };
  const Icon = templateIcon(key);
  const closeBtn = <Link href={back} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-app hover:bg-subtle"><X size={16} /></Link>;
  const free = !slugProblem(slug);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label={step === 1 ? "Start a new form" : "Name your form"}>
      <Link href={back} aria-label="Close" className="absolute inset-0 bg-ink/35" />
      <div className={cx("relative flex max-h-[calc(100dvh-24px)] w-full flex-col gap-3.5 overflow-y-auto rounded-t-3xl bg-surface px-4 pb-6 pt-2 shadow-[0_14px_40px_rgba(0,0,0,0.16)] md:gap-5 md:rounded-[22px] md:p-7 md:px-8",
        step === 1 ? "md:max-w-[900px]" : "md:max-w-[620px] md:px-7")}>
        <div className="flex justify-center md:hidden"><span className="h-1 w-10 rounded-full bg-[#D5D7DA]" /></div>
        {step === 1 ? (
          <>
            <div className="flex items-start gap-3 md:items-start">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-bold leading-[26px] md:text-2xl md:leading-[31px]">Start a new form</h2>
                <p className="mt-0.5 text-[13px] leading-4 text-muted md:mt-1 md:text-sm md:leading-[17px]"><span className="md:hidden">Pick a start. Change anything later.</span><span className="hidden md:inline">Pick a starting point. You can change every question later.</span></p>
              </div>
              {closeBtn}
            </div>
            <div role="radiogroup" aria-label="Templates" className="flex flex-col gap-2 md:grid md:grid-cols-3 md:gap-4">
              {TEMPLATES.map((x) => {
                const on = key === x.key;
                const I = templateIcon(x.key);
                return (
                  <button key={x.key} type="button" role="radio" aria-checked={on} onClick={() => setKey(x.key)}
                    className={cx("flex items-center gap-3 rounded-[14px] border bg-surface px-3 py-2.5 text-left md:flex-col md:items-stretch md:gap-3 md:rounded-2xl md:px-3 md:pb-4 md:pt-3", on ? "border-2 border-ink" : "border-line hover:border-[#D5D7DA]")}>
                    <span className="hidden md:block"><Preview k={x.key} /></span>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent md:hidden"><I size={18} strokeWidth={1.5} /></span>
                    <span className="min-w-0 flex-1 md:px-1 md:pt-1">
                      <span className="flex items-center justify-between">
                        <span className="text-[14.5px] font-semibold leading-[18px] md:text-[15px]">{x.name}</span>
                        <span className={cx("hidden h-5 w-5 shrink-0 place-items-center rounded-full bg-ink md:grid", !on && "md:hidden")}><i className="block h-2 w-2 rounded-full bg-white" /></span>
                      </span>
                      <span className="mt-[3px] block text-xs leading-[15px] text-muted md:text-[13px] md:leading-[15px]">{x.blurb}</span>
                    </span>
                    <span className={cx("grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink md:hidden", !on && "hidden")}><i className="block h-2 w-2 rounded-full bg-white" /></span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-2.5">
              <p className="hidden flex-1 text-[12.5px] text-muted md:block">Not sure? Start with Contact. It is the easiest.</p>
              <Link href={back} className="hit hidden h-[43px] items-center justify-center rounded-[11px] border border-line bg-surface px-[18px] text-sm font-semibold hover:bg-app md:inline-flex">Cancel</Link>
              <button type="button" onClick={next} className="hit inline-flex h-[42px] items-center justify-center gap-[7px] rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95">Next: name your form <ChevronRight size={16} /></button>
            </div>
          </>
        ) : (
          <form action={demo ? undefined : createForm} onSubmit={(e) => { if (demo) { e.preventDefault(); router.push(back); } }} className="flex flex-col gap-3.5 md:gap-[18px]">
            <input type="hidden" name="template" value={t.key} />
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-bold leading-[26px] md:text-2xl md:leading-[31px]">Name your form</h2>
                <p className="mt-0.5 text-[13px] leading-4 text-muted md:mt-1 md:text-sm md:leading-[17px]"><span className="md:hidden">People see this at the top.</span><span className="hidden md:inline">People see this name at the top of the form.</span></p>
              </div>
              {closeBtn}
            </div>
            <div className="flex items-center gap-3 rounded-[14px] bg-app px-3 py-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accent-soft text-accent md:h-10 md:w-10 md:rounded-xl"><Icon size={18} strokeWidth={1.5} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold leading-4">Starting from {t.name}</span>
                <span className="mt-px block text-xs leading-[15px] text-muted md:text-[12.5px]"><span className="md:hidden">{cap(t.includes)}</span><span className="hidden md:inline">{t.questions.length} {t.questions.length === 1 ? "question" : "questions"}: {t.includes}</span></span>
              </span>
              <button type="button" onClick={() => setStep(1)} className="hit text-[13px] font-semibold text-accent md:inline-flex md:h-9 md:items-center md:rounded-[11px] md:border md:border-line md:bg-surface md:px-3.5 md:text-ink md:hover:bg-app">Change</button>
            </div>
            <label className="block">
              <span className="mb-2 block text-[13px] font-semibold leading-4">Form name</span>
              <input name="title" value={title} maxLength={80} autoFocus required onChange={(e) => { setTitle(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }}
                className="h-[42px] w-full rounded-xl border-[1.5px] border-ink bg-surface px-3.5 text-sm" />
            </label>
            <label className="block">
              <span className="mb-2 block text-[13px] font-semibold leading-4">Web address</span>
              <span className="flex h-[42px] items-center gap-2 rounded-xl border border-[#D5D7DA] bg-surface px-3.5 focus-within:border-ink">
                <span className="select-none text-sm text-[#717680]">rinkbio.com/f/</span>
                <input name="slug" value={slug} maxLength={40} onChange={(e) => { setSlug(slugify(e.target.value)); setSlugTouched(true); }} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                {free && slug && <span className="text-[12.5px] font-semibold text-ok-ink">Free</span>}
              </span>
            </label>
            <p className="hidden text-[12.5px] leading-[15px] text-muted md:block">Letters, numbers and dashes. You can change this later, but old links stop working.</p>
            <div className="flex flex-col-reverse gap-2.5 md:flex-row md:items-center md:justify-between">
              <button type="button" onClick={() => setStep(1)} className="hit hidden h-11 items-center justify-center gap-[7px] rounded-[11px] border border-line bg-surface px-[18px] text-sm font-semibold hover:bg-app md:inline-flex"><ArrowLeft size={18} /> Back</button>
              <SubmitButton className="hit inline-flex h-[42px] items-center justify-center gap-[7px] rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60" busy="Making it"><Check size={18} /> Create form</SubmitButton>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
