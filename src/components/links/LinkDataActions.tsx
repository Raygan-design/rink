"use client";

import { useRef, useState } from "react";
import { Copy, Pause, Pencil, Play, QrCode, Trash2 } from "lucide-react";
import { deleteLink, renameLink, toggleLink } from "@/app/dashboard/actions";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { ShareModal } from "@/components/editor/extras";
import { SubmitButton } from "@/components/links/SubmitButton";
import { useModal } from "@/components/useModal";
import { useInertBehind } from "@/components/Dialog";
import { fmtNumber } from "@/lib/utils";

const small = "inline-flex h-11 items-center gap-1.5 rounded-xl md:h-10 border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app active:scale-[0.97]";

/** Keeps a window's focus inside it (Tab, Escape) and switches the page behind off until it closes. Adds no box of its own. */
function Lock({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useModal(true, box, onClose);
  useInertBehind(true, box);
  return <div ref={box} className="contents">{children}</div>;
}

/** The buttons on one short link's own page (Figma "One link · data"): Copy link, QR code, Pause, Delete (asks first). */
export function LinkDataButtons({ id, short, slug, title, clicks, paused, back, demo }: {
  id: string; short: string; slug: string; title: string; clicks: number; paused: boolean; back: string; demo?: boolean;
}) {
  const [qr, setQr] = useState(false);
  const [del, setDel] = useState(false);
  return (
    <>
      <CopyBtn text={short} icon={false} label="Copy link" className="inline-flex h-11 items-center gap-1.5 rounded-xl md:h-10 bg-ink px-4 text-[13px] font-semibold text-white hover:brightness-125 active:scale-[0.97]">
        <Copy size={15} /> Copy link
      </CopyBtn>
      <button type="button" onClick={() => setQr(true)} className={small}><QrCode size={15} /> QR code</button>
      <form action={demo ? undefined : toggleLink}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="active" value={String(paused)} />
        <input type="hidden" name="back" value={back} />
        {demo
          ? <button type="button" className={small}>{paused ? <><Play size={15} /> Turn back on</> : <><Pause size={15} /> Pause</>}</button>
          : <SubmitButton pendingText="Working…" className={small}>{paused ? <><Play size={15} /> Turn back on</> : <><Pause size={15} /> Pause</>}</SubmitButton>}
      </form>
      <button type="button" onClick={() => setDel(true)} className="inline-flex h-11 items-center gap-1.5 rounded-xl md:h-10 border border-line bg-surface px-3.5 text-[13px] font-semibold text-danger hover:bg-[#FEF3F2] active:scale-[0.97]"><Trash2 size={15} /> Delete</button>
      {qr && <ShareModal url={short} name={slug} title="Short link QR" onClose={() => setQr(false)} />}
      {del && (
        <Lock onClose={() => setDel(false)}>
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Delete this short link?">
          <button type="button" aria-label="Close" onClick={() => setDel(false)} className="absolute inset-0 bg-ink/40" />
          <div className="rise relative flex w-full flex-col gap-4 rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[480px] sm:rounded-3xl sm:p-7">
            <span className="mx-auto block h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <div>
              <h2 className="font-display text-[24px] font-bold leading-tight">Delete this short link?</h2>
              <p className="mt-2 text-sm text-muted">
                {short.replace(/^https?:\/\//, "")} will stop working everywhere you shared it, and its {fmtNumber(clicks)} {clicks === 1 ? "click" : "clicks"} of history go too.{!paused ? " Just want a break? Pause it instead." : ""}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <form action={demo ? undefined : deleteLink} onSubmit={(e) => { if (demo) { e.preventDefault(); setDel(false); } }} className="sm:flex-1">
                <input type="hidden" name="id" value={id} />
                <SubmitButton pendingText="Deleting…" className="min-h-12 w-full rounded-xl bg-danger px-5 text-sm font-semibold text-white hover:brightness-95">Delete link</SubmitButton>
              </form>
              <button type="button" onClick={() => setDel(false)} className="min-h-12 rounded-xl px-5 text-sm font-semibold text-muted hover:bg-app hover:text-ink sm:flex-none">Cancel</button>
            </div>
          </div>
        </div>
        </Lock>
      )}
    </>
  );
}

/** The small pencil next to the title: opens a box to change the name. */
export function RenameButton({ id, title, back, demo }: { id: string; title: string; back: string; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Rename this link" className="hit grid size-8 shrink-0 place-items-center rounded-lg bg-subtle text-muted hover:text-ink"><Pencil size={14} /></button>
      {open && (
        <Lock onClose={() => setOpen(false)}>
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Rename this link">
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/40" />
          <form action={demo ? undefined : renameLink} onSubmit={(e) => { if (demo) { e.preventDefault(); setOpen(false); } }}
            className="rise relative flex w-full flex-col gap-4 rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[520px] sm:rounded-3xl sm:p-7">
            <input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={back} />
            <div>
              <h2 className="font-display text-[24px] font-bold leading-tight">Rename this link</h2>
              <p className="mt-2 text-sm text-muted">Pick a name you will recognise. The short link itself does not change.</p>
            </div>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold">Name</span>
              <input name="title" defaultValue={title} maxLength={80} required autoFocus className="h-11 w-full rounded-xl border border-line bg-app px-3.5 text-base outline-none focus:border-ink sm:text-sm" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-xl border border-line bg-surface px-5 text-sm font-semibold hover:bg-app">Cancel</button>
              <SubmitButton className="min-h-11 rounded-xl bg-ink px-5 text-sm font-semibold text-white hover:brightness-125">Save name</SubmitButton>
            </div>
          </form>
        </div>
        </Lock>
      )}
    </>
  );
}
