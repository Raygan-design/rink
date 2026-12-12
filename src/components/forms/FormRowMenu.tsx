"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Link2, Lock, MoreHorizontal, Pencil, QrCode, Share, Trash2, Unlock } from "lucide-react";
import { deleteForm, duplicateForm, saveForm, setFormStatus } from "@/app/dashboard/forms/actions";
import { FloatingMenu } from "@/components/FloatingMenu";
import { ShareModal } from "@/components/editor/extras";
import type { FormStatus } from "@/lib/forms";
import { cx } from "@/lib/utils";
import { copyOrThrow } from "@/lib/copy";
import { useModal } from "@/components/useModal";

const item = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[9px] text-left text-[13px] font-medium hover:bg-app max-md:min-h-11";
const sheetItem = "flex min-h-[52px] w-full items-center gap-3.5 px-1.5 text-left text-[15px] font-medium";

/** The "..." on a form row (Figma G4a, and the sheet on a phone): copy its link, share it (the share window), copy the form, close or reopen it, delete it. Tapping the row opens it. */
export function FormRowMenu({ id, title, url, status, demo, className }: { id: string; title: string; url: string; status: FormStatus; demo?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState(false);
  const [copied, setCopied] = useState(false);
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [err, setErr] = useState("");
  const router = useRouter();
  const btn = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  // a window opened from this menu closes: focus goes back to the "..." (the menu item that opened it is gone)
  const back = () => requestAnimationFrame(() => btn.current?.focus());
  const copy = async () => { try { await copyOrThrow(url); setCopied(true); setTimeout(() => { setCopied(false); close(); }, 900); } catch { close(); } };
  const flip = async () => {
    setBusy(true);
    try {
      const r = await setFormStatus(id, status === "open" ? "closed" : "open");
      if (r.ok) { setErr(""); router.refresh(); }
      else setErr(r.error);
    } catch { setErr("Couldn’t change that. Check your connection and try again."); }
    setBusy(false); close();
  };
  const qrHref = `${demo ? "/demo/dash/forms" : "/dashboard/forms"}/${id}?tab=share`;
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
          <Link href={qrHref} className={sheetItem}><QrCode size={20} /> QR code</Link>
          <button type="button" className={sheetItem} onClick={() => { close(); setRenaming(true); }}><Pencil size={20} /> Rename</button>
          {!demo && <form action={duplicateForm.bind(null, id)}><button className={sheetItem}><Copy size={20} /> Duplicate</button></form>}
          {!demo && status !== "draft" && <button type="button" disabled={busy} className={sheetItem} onClick={flip}>{closing ? <Lock size={20} /> : <Unlock size={20} />} {closing ? "Close form" : "Reopen form"}</button>}
          <button type="button" className={cx(sheetItem, "text-danger")} onClick={() => { close(); setAsk(true); }}><Trash2 size={20} /> Delete</button>
        </PhoneSheet>
      )}
      {!phone && (
        <FloatingMenu anchorRef={btn} open={open} onClose={close} width={196}>
          <button type="button" className={item} onClick={copy}>{copied ? <Check size={16} className="text-ok-ink" /> : <Link2 size={16} />} {copied ? "Copied" : "Copy link"}</button>
          <button type="button" className={item} onClick={() => { close(); setShare(true); }}><Share size={16} /> Share…</button>
          <Link href={qrHref} role="menuitem" className={item}><QrCode size={16} /> QR code</Link>
          <button type="button" className={item} onClick={() => { close(); setRenaming(true); }}><Pencil size={16} /> Rename</button>
          {!demo && <form action={duplicateForm.bind(null, id)}><button className={item}><Copy size={16} /> Duplicate</button></form>}
          {!demo && status !== "draft" && <button type="button" disabled={busy} className={item} onClick={flip}>{closing ? <Lock size={16} /> : <Unlock size={16} />} {closing ? "Close form" : "Reopen form"}</button>}
          <div className="mx-1.5 my-0.5 h-px bg-line" />
          <button type="button" className={cx(item, "text-danger")} onClick={() => { close(); setAsk(true); }}><Trash2 size={16} /> Delete</button>
        </FloatingMenu>
      )}
      {share && <ShareModal url={url} name={title} title="Share your form" qr={false} onClose={() => { setShare(false); back(); }} />}
      {ask && <DeleteFormDialog id={id} title={title} demo={demo} onClose={() => { setAsk(false); back(); }} />}
      {renaming && <RenameDialog id={id} title={title} demo={demo} onClose={(saved) => { setRenaming(false); back(); if (saved) router.refresh(); }} />}
      {err && createPortal(
        <div role="alert" className="fixed inset-x-4 bottom-[calc(var(--tabbar-h,82px)+14px)] z-50 mx-auto flex max-w-[440px] items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white md:bottom-6">
          <span className="min-w-0 flex-1">{err}</span>
          <button type="button" onClick={() => setErr("")} className="hit font-semibold underline underline-offset-2">OK</button>
        </div>, document.body)}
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
  // a screen reader starts at the question, not at a button
  useEffect(() => { if (!mounted) return; const t = setTimeout(() => box.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true }), 40); return () => clearTimeout(t); }, [mounted]);
  if (!mounted) return null;
  return createPortal(
    <div ref={box} className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={`Delete ${title}`}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/35" />
      <form action={demo ? undefined : deleteForm.bind(null, id)} onSubmit={(e) => { if (demo) { e.preventDefault(); onClose(); } }}
        className="relative flex w-full max-w-[480px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3F2] text-danger"><Trash2 size={20} /></span>
        <div className="flex flex-col gap-1.5">
          <h2 tabIndex={-1} className="font-display text-[22px] font-bold outline-none">Delete “{title}”?</h2>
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

/** Rename a form from the list, without opening it. */
function RenameDialog({ id, title, demo, onClose }: { id: string; title: string; demo?: boolean; onClose: (saved: boolean) => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(title);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useModal(mounted, box, () => onClose(false));
  if (!mounted) return null;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = name.trim();
    if (!t || t === title || demo) { onClose(false); return; }
    setBusy(true);
    try {
      const r = await saveForm(id, { title: t });
      if (r.ok) onClose(true); else setErr(r.error);
    } catch { setErr("Couldn’t save that. Check your connection and try again."); }
    setBusy(false);
  };
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={() => onClose(false)} className="absolute inset-0 bg-ink/35" />
      <form ref={box} onSubmit={save} role="dialog" aria-modal="true" aria-labelledby={`rename-${id}`}
        className="relative flex w-full max-w-[440px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
        <h2 id={`rename-${id}`} className="font-display text-[22px] font-bold">Rename this form</h2>
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold leading-4">Form name</span>
          <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="h-[42px] w-full rounded-xl border border-[#D5D7DA] bg-surface px-3.5 text-sm focus:border-ink" />
        </label>
        {err && <p role="alert" className="-mt-2 text-[13px] font-medium text-danger">{err}</p>}
        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={() => onClose(false)} className="inline-flex h-11 items-center rounded-[11px] border border-line px-5 text-sm font-semibold hover:bg-app">Cancel</button>
          <button disabled={busy} className="inline-flex h-11 items-center rounded-[11px] bg-accent px-5 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
