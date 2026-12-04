"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { createInvoice, currentInvoiceLayout } from "@/app/dashboard/invoices/actions";
import { SubmitButton } from "@/components/forms/SubmitButton";
import type { InvoiceLayout } from "@/lib/invoices";
import { cx } from "@/lib/utils";

const line = "block h-[3px] rounded-sm bg-[#D5D7DA]";
const OPTIONS: { value: InvoiceLayout; name: string; blurb: string }[] = [
  { value: "band", name: "Band", blurb: "Your details in a band on top, then the bill below." },
  { value: "side", name: "Side panel", blurb: "Your details in a column beside the bill." },
];

/** The small drawing on each template card (Figma F25): the real layout, in a few bars. */
function Preview({ layout }: { layout: InvoiceLayout }) {
  return (
    <span className="flex h-[150px] w-full items-center justify-center rounded-xl bg-app px-4 py-3 md:h-[200px]">
      {layout === "band" ? (
        <span className="flex h-full w-[150px] flex-col overflow-hidden rounded-lg bg-surface shadow-[0_4px_14px_rgba(0,0,0,0.1)] md:w-[200px]">
          <span className="flex items-center gap-1.5 bg-accent px-2.5 py-2 text-white">
            <span className="grid h-4 w-4 place-items-center rounded-full bg-white text-[8px] font-bold text-accent">Z</span>
            <span className="flex-1 text-[8px] font-bold">Zuri Bloom</span>
            <span className="text-[7px] font-semibold">INV-0011</span>
          </span>
          <span className="flex flex-1 flex-col gap-1.5 p-2.5">
            <i className={cx(line, "w-1/3 bg-ink/70")} /><i className={cx(line, "w-full")} /><i className={cx(line, "w-full")} /><i className={cx(line, "w-4/5")} />
            <span className="mt-auto flex items-baseline justify-between border-t border-line pt-1.5"><i className={cx(line, "w-8")} /><b className="font-display text-[11px]">GH₵600</b></span>
          </span>
        </span>
      ) : (
        <span className="flex h-full w-[190px] overflow-hidden rounded-lg bg-surface shadow-[0_4px_14px_rgba(0,0,0,0.1)] md:w-[250px]">
          <span className="flex w-[38%] flex-col gap-1.5 bg-accent p-2.5 text-white">
            <span className="grid h-4 w-4 place-items-center rounded-full bg-white text-[8px] font-bold text-accent">Z</span>
            <span className="text-[8px] font-bold">Zuri Bloom</span>
            <i className="mt-1 block h-px bg-white/30" />
            <span className="text-[6px] font-semibold opacity-80">INVOICE</span>
            <span className="text-[8px] font-bold">INV-0011</span>
            <i className="block h-[3px] w-4/5 rounded-sm bg-white/40" /><i className="block h-[3px] w-3/5 rounded-sm bg-white/40" />
          </span>
          <span className="flex flex-1 flex-col gap-1.5 p-2.5">
            <span className="flex items-baseline justify-between"><span className="text-[7px] font-semibold">Zenith Media</span><b className="font-display text-[11px]">GH₵600</b></span>
            <i className={cx(line, "w-full")} /><i className={cx(line, "w-full")} /><i className={cx(line, "w-4/5")} />
            <i className="mt-auto block h-3 w-12 rounded-[5px] bg-accent" />
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * "Choose a template" (Figma F25): comes up first when someone starts an invoice. A window on a computer, a sheet from the bottom on a phone.
 * Picking sets the layout the invoice is drawn in (the look, colour, logo and font are then chosen in the editor's Look step).
 */
function Chooser({ clientId, demo, onClose }: { clientId?: string; demo?: boolean; onClose: () => void }) {
  const [layout, setLayout] = useState<InvoiceLayout>("band");
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  // start on the one they used last
  useEffect(() => {
    if (demo) return;
    let live = true;
    currentInvoiceLayout().then((l) => { if (live) setLayout(l); }).catch(() => {});
    return () => { live = false; };
  }, [demo]);

  const closeBtn = <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-app hover:bg-subtle"><X size={16} /></button>;
  const go = "hit inline-flex h-[42px] items-center justify-center rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95 disabled:opacity-70";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label="Choose a template">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default bg-ink/35" />
      <form action={demo ? undefined : createInvoice} onSubmit={(e) => { if (demo) e.preventDefault(); }}
        className="relative flex max-h-[calc(100dvh-24px)] w-full flex-col gap-3.5 overflow-y-auto rounded-t-3xl bg-surface px-4 pb-6 pt-2 shadow-[0_14px_40px_rgba(0,0,0,0.16)] md:max-w-[820px] md:gap-5 md:rounded-[22px] md:p-7 md:px-8">
        <input type="hidden" name="layout" value={layout} />
        {clientId && <input type="hidden" name="client_id" value={clientId} />}
        <div className="flex justify-center md:hidden"><span className="h-1 w-10 rounded-full bg-[#D5D7DA]" /></div>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold leading-[26px] md:text-2xl md:leading-[31px]">Choose a template</h2>
            <p className="mt-0.5 text-[13px] leading-4 text-muted md:mt-1 md:text-sm md:leading-[17px]"><span className="md:hidden">Pick a layout. Change it any time.</span><span className="hidden md:inline">Pick how your invoice is laid out. You can change the look, or switch template, any time.</span></p>
          </div>
          {closeBtn}
        </div>
        <div role="radiogroup" aria-label="Templates" className="grid gap-3 md:grid-cols-2 md:gap-4">
          {OPTIONS.map((o) => {
            const on = layout === o.value;
            return (
              <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => setLayout(o.value)}
                className={cx("flex flex-col gap-3 rounded-2xl border bg-surface px-3 pb-4 pt-3 text-left", on ? "border-2 border-ink" : "border-line hover:border-[#D5D7DA]")}>
                <Preview layout={o.value} />
                <span className="min-w-0 px-1">
                  <span className="flex items-center justify-between">
                    <span className="text-[15px] font-semibold leading-[18px]">{o.name}</span>
                    <span className={cx("grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink", !on && "hidden")}><i className="block h-2 w-2 rounded-full bg-white" /></span>
                  </span>
                  <span className="mt-[3px] block text-[12.5px] leading-[16px] text-muted">{o.blurb}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-2.5">
          <p className="hidden flex-1 text-[12.5px] text-muted md:block">Not sure? Start with any and switch later</p>
          <button type="button" onClick={onClose} className="hit hidden h-[43px] items-center justify-center rounded-[11px] border border-line bg-surface px-[18px] text-sm font-semibold hover:bg-app md:inline-flex">Cancel</button>
          {demo
            ? <Link href="/demo/dash/invoices/inv13/edit" className={go}>Use this template</Link>
            : <SubmitButton busy="Making it" className={go}>Use this template</SubmitButton>}
        </div>
      </form>
    </div>
  );
}

/** The "New invoice" button: opens the template window first. */
export function NewInvoiceChooser({ demo, clientId, label = "New invoice", className, buttonClass }: { demo?: boolean; clientId?: string; label?: string; className?: string; buttonClass: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className?.includes("w-full") ? "w-full" : undefined}>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass}><Plus size={16} /> {label}</button>
      {open && <Chooser clientId={clientId} demo={demo} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** A menu item or any custom trigger: same window, opened from outside. */
export function TemplateWindow({ clientId, demo, onClose }: { clientId?: string; demo?: boolean; onClose: () => void }) {
  return <Chooser clientId={clientId} demo={demo} onClose={onClose} />;
}
