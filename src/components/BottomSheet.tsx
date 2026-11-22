"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cx } from "@/lib/utils";

/**
 * The panel that comes up from the bottom on a phone (Figma "M · Mobile app").
 * Drag the bar to make it bigger or smaller; it settles on one of three heights:
 *   peek (just the title), half (the default), full (every setting, page hidden).
 * Tap the bar to step between them. The × closes it.
 *
 * Two ways to place it:
 *  - overlay (default): over the screen, with a dim backdrop. For add, choose, confirm.
 *  - inline: in the flow at the bottom of a flex column, so the thing above it
 *    (the live page) shrinks and stays visible. For the page editor and invoice editor.
 */
export type Snap = "peek" | "half" | "full";

export function BottomSheet({
  open = true, onClose, title, sub, bare, snap: snapProp, onSnap, start = "half", half, peek = 132, topGap = 56,
  inline, footer, className, children,
}: {
  open?: boolean;
  onClose: () => void;
  title?: ReactNode;
  sub?: ReactNode;
  /** no title row: the content brings its own header (the card editor) */
  bare?: boolean;
  snap?: Snap;
  onSnap?: (s: Snap) => void;
  start?: Snap;
  /** height of "half" in px (default: 46% of the screen, between 320 and 520) */
  half?: number;
  peek?: number;
  /** space kept above the sheet when it is full */
  topGap?: number;
  inline?: boolean;
  /** stays at the bottom while the content scrolls */
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [own, setOwn] = useState<Snap>(start);
  const snap = snapProp ?? own;
  const setSnap = (s: Snap) => { setOwn(s); onSnap?.(s); };
  const [vh, setVh] = useState(() => (typeof window === "undefined" ? 800 : window.innerHeight));
  const [drag, setDrag] = useState<number | null>(null);
  const press = useRef<{ y: number; h: number; moved: boolean } | null>(null);

  useEffect(() => {
    const set = () => setVh(window.visualViewport?.height ?? window.innerHeight);
    set();
    window.addEventListener("resize", set);
    window.visualViewport?.addEventListener("resize", set);
    return () => { window.removeEventListener("resize", set); window.visualViewport?.removeEventListener("resize", set); };
  }, []);

  // while a panel is open, pulling down must not refresh the page (see globals.css)
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.setAttribute("data-panel-open", String(Number(root.getAttribute("data-panel-open") || 0) + 1));
    return () => {
      const n = Number(root.getAttribute("data-panel-open") || 1) - 1;
      if (n <= 0) root.removeAttribute("data-panel-open"); else root.setAttribute("data-panel-open", String(n));
    };
  }, [open]);

  // Escape closes an overlay sheet
  useEffect(() => {
    if (!open || inline) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, inline, onClose]);

  if (!open) return null;

  const fullH = Math.max(240, vh - topGap);
  const halfH = Math.min(half ?? Math.max(320, Math.min(520, Math.round(vh * 0.46))), fullH - 40);
  const peekH = Math.min(peek, halfH - 40);
  const heights: Record<Snap, number> = { peek: peekH, half: halfH, full: fullH };
  const height = drag ?? heights[snap];

  const down = (e: React.PointerEvent) => {
    press.current = { y: e.clientY, h: heights[snap], moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p) return;
    const dy = p.y - e.clientY;
    if (Math.abs(dy) > 4) p.moved = true;
    if (p.moved) setDrag(Math.max(peekH, Math.min(fullH, p.h + dy)));
  };
  const up = () => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    if (!p.moved) { setDrag(null); setSnap(snap === "half" ? "full" : "half"); return; }
    const h = drag ?? p.h;
    const order: Snap[] = ["peek", "half", "full"];
    // a flick of 40px or more goes on to the next height; a smaller drag lands on the nearest
    const flick = h - p.h;
    let next: Snap = order.reduce((a, b) => (Math.abs(heights[b] - h) < Math.abs(heights[a] - h) ? b : a));
    const i = order.indexOf(snap);
    if (Math.abs(flick) >= 40 && next === snap) next = order[Math.max(0, Math.min(2, i + (flick > 0 ? 1 : -1)))];
    setDrag(null);
    setSnap(next);
  };

  const bar = (
    <div role="button" tabIndex={0} aria-label={snap === "full" ? "Make the panel smaller" : "Make the panel bigger"}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSnap(snap === "half" ? "full" : "half"); } if (e.key === "ArrowUp") setSnap(snap === "peek" ? "half" : "full"); if (e.key === "ArrowDown") setSnap(snap === "full" ? "half" : "peek"); }}
      className="flex shrink-0 cursor-grab touch-none flex-col outline-offset-[-2px]">
      <span className="flex justify-center pb-1 pt-2.5"><i className="block h-1.5 w-10 rounded-full bg-[#D5D7DA]" /></span>
      {!bare && (
        <span className="flex items-center gap-3 px-5 pb-2 pt-1">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px] font-semibold leading-tight">{title}</span>
            {sub && <span className="mt-0.5 block truncate text-xs text-muted">{sub}</span>}
          </span>
          <button type="button" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-subtle text-muted hover:text-ink"><X size={18} /></button>
        </span>
      )}
    </div>
  );

  const panel = (
    <div data-sheet={snap} style={{ height }}
      className={cx("flex flex-col overflow-hidden rounded-t-[24px] border-t border-line bg-surface", drag === null && "transition-[height] duration-200 ease-out", inline ? "shrink-0" : "absolute inset-x-0 bottom-0", className)}>
      {bar}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {footer && <div className="shrink-0 border-t border-line bg-surface px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">{footer}</div>}
    </div>
  );

  if (inline) return panel;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/45" onClick={onClose} tabIndex={-1} />
      {panel}
    </div>
  );
}
