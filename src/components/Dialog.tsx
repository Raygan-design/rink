"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useModal } from "@/components/useModal";

/**
 * While a window is open, everything else on the page is made inert (not clickable, not reachable with Tab, hidden from
 * screen readers). Works from the window's own box up to the page, so it also fits a window that is not a direct child of
 * the page. Whatever it switched off is switched back on when the window closes.
 */
export function useInertBehind(open: boolean, box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const start = box.current;
    if (!start) return;
    const done: HTMLElement[] = [];
    for (let n: HTMLElement | null = start; n && n !== document.body; n = n.parentElement) {
      const parent: HTMLElement | null = n.parentElement;
      if (!parent) break;
      for (const sib of Array.from(parent.children) as HTMLElement[]) {
        if (sib === n || sib.hasAttribute("inert") || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(sib.tagName)) continue;
        sib.setAttribute("inert", "");
        done.push(sib);
      }
    }
    return () => { for (const el of done) el.removeAttribute("inert"); };
  }, [open, box]);
}

/** A window in the middle of the screen on a computer, a sheet from the bottom on a phone (Figma: Plan and billing windows). */
export function Dialog({ open, onClose, title, sub, width = 480, back, children }: {
  open: boolean; onClose: () => void; title?: ReactNode; sub?: ReactNode; width?: number; back?: { label: string; onClick: () => void }; children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  const outer = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useModal(open && mounted, box, onClose);
  useInertBehind(open && mounted, outer);
  // reading starts at the title: it gets focus when the window opens (the window's own focus step then leaves it alone)
  useEffect(() => { if (open && mounted) heading.current?.focus({ preventScroll: true }); }, [open, mounted]);
  if (!open || !mounted) return null;
  return createPortal(
    <div ref={outer} className="fixed inset-0 z-50 flex items-end justify-center font-sans text-ink sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-ink/45" />
      <div ref={box} style={{ ["--w" as string]: `${width}px` }} className="rise relative flex max-h-[92dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-[24px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_20px_40px_-8px_rgba(20,19,15,0.3)] sm:max-w-[var(--w)] sm:rounded-[20px] sm:p-6">
        <span className="mx-auto -mb-1 block h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" />
        {back && <button type="button" onClick={back.onClick} className="hit -mb-2 self-start py-2 text-[13px] font-semibold text-muted">‹ {back.label}</button>}
        {title && (
          <div className="flex items-start gap-2">
            <h2 ref={heading} id={titleId} tabIndex={-1} className="flex-1 text-xl font-semibold leading-tight outline-none">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2.5 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg text-muted hover:bg-subtle"><span aria-hidden>✕</span></button>
          </div>
        )}
        {sub && <p className="-mt-2 text-[13px] text-muted">{sub}</p>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
