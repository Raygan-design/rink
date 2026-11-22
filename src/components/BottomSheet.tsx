"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cx } from "@/lib/utils";

/**
 * The panel that comes up from the bottom on a phone (Figma "M · Mobile app").
 * Drag the bar to make it bigger or smaller; it settles on one of three heights:
 *   peek (just the title), half (the default), full (every setting, page hidden).
 * Drag it, or use the arrow keys on the bar. The × closes it.
 *
 * Two ways to place it:
 *  - overlay (default): over the screen, with a dim backdrop. For add, choose, confirm.
 *  - inline: in the flow at the bottom of a flex column, so the thing above it
 *    (the live page) shrinks and stays visible. For the page editor and invoice editor.
 */
export type Snap = "peek" | "half" | "full";

export function BottomSheet({
  open = true, onClose, title, sub, bare, snap: snapProp, onSnap, start = "half", half, peek, topGap = 56,
  inline, footer, className, children, onHeight,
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
  /** told the height the panel is heading to (and whether it is gliding there or following a finger), so what is behind it can move with it */
  onHeight?: (height: number, animate: boolean) => void;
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
  const body = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // slide up when it opens, and remember the last few finger positions to tell a flick from a slow drag
  const [entered, setEntered] = useState(false);
  useEffect(() => { const t = setTimeout(() => setEntered(true), 20); return () => clearTimeout(t); }, []);
  const samples = useRef<{ h: number; t: number }[]>([]);
  const sample = (h: number) => { const t = performance.now(); samples.current = [...samples.current.filter((x) => t - x.t < 160), { h, t }]; };

  useEffect(() => {
    const set = () => setVh(window.visualViewport?.height ?? window.innerHeight);
    set();
    window.addEventListener("resize", set);
    window.visualViewport?.addEventListener("resize", set);
    return () => { window.removeEventListener("resize", set); window.visualViewport?.removeEventListener("resize", set); };
  }, []);

  // Escape closes an overlay sheet
  useEffect(() => {
    if (!open || inline) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, inline, onClose]);

  const fullH = Math.max(240, vh - topGap);
  // "half" is about half the screen, whatever height a panel asks for, so a panel never opens nearly full
  const halfH = Math.min(half ? Math.min(half, Math.max(300, Math.round(vh * 0.54))) : Math.max(320, Math.min(520, Math.round(vh * 0.46))), fullH - 40);
  // "peek" is just the grab bar and the title row, like a collapsed sheet in a maps app
  const peekH = Math.min(peek ?? (bare ? 104 : 76), halfH - 40);
  const heights: Record<Snap, number> = { peek: peekH, half: halfH, full: fullH };
  const height = !entered ? (inline ? 150 : 0) : drag ?? heights[snap];
  const lowest = Math.max(0, peekH - 70); // you can pull it below "peek"; letting go there closes it

  /**
   * Let go at height h (started at `from`). Where it settles follows your finger: it lands on the height
   * nearest to where it was heading (the speed of the last moment adds a little), and pulled right down it closes.
   */
  const finish = (h: number) => {
    const now = performance.now();
    const rec = samples.current.filter((x) => now - x.t < 120);
    samples.current = [];
    const v = rec.length > 1 ? (rec[rec.length - 1].h - rec[0].h) / Math.max(1, rec[rec.length - 1].t - rec[0].t) : 0; // px per ms, above 0 = growing
    const heading = h + Math.max(-1, Math.min(1, v)) * 90;
    setDrag(null);
    if (h < peekH - 28 || heading < peekH - 56) { onClose(); return; }
    const order: Snap[] = ["peek", "half", "full"];
    setSnap(order.reduce((a, b) => (Math.abs(heights[b] - heading) < Math.abs(heights[a] - heading) ? b : a)));
  };

  // the bar and title with a mouse: hold and drag. (Fingers are handled by the touch code below, for the whole panel:
  // pointer events on a phone's browser can be taken over by the browser part way through a drag.)
  const down = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    samples.current = [];
    press.current = { y: e.clientY, h: heights[snap], moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p) return;
    const dy = p.y - e.clientY;
    if (Math.abs(dy) > 4) p.moved = true;
    if (p.moved) { const nh = Math.max(lowest, Math.min(fullH, p.h + dy)); sample(nh); setDrag(nh); }
  };
  const up = () => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    if (!p.moved) { setDrag(null); return; } // a tap on the bar does nothing: only a drag moves the panel
    finish(drag ?? p.h);
  };
  const cancel = () => {
    // the browser took the touch (it decided to scroll): settle where it is, never treat it as a tap
    const p = press.current;
    press.current = null;
    if (p?.moved) finish(drag ?? p.h);
    else setDrag(null);
  };

  // the content: drag it down when it is at the top to shrink or close the panel, drag it up to make it bigger;
  // otherwise it scrolls as usual. (Handled here so the browser's pull-to-refresh doesn't fire while you do it.)
  const api = useRef({ snap, heights, lowest, fullH, finish, setDrag, sample });
  api.current = { snap, heights, lowest, fullH, finish, setDrag, sample };
  useEffect(() => {
    const el = body.current;
    const root = panelRef.current;
    if (!el || !root) return;
    let t: { x: number; y: number; h: number; mode: "wait" | "sheet" | "scroll"; last: number; head: boolean } | null = null;
    const start = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      if (e.touches.length !== 1 || target.closest("input, textarea, select, [contenteditable], [data-no-sheet-drag]")) { t = null; return; }
      const h = api.current.heights[api.current.snap];
      api.current.sample(h);
      t = { x: e.touches[0].clientX, y: e.touches[0].clientY, h, mode: "wait", last: h, head: Boolean(target.closest("[data-sheet-drag]")) };
    };
    const move = (e: TouchEvent) => {
      if (!t) return;
      const a = api.current;
      const dy = t.y - e.touches[0].clientY; // above 0: the finger moves up
      if (t.mode === "wait") {
        const dx = Math.abs(t.x - e.touches[0].clientX);
        if (Math.abs(dy) < 6 && dx < 6) return;
        if (dx > Math.abs(dy)) { t.mode = "scroll"; return; }
        const up = dy > 0;
        // a title area (data-sheet-drag) always moves the panel; the rest moves it only when it is not scrolling
        t.mode = t.head || (up && a.snap !== "full") || (!up && el.scrollTop <= 0) ? "sheet" : "scroll";
      }
      if (t.mode === "sheet") {
        if (e.cancelable) e.preventDefault();
        t.last = Math.max(a.lowest, Math.min(a.fullH, t.h + dy));
        a.sample(t.last);
        a.setDrag(t.last);
      }
    };
    const end = () => {
      if (t && t.mode === "sheet") api.current.finish(t.last);
      t = null;
    };
    root.addEventListener("touchstart", start, { passive: true });
    root.addEventListener("touchmove", move, { passive: false });
    root.addEventListener("touchend", end);
    root.addEventListener("touchcancel", end);
    return () => { root.removeEventListener("touchstart", start); root.removeEventListener("touchmove", move); root.removeEventListener("touchend", end); root.removeEventListener("touchcancel", end); };
  }, [open]);

  const target = !entered ? (inline ? 150 : 0) : drag ?? heights[snap];
  useLayoutEffect(() => { if (open) onHeight?.(target, drag === null); }, [open, target, drag, onHeight]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const bar = (
    <div role="button" tabIndex={0} data-sheet-drag aria-label={snap === "full" ? "Make the panel smaller" : "Make the panel bigger"}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSnap(snap === "half" ? "full" : "half"); } if (e.key === "ArrowUp") setSnap(snap === "peek" ? "half" : "full"); if (e.key === "ArrowDown") setSnap(snap === "full" ? "half" : "peek"); }}
      className="flex shrink-0 cursor-grab touch-none flex-col outline-offset-[-2px]">
      <span className={cx("flex justify-center", bare ? "pb-2 pt-3" : "pb-1 pt-2.5")}><i className="block h-1.5 w-10 rounded-full bg-[#D5D7DA]" /></span>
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
    <div ref={panelRef} data-sheet={snap} style={{ height }}
      className={cx("flex flex-col overflow-hidden rounded-t-[24px] border-t border-line bg-surface", drag === null && "transition-[height] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)]", inline ? "shrink-0" : "absolute inset-x-0 bottom-0", className)}>
      {bar}
      <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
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
