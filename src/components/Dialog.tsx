"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** A window in the middle of the screen on a computer, a sheet from the bottom on a phone (Figma: Plan and billing windows). */
export function Dialog({ open, onClose, title, sub, width = 480, back, children }: {
  open: boolean; onClose: () => void; title?: ReactNode; sub?: ReactNode; width?: number; back?: { label: string; onClick: () => void }; children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center font-sans text-ink sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/45" />
      <div style={{ ["--w" as string]: `${width}px` }} className="rise relative flex max-h-[92dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-[24px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_20px_40px_-8px_rgba(24,29,39,0.3)] sm:max-w-[var(--w)] sm:rounded-[20px] sm:p-6">
        <span className="mx-auto -mb-1 block h-1 w-10 rounded-full bg-line sm:hidden" />
        {back && <button type="button" onClick={back.onClick} className="-mb-2 self-start text-[13px] font-semibold text-muted">‹ {back.label}</button>}
        {title && (
          <div className="flex items-start gap-2">
            <h2 className="flex-1 text-xl font-semibold leading-tight">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 grid h-8 w-8 place-items-center rounded-full text-lg text-muted hover:bg-subtle">✕</button>
          </div>
        )}
        {sub && <p className="-mt-2 text-[13px] text-muted">{sub}</p>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
