"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, Copy, ExternalLink, Inbox, MoreHorizontal, Pencil, Power, Trash2, CopyPlus } from "lucide-react";
import { deleteForm, duplicateForm, setFormStatus } from "@/app/dashboard/forms/actions";
import { FloatingMenu } from "@/components/FloatingMenu";
import { cx } from "@/lib/utils";

const item = "flex min-h-11 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-sm font-medium hover:bg-app md:min-h-9";

/** The "…" on a form row (Figma G4a): open it, copy its link, see answers, copy the form, close or reopen it, delete it. */
export function FormRowMenu({ id, title, url, status, demo }: { id: string; title: string; url: string; status: "open" | "closed"; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const base = demo ? "/demo/dash/forms" : "/dashboard/forms";
  const close = () => setOpen(false);
  return (
    <>
      <button ref={btn} type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((v) => !v); }} aria-haspopup="menu" aria-expanded={open} aria-label={`More for ${title}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] text-muted hover:bg-subtle hover:text-ink md:h-9 md:w-9"><MoreHorizontal size={18} /></button>
      <FloatingMenu anchorRef={btn} open={open} onClose={close} width={216}>
        <Link href={`${base}/${id}`} className={item} onClick={close}><Pencil size={16} className="text-muted" /> Edit questions</Link>
        <Link href={`${base}/${id}/responses`} className={item} onClick={close}><Inbox size={16} className="text-muted" /> See answers</Link>
        <a href={url} target="_blank" rel="noopener noreferrer" className={item} onClick={close}><ExternalLink size={16} className="text-muted" /> Open the form</a>
        <button type="button" className={item} onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => { setCopied(false); close(); }, 900); } catch { close(); } }}>
          {copied ? <Check size={16} className="text-ok-ink" /> : <Copy size={16} className="text-muted" />} {copied ? "Copied" : "Copy link"}
        </button>
        {!demo && (
          <>
            <form action={duplicateForm.bind(null, id)}><button className={item}><CopyPlus size={16} className="text-muted" /> Make a copy</button></form>
            <button type="button" disabled={busy} className={item} onClick={async () => { setBusy(true); await setFormStatus(id, status === "open" ? "closed" : "open"); setBusy(false); close(); location.reload(); }}>
              <Power size={16} className="text-muted" /> {status === "open" ? "Stop taking answers" : "Take answers again"}
            </button>
          </>
        )}
        <div className="mx-2 my-1 h-px bg-line" />
        <button type="button" className={cx(item, "text-danger")} onClick={() => { close(); setAsk(true); }}><Trash2 size={16} /> Delete</button>
      </FloatingMenu>
      {ask && <DeleteFormDialog id={id} title={title} demo={demo} onClose={() => setAsk(false)} />}
    </>
  );
}

/** Deleting a form takes its answers with it, so it asks first. */
export function DeleteFormDialog({ id, title, demo, onClose }: { id: string; title: string; demo?: boolean; onClose: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={`Delete ${title}`}>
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
