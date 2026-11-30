"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, FilePlus2, Mail, MessageSquare, ShoppingBag, Star, Users } from "lucide-react";
import { createForm } from "@/app/dashboard/forms/actions";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { slugify, TEMPLATES, templateByKey } from "@/lib/forms";

const ICON: Record<string, React.ComponentType<{ size?: number }>> = {
  contact: Mail, waitlist: Users, order: ShoppingBag, booking: CalendarDays, feedback: Star, blank: FilePlus2,
};

/** Make a form in two steps (Figma G5 pick a template, G5b name it). */
export function NewForm({ back = "/dashboard/forms" }: { back?: string }) {
  const [key, setKey] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const t = key ? templateByKey(key) : null;

  if (!t) {
    return (
      <div className="mx-auto flex max-w-[880px] flex-col gap-5">
        <div>
          <h2 className="font-display text-[22px] font-bold">Pick a template</h2>
          <p className="mt-1 text-sm text-muted">You can change every question after.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TEMPLATES.map((x) => {
            const Icon = ICON[x.key] ?? MessageSquare;
            return (
              <button key={x.key} type="button" onClick={() => { setKey(x.key); setTitle(x.title); setSlug(slugify(x.title)); setSlugTouched(false); }}
                className="flex min-h-[132px] flex-col items-start gap-3 rounded-[20px] border border-line bg-surface p-5 text-left transition hover:border-[#D5D7DA] hover:shadow-[0_4px_14px_rgba(24,29,39,0.06)] focus-visible:border-ink">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent"><Icon size={19} /></span>
                <span>
                  <span className="block text-[15px] font-semibold">{x.name}</span>
                  <span className="mt-0.5 block text-[13px] leading-[18px] text-muted">{x.blurb}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <form action={createForm} className="mx-auto flex max-w-[560px] flex-col gap-5 rounded-[20px] border border-line bg-surface p-6 md:p-7">
      <input type="hidden" name="template" value={t.key} />
      <button type="button" onClick={() => setKey(null)} className="-ml-1 inline-flex w-fit items-center gap-1.5 rounded-lg px-1 py-1 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft size={15} /> {t.name} template</button>
      <div>
        <h2 className="font-display text-[22px] font-bold">Name your form</h2>
        <p className="mt-1 text-sm text-muted">People see the name at the top. You can change it later.</p>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold">Form name</span>
        <input name="title" value={title} maxLength={80} autoFocus required onChange={(e) => { setTitle(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }}
          className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm focus:border-ink" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold">Link</span>
        <span className="flex items-center rounded-xl border border-line bg-surface focus-within:border-ink">
          <span className="select-none pl-3.5 text-sm text-muted">rinkbio.com/f/</span>
          <input name="slug" value={slug} maxLength={40} onChange={(e) => { setSlug(slugify(e.target.value)); setSlugTouched(true); }} className="min-w-0 flex-1 bg-transparent py-3 pr-3.5 text-sm outline-none" />
        </span>
        <span className="mt-1 block text-xs text-muted">If someone already has that name, we add a few letters.</span>
      </label>
      <div className="flex items-center justify-end gap-2.5">
        <Link href={back} className="inline-flex h-11 items-center rounded-[11px] border border-line px-5 text-sm font-semibold hover:bg-app">Cancel</Link>
        <SubmitButton className="inline-flex h-11 items-center rounded-[11px] bg-accent px-5 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60" busy="Making it">Make the form</SubmitButton>
      </div>
    </form>
  );
}
