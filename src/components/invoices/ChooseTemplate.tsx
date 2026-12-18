"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Plus, Trash2, X } from "lucide-react";
import { createInvoice, deleteTemplate, invoiceStartOptions, makeTemplateDefault, renameTemplate, type TemplateChoice } from "@/app/dashboard/invoices/actions";
import { SubmitButton } from "@/components/forms/SubmitButton";
import type { InvoiceLayout } from "@/lib/invoices";
import { cx, revealOnOpen } from "@/lib/utils";
import { useModal } from "@/components/useModal";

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
 * Picking a layout (or one of your saved templates) gives the invoice its own copy of that look; the editor's Look step then changes only that invoice.
 */
function Chooser({ clientId, demo, onClose }: { clientId?: string; demo?: boolean; onClose: () => void }) {
  // "band", "side", or "t:<id>" for one of the owner's saved templates
  const [layout, setLayout] = useState<string>("band");
  // one key per opening of this window: a double click on "Use this template" makes one invoice, not two
  const [idem] = useState(() => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(36).slice(2) + Date.now().toString(36)));
  const [saved, setSaved] = useState<TemplateChoice[]>(demo ? [{ id: "d1", name: "Photo shoot", isDefault: true, summary: "Quote, Hours · Band, Bold" }, { id: "d2", name: "Wedding quotes", isDefault: false, summary: "Quote, Deposit · Side panel, Clean" }] : []);
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; v: string } | null>(null);
  const [asking, setAsking] = useState<{ id: string; name: string } | null>(null); // the "Delete this template?" window
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState("");
  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>, after: () => void) => {
    setProblem("");
    if (demo) { after(); return; }
    const r = await fn();
    if (r.ok) after(); else setProblem(r.error ?? "We couldn’t do that. Try again in a moment.");
  };
  const box = useRef<HTMLDivElement>(null);
  useModal(true, box, onClose);
  // start on the one they used last
  useEffect(() => {
    if (demo) return;
    let live = true;
    invoiceStartOptions().then((o) => { if (live) { setLayout(o.choice); setSaved(o.templates); } }).catch(() => {});
    return () => { live = false; };
  }, [demo]);

  const closeBtn = <button type="button" onClick={onClose} aria-label="Close" className="hit grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-app hover:bg-subtle"><X size={16} /></button>;
  const go = "hit inline-flex h-[42px] items-center justify-center rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95 disabled:opacity-70";

  return (
    <div ref={box} className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label="Choose a template">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default bg-ink/35" />
      <form action={demo ? undefined : createInvoice} onSubmit={(e) => { if (demo) e.preventDefault(); }}
        className="relative flex max-h-[calc(100dvh-24px)] w-full flex-col gap-3.5 overflow-y-auto overscroll-contain [&>*]:shrink-0 rounded-t-3xl bg-surface px-4 pb-6 pt-2 shadow-[0_14px_40px_rgba(0,0,0,0.16)] md:max-w-[820px] md:gap-5 md:rounded-[22px] md:p-7 md:px-8">
        <input type="hidden" name="layout" value={layout} />
        <input type="hidden" name="idem" value={idem} />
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
        {saved.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <p className="flex items-baseline justify-between text-[13px] font-semibold">Your templates<span className="text-[12.5px] font-normal text-muted">Saved from the editor</span></p>
            {saved.map((t) => {
              const on = layout === `t:${t.id}`;
              return (
                <div key={t.id} className={cx("relative flex items-center gap-3 rounded-[14px] border bg-surface px-3.5 py-3", on ? "border-2 border-ink" : "border-2 border-line")}>
                  <button type="button" role="radio" aria-checked={on} onClick={() => setLayout(`t:${t.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="block h-[34px] w-11 shrink-0 overflow-hidden rounded-md bg-app"><i className="block h-2.5 bg-accent" /></span>
                    <span className="min-w-0 flex-1">
                      {renaming?.id === t.id ? (
                        <input autoFocus value={renaming.v} maxLength={40} onChange={(e) => setRenaming({ id: t.id, v: e.target.value })} onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const v = renaming.v; run(() => renameTemplate(t.id, v), () => { setSaved((l) => l.map((x) => (x.id === t.id ? { ...x, name: v.trim() || x.name } : x))); setRenaming(null); }); } if (e.key === "Escape") setRenaming(null); }}
                          className="w-full rounded-lg border border-[#d5d7da] px-2 py-1 text-sm font-semibold outline-none focus:border-ink" aria-label="Template name" />
                      ) : (
                        <span className="flex items-center gap-2"><span className="truncate text-sm font-semibold">{t.name}</span>{t.isDefault && <span className="shrink-0 rounded-full bg-app px-2 py-0.5 text-[11.5px] font-semibold text-muted">Default</span>}</span>
                      )}
                      <span className="block text-[12.5px] text-muted max-md:line-clamp-2 md:truncate">{t.summary}</span>
                    </span>
                  </button>
                  <button type="button" aria-label={`Actions for ${t.name}`} aria-expanded={menu === t.id} onClick={() => { setMenu(menu === t.id ? null : t.id); }} className="hit grid h-8 w-8 shrink-0 place-items-center rounded-lg text-lg font-bold text-muted hover:bg-app">⋯</button>
                  <span className={cx("grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-2", on ? "border-ink" : "border-[#d5d7da]")}>{on && <i className="block h-2 w-2 rounded-full bg-ink" />}</span>
                  {menu === t.id && (
                    <>
                      <button type="button" aria-label="Close menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(null)} />
                      <div role="menu" ref={revealOnOpen} className="scroll-mb-5 absolute right-10 top-[calc(100%-6px)] z-20 flex min-w-[170px] flex-col rounded-xl border border-line bg-surface p-1.5 shadow-[0_8px_20px_-4px_rgba(20,19,15,0.16)]">
                        <button role="menuitem" type="button" className="rounded-lg px-3 py-2 text-left text-[13px] max-md:min-h-11 font-medium hover:bg-subtle" onClick={() => { setMenu(null); setRenaming({ id: t.id, v: t.name }); }}>Rename</button>
                        <button role="menuitem" type="button" className="rounded-lg px-3 py-2 text-left text-[13px] max-md:min-h-11 font-medium hover:bg-subtle" onClick={() => run(() => makeTemplateDefault(t.isDefault ? null : t.id), () => { setSaved((l) => l.map((x) => ({ ...x, isDefault: t.isDefault ? false : x.id === t.id }))); setMenu(null); })}>{t.isDefault ? "Not the default" : "Make default"}</button>
                        <button role="menuitem" type="button" className="rounded-lg px-3 py-2 text-left text-[13px] max-md:min-h-11 font-medium text-danger hover:bg-subtle" onClick={() => { setMenu(null); setProblem(""); setAsking({ id: t.id, name: t.name }); }}>Delete</button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
            {problem && <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-[13px] text-danger">{problem}</p>}
          </div>
        )}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-2.5">
          <p className="hidden flex-1 text-[12.5px] text-muted md:block">Not sure? Start with any and switch later</p>
          <button type="button" onClick={onClose} className="hit hidden h-[43px] items-center justify-center rounded-[11px] border border-line bg-surface px-[18px] text-sm font-semibold hover:bg-app md:inline-flex">Cancel</button>
          {demo
            ? <Link href="/demo/dash/invoices/inv13/edit" className={go}>Use this template</Link>
            : <SubmitButton busy="Making it" className={go}>Use this template</SubmitButton>}
        </div>
      </form>
      {asking && (
        <div className="fixed inset-0 z-[60] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-label="Delete template"
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setAsking(null); } }}>
          <button type="button" aria-label="Close" tabIndex={-1} onClick={() => setAsking(null)} className="absolute inset-0 cursor-default bg-ink/45" />
          <div className="relative flex w-full max-w-[440px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3F2] text-danger"><Trash2 size={20} /></span>
            <div>
              <h2 className="font-display text-[22px] font-bold">Delete “{asking.name}”?</h2>
              <p className="mt-1.5 text-sm text-muted">Invoices you already made from it keep their look. This can’t be undone.</p>
            </div>
            {problem && <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-[13px] text-danger">{problem}</p>}
            <div className="flex justify-end gap-2.5">
              <button type="button" autoFocus onClick={() => setAsking(null)} className="inline-flex h-11 items-center rounded-[11px] border border-line px-5 text-sm font-semibold hover:bg-app">Keep</button>
              <button type="button" disabled={deleting} onClick={async () => {
                const t = asking; setDeleting(true);
                await run(() => deleteTemplate(t.id), () => { setSaved((l) => l.filter((x) => x.id !== t.id)); if (layout === `t:${t.id}`) setLayout("band"); setAsking(null); });
                setDeleting(false);
              }} className="inline-flex h-11 items-center rounded-[11px] bg-danger px-5 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-70">{deleting ? "Deleting…" : "Delete"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The "New invoice" button: opens the template window first. */
export function NewInvoiceChooser({ demo, clientId, label = "New invoice", className, buttonClass }: { demo?: boolean; clientId?: string; label?: string; className?: string; buttonClass: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className?.includes("w-full") ? "w-full" : undefined}>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass}><Plus size={16} /> {label}</button>
      {/* drawn on the page itself, not inside the sticky header, so the phone's tab bar never covers it */}
      {open && createPortal(<Chooser clientId={clientId} demo={demo} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}

/** A menu item or any custom trigger: same window, opened from outside. */
export function TemplateWindow({ clientId, demo, onClose }: { clientId?: string; demo?: boolean; onClose: () => void }) {
  return createPortal(<Chooser clientId={clientId} demo={demo} onClose={onClose} />, document.body);
}
