"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { createBioLink } from "@/app/dashboard/actions";
import { PlaceTile } from "@/components/BrandIcon";
import { cx } from "@/lib/utils";

/**
 * "Add a place" on Where you share: pick where the link goes, optionally name
 * it, and it gets its own tagged link. Styled like Figma's "Add to your page"
 * sheet (B4): a white rounded box, big title, a grid of brand tiles.
 */
export function AddPlaceButton({ platforms, disabled, plansHref, demo }: { platforms: { key: string; label: string; abbr: string; color: string }[]; disabled?: boolean; plansHref: string; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(platforms[0]?.key ?? "instagram");
  const look = "inline-flex h-8 w-fit shrink-0 items-center gap-1.5 rounded-[10px] bg-accent px-3 text-[13px] font-semibold text-white hover:brightness-95";
  // every place on the plan is used: the button looks the same (as in Figma) and opens the plans
  if (disabled) return <Link href={plansHref} className={look} title="Every place on your plan is used. See bigger plans."><Plus size={15} strokeWidth={2.4} /> Add a place</Link>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={look}>
        <Plus size={15} strokeWidth={2.4} /> Add a place
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-end md:place-items-center" role="dialog" aria-modal="true" aria-label="Add a place">
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/35" />
          <form action={demo ? undefined : createBioLink} onSubmit={() => setOpen(false)}
            className="relative w-full space-y-5 rounded-t-[22px] bg-surface p-6 shadow-2xl md:max-w-[560px] md:rounded-[22px]">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <h2 className="font-display text-[22px] font-bold">Add a place</h2>
                <p className="mt-0.5 text-[13px] text-muted">It gets its own link, so you can see what it brings.</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="rounded-[10px] bg-app p-2 hover:bg-subtle"><X size={16} /></button>
            </div>
            <fieldset>
              <legend className="mb-2.5 text-[13px] font-semibold">Where will you put it?</legend>
              <input type="hidden" name="platform" value={pick} />
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {platforms.map((p) => (
                  <button key={p.key} type="button" onClick={() => setPick(p.key)} aria-pressed={pick === p.key}
                    className={cx("flex flex-col items-center gap-1.5 rounded-xl border px-1.5 py-3 text-center text-[11px] font-medium", pick === p.key ? "border-ink bg-app" : "border-line bg-surface hover:bg-app")}>
                    <PlaceTile k={p.key} size={28} abbr={p.abbr} color={p.color} />
                    <span className="leading-tight">{p.label}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold">Name <span className="font-normal text-muted">(optional)</span></span>
              <input name="label" maxLength={40} placeholder={platforms.find((p) => p.key === pick)?.label}
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm placeholder:text-[#A3A198] focus:border-ink" />
            </label>
            <button type={demo ? "button" : "submit"} className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-accent text-sm font-semibold text-white hover:brightness-95">
              <Plus size={16} strokeWidth={2.4} /> Add place
            </button>
          </form>
        </div>
      )}
    </>
  );
}
