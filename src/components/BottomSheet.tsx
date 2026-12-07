"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useInertBehind } from "@/components/Dialog";
import { useModal } from "@/components/useModal";
import { X } from "lucide-react";
import { cx } from "@/lib/utils";

/**
 * The panel that comes up from the bottom on a phone (Figma "M · Mobile app").
 *
 * How it moves (the owner's rules, 2026-11-23):
 *  - It opens at about half the screen, sliding up.
 *  - Hold the top (the grab line and the title row, or a header marked data-sheet-drag) and drag:
 *    it follows your finger and stays exactly where you let go.
 *  - Inside, a finger scrolls the content as usual. The one exception: when the content is already at
 *    its very top, pulling down moves the panel (smaller, or closed), as in the phone's own apps.
 *  - Pulled right down, or flicked down, it closes. The × closes it too. Closing slides it down.
 *
 * Two ways to place it:
 *  - overlay (default): over the screen, with a dim backdrop. For add, choose, confirm.
 *  - inline: at the bottom of the screen with the live page behind it (the page editor, the invoice editor).
 *    `onHeight` tells the page how tall the panel is, so the page can shrink and grow with it.
 */
export type Snap = "peek" | "half" | "full";

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)"; // the same curve as Linktree's panel
const OPEN_MS = 380;
const CLOSE_MS = 340; // the page behind an inline panel grows back over 380ms; the two finish together

export function BottomSheet({
  open = true, onClose, title, sub, bare, snap: snapProp, onSnap, start = "half", half, peek, topGap = 56,
  inline, closedTo, footer, className, children, onHeight, handle,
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
  /** height of "half" in px (capped at about half the screen) */
  half?: number;
  peek?: number;
  /** space kept above the sheet when it is full */
  topGap?: number;
  inline?: boolean;
  /** inline panels: the height of the bar they hand back to, so the slide ends exactly there */
  closedTo?: number;
  /** told the height the panel is at or heading to, and whether it is gliding there (true) or following a finger (false) */
  onHeight?: (height: number, animate: boolean) => void;
  /** lets the screen around close the panel with its slide (e.g. a tap on the grey area around the page) */
  handle?: React.MutableRefObject<{ close: () => void } | null>;
  /** stays at the bottom while the content scrolls */
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [own, setOwn] = useState<Snap>(start);
  const snap = snapProp ?? own;
  // where you let go of the panel: it stays at that height (null = the set height for `snap`)
  const [freeH, setFreeH] = useState<number | null>(null);
  const setSnap = (s: Snap) => { setFreeH(null); setOwn(s); onSnap?.(s); };
  const [vh, setVh] = useState(() => (typeof window === "undefined" ? 800 : window.innerHeight));
  const [entered, setEntered] = useState(false);
  const [closing, setClosing] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // while a finger (or mouse) drags, the height is written straight onto the panel, without React,
  // so nothing else redraws and it keeps up with the finger
  const live = useRef<number | null>(null);
  const press = useRef<{ y: number; h: number; moved: boolean } | null>(null);
  const samples = useRef<{ h: number; t: number }[]>([]);
  const raf = useRef(0);

  useEffect(() => { const t = setTimeout(() => setEntered(true), 20); return () => clearTimeout(t); }, []);
  useEffect(() => {
    const set = () => setVh(window.visualViewport?.height ?? window.innerHeight);
    set();
    window.addEventListener("resize", set);
    window.visualViewport?.addEventListener("resize", set);
    return () => { window.removeEventListener("resize", set); window.visualViewport?.removeEventListener("resize", set); };
  }, []);

  const fullH = Math.max(240, vh - topGap);
  // "half" is about half the screen, whatever height a panel asks for, so a panel never opens nearly full
  const halfH = Math.min(half ? Math.min(half, Math.max(300, Math.round(vh * 0.54))) : Math.max(320, Math.min(520, Math.round(vh * 0.46))), fullH - 40);
  // the smallest it stays open at: the grab line and the title row
  const peekH = Math.min(peek ?? (bare ? 104 : 76), halfH - 40);
  const heights: Record<Snap, number> = { peek: peekH, half: halfH, full: fullH };
  const current = freeH === null ? heights[snap] : Math.max(peekH, Math.min(fullH, freeH));
  const closedH = inline ? (closedTo ?? 150) : 0; // inline panels slide from and to the height of the bar they replace
  const settled = closing ? closedH : !entered ? closedH : current;

  /** Slide down, then close. */
  const close = () => {
    if (closing) return;
    live.current = null;
    setClosing(true);
    setTimeout(onClose, CLOSE_MS);
  };

  const mine = useRef<{ close: () => void } | null>(null);
  mine.current = { close };
  if (handle) handle.current = mine.current;
  // when this panel goes, forget it (unless another panel has already taken its place)
  useEffect(() => () => { if (handle && handle.current === mine.current) handle.current = null; }, [handle]);

  // an overlay sheet: Escape closes it, and keyboard focus goes in, stays in, and comes back after
  const wrap = useRef<HTMLDivElement>(null);
  useModal(open && !inline, wrap, close);
  useInertBehind(open && !inline, wrap);
  // reading starts at the title: it gets focus when the sheet opens (the sheet's own focus step then leaves it alone)
  const titleId = useId();
  const heading = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (open && !inline) heading.current?.focus({ preventScroll: true }); }, [open, inline]);

  // the page behind an inline panel follows it: gliding with it, or step by step while a finger drags
  useLayoutEffect(() => { if (open && live.current === null) onHeight?.(settled, true); }, [open, settled, onHeight]);  

  /** While dragging: put the panel at h now, and tell the page on the next frame. */
  const follow = (h: number) => {
    live.current = h;
    const t = performance.now();
    samples.current = [...samples.current.filter((x) => t - x.t < 120), { h, t }];
    const el = panelRef.current;
    if (el) { el.style.transition = "none"; el.style.height = `${h}px`; }
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => onHeight?.(h, false));
  };
  /** Let go: stay exactly there, unless it was pulled right down or flicked down. */
  const finish = (from: number) => {
    const h = live.current ?? from;
    const now = performance.now();
    const rec = samples.current.filter((x) => now - x.t < 100);
    samples.current = [];
    const v = rec.length > 1 ? (rec[rec.length - 1].h - rec[0].h) / Math.max(1, rec[rec.length - 1].t - rec[0].t) : 0; // px per ms, below 0 = shrinking
    const el = panelRef.current;
    if (el) el.style.transition = `height ${OPEN_MS}ms ${EASE}`;
    if (h < peekH - 28 || (v < -1.1 && h < from - 60)) { close(); return; }
    live.current = null;
    setFreeH(Math.max(peekH, Math.min(fullH, h)));
  };
  /** A drag above the top or below the bottom gives way slowly, so it feels like it reaches an end. */
  const clampSoft = (h: number) => {
    if (h > fullH) return fullH + Math.min(24, (h - fullH) * 0.15);
    return Math.max(Math.max(0, peekH - 80), h);
  };

  // a mouse on the bar (fingers are handled by the touch code below)
  const down = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    press.current = { y: e.clientY, h: current, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p) return;
    const dy = p.y - e.clientY;
    if (Math.abs(dy) > 4) p.moved = true;
    if (p.moved) follow(clampSoft(p.h + dy));
  };
  const up = () => {
    const p = press.current;
    press.current = null;
    if (p?.moved) finish(p.h);
  };

  // fingers
  const api = useRef({ current, follow, finish, clampSoft });
  api.current = { current, follow, finish, clampSoft };
  useEffect(() => {
    const content = body.current;
    const root = panelRef.current;
    if (!content || !root) return;
    let t: { x: number; y: number; h: number; head: boolean; mode: "wait" | "sheet" } | null = null;
    const start = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      if (e.touches.length !== 1 || target.closest("input, textarea, select, [contenteditable], [data-no-sheet-drag]")) { t = null; return; }
      t = { x: e.touches[0].clientX, y: e.touches[0].clientY, h: api.current.current, head: Boolean(target.closest("[data-sheet-drag]")), mode: "wait" };
    };
    const move = (e: TouchEvent) => {
      if (!t) return;
      const dy = t.y - e.touches[0].clientY; // above 0: the finger moves up
      if (t.mode === "wait") {
        const dx = Math.abs(t.x - e.touches[0].clientX);
        if (Math.abs(dy) < 6 && dx < 6) return;
        // sideways: a row of choices swipes; leave it alone
        if (dx > Math.abs(dy)) { t = null; return; }
        // the top always moves the panel; inside, only a pull down when the content is already at its top
        if (!t.head && !(dy < 0 && content.scrollTop <= 0)) { t = null; return; }
        t.mode = "sheet";
        t.y = e.touches[0].clientY; // start from here, so the panel doesn't jump by the first few pixels
        return;
      }
      if (e.cancelable) e.preventDefault();
      api.current.follow(api.current.clampSoft(t.h + dy));
    };
    const end = () => {
      if (t?.mode === "sheet") api.current.finish(t.h);
      t = null;
    };
    root.addEventListener("touchstart", start, { passive: true });
    root.addEventListener("touchmove", move, { passive: false });
    root.addEventListener("touchend", end);
    root.addEventListener("touchcancel", end);
    return () => { root.removeEventListener("touchstart", start); root.removeEventListener("touchmove", move); root.removeEventListener("touchend", end); root.removeEventListener("touchcancel", end); };
  }, [open]);

  if (!open) return null;

  const bar = (
    <div role="button" tabIndex={0} data-sheet-drag aria-label={snap === "full" ? "Make the panel smaller" : "Make the panel bigger"}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSnap(snap === "half" ? "full" : "half"); } if (e.key === "ArrowUp") setSnap(snap === "peek" ? "half" : "full"); if (e.key === "ArrowDown") setSnap(snap === "full" ? "half" : "peek"); }}
      className="flex shrink-0 cursor-grab touch-none select-none flex-col outline-offset-[-2px] active:cursor-grabbing">
      <span className={cx("flex justify-center", bare ? "pb-3 pt-3.5" : "pb-1.5 pt-2.5")}><i className="block h-[5px] w-10 rounded-full bg-[#D5D7DA]" /></span>
      {!bare && (
        <span className="flex items-center gap-3 px-5 pb-2.5 pt-0.5">
          <span className="min-w-0 flex-1">
            <span ref={heading} id={titleId} tabIndex={-1} className="block truncate text-[17px] font-semibold leading-tight outline-none">{title}</span>
            {sub && <span className="mt-0.5 block truncate text-xs text-muted">{sub}</span>}
          </span>
          <button type="button" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={close}
            className="-mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink"><span className="grid h-9 w-9 place-items-center rounded-full bg-subtle"><X size={18} /></span></button>
        </span>
      )}
    </div>
  );

  const panel = (
    <div ref={panelRef} data-sheet={snap} data-closing={closing || undefined}
      style={{ height: live.current ?? settled, transition: live.current !== null ? "none" : `height ${closing ? CLOSE_MS : OPEN_MS}ms ${EASE}` }}
      className={cx("flex flex-col overflow-hidden rounded-t-[24px] border-t border-line bg-surface will-change-[height]", inline ? "shrink-0" : "absolute inset-x-0 bottom-0", className)}>
      {bar}
      <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {footer && <div className="shrink-0 border-t border-line bg-surface px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">{footer}</div>}
    </div>
  );

  if (inline) return panel;
  return (
    <div ref={wrap} className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby={bare ? undefined : titleId}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={close}
        className="absolute inset-0 bg-ink/45 transition-opacity duration-300" style={{ opacity: entered && !closing ? 1 : 0 }} />
      {panel}
    </div>
  );
}
