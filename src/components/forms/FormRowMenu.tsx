"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Link2, Lock, MoreHorizontal, Share, Trash2, Unlock } from "lucide-react";
import { deleteForm, duplicateForm, setFormStatus } from "@/app/dashboard/forms/actions";
import { FloatingMenu } from "@/components/FloatingMenu";
import { ShareModal } from "@/components/editor/extras";
import type { FormStatus } from "@/lib/forms";
import { cx } from "@/lib/utils";
import { copyOrThrow } from "@/lib/copy";
import { useModal } from "@/components/useModal";

const item = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[9px] text-left text-[13px] font-medium hover:bg-app";
const sheetItem = "flex min-h-[52px] w-full items-center gap-3.5 px-1.5 text-left text-[15px] font-medium";

/** The "..." on a form row (Figma G4a, and the sheet on a phone): copy its link, share it (the share window), copy the form, close or reopen it, delete it. Tapping the row opens it. */
export function FormRowMenu({ id, title, url, status, demo, className }: { id: string; title: string; url: string; status: FormStatus; demo?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState(false);
  const [copied, setCopied] = useState(false);
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  const copy = async () => { try { await copyOrThrow(url); setCopied(true); setTimeout(() => { setCopied(false); close(); }, 900); } catch { close(); } };
  const flip = async () => { setBusy(true); await setFormStatus(id, status === "open" ? "closed" : "open"); setBusy(false); close(); location.reload(); };
  const closing = status === "open";
  const toggle = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); setPhone(window.matchMedia("(max-width: 767px)").matches); setOpen((v) => !v); };
  return (
    <>
      <button ref={btn} type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`More for ${title}`}
        className={cx("-my-0.5 -mr-[13px] grid h-11 w-11 shrink-0 place-items-center rounded-[10px] text-ink hover:bg-subtle md:m-0 md:h-7 md:w-7 md:text-muted md:hover:text-ink", className)}><MoreHorizontal size={17} /></button>
      {open && phone && (
        <PhoneSheet title={title} url={url} onClose={close}>
          <button type="button" className={sheetItem} onClick={copy}>{copied ? <Check size={20} className="text-ok-ink" /> : <Link2 size={20} />} {copied ? "Copied" : "Copy link"}</button>
          <button type="button" className={sheetItem} onClick={() => { close(); setShare(true); }}><Share size={20} /> Share…</button>
          {!demo && <form action={duplicateForm.bind(null, id)}><button className={sheetItem}><Copy size={20} /> Duplicate</button></form>}
          {!demo && status !== "draft" && <button type="button" disabled={busy} className={sheetItem} onClick={flip}>{closing ? <Lock size={20} /> : <Unlock size={20} />} {closing ? "Close form" : "Reopen form"}</button>}
          <button type="button" className={cx(sheetItem, "text-danger")} onClick={() => { close(); setAsk(true); }}><Trash2 size={20} /> Delete</button>
        </PhoneSheet>
      )}
      {!phone && (
        <FloatingMenu anchorRef={btn} open={open} onClose={close} width={196}>
          <button type="button" className={item} onClick={copy}>{copied ? <Check size={16} className="text-ok-ink" /> : <Link2 size={16} />} {copied ? "Copied" : "Copy link"}</button>
          <button type="button" className={item} onClick={() => { close(); setShare(true); }}><Share size={16} /> Share…</button>
          {!demo && <form action={duplicateForm.bind(null, id)}><button className={item}><Copy size={16} /> Duplicate</button></form>}
          {!demo && status !== "draft" && <button type="button" disabled={busy} className={item} onClick={flip}>{closing ? <Lock size={16} /> : <Unlock size={16} />} {closing ? "Close form" : "Reopen form"}</button>}
          <div className="mx-1.5 my-0.5 h-px bg-line" />
          <button type="button" className={cx(item, "text-danger")} onClick={() => { close(); setAsk(true); }}><Trash2 size={16} /> Delete</button>
        </FloatingMenu>
      )}
      {share && <ShareModal url={url} name={title} title="Share your form" qr={false} onClose={() => setShare(false)} />}
      {ask && <DeleteFormDialog id={id} title={title} demo={demo} onClose={() => setAsk(false)} />}
    </>
  );
}

/** The bottom sheet on a phone (Figma "Phone · Forms · row menu"): dim behind, a handle, the form's name and link, then the choices. */
function PhoneSheet({ title, url, onClose, children }: { title: string; url: string; onClose: () => void; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  useModal(mounted, box, onClose);
  if (!mounted) return null;
  return createPortal(
    <div ref={box} className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 rounded-t-3xl bg-surface px-4 pb-6 pt-2">
        <div className="flex justify-center pb-2"><span className="h-1 w-10 rounded-full bg-[#D5D7DA]" /></div>
        <div className="px-1.5 pb-2.5 pt-1">
          <p className="text-base font-semibold leading-[19px]">{title}</p>
          <p className="mt-1.5 text-[13px] leading-4 text-muted">{url.replace(/^https?:\/\//, "")}</p>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Deleting a form takes its answers with it, so it asks first. */
export function DeleteFormDialog({ id, title, demo, onClose }: { id: string; title: string; demo?: boolean; onClose: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  useModal(mounted, box, onClose);
  if (!mounted) return null;
  return createPortal(
    <div ref={box} className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={`Delete ${title}`}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/35" />
      <form action={demo ? undefined : deleteForm.bind(null, id)} onSubmit={(e) => { if (demo) { e.preventDefault(); onClose(); } }}
        className="relative flex w-full max-w-[480px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3F2] text-danger"><Trash2 size={20} /></span>
        <div className="flex flex-col gap-1.5">
          <h2 className="font-display text-[22px] font-bold">Delete “{title}”?</h2>
          <p className="text-sm text-muted">This removes the form and every answer it has collected, for good. Its link stops working and any card for it comes off your page. It can’t be undone.</p>
        </div>
        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="inline-flex h-11 items-center rounded-[11px] border border-line px-5 text-sm font-semibold hover:bg-app">Keep it</button>
          <button className="inline-flex h-11 items-center rounded-[11px] bg-danger px-5 text-sm font-semibold text-white hover:brightness-95">Delete form</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
