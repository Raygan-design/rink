"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Drag cards around on the page itself (Figma B · "Drag to rearrange").
 *
 * Computer: press on a card and move the mouse a little; it lifts and follows.
 * Phone: hold a card still for a moment (~0.35s, a small buzz on Android),
 * then drag. A quick tap still opens the card and a normal swipe still scrolls.
 *
 * While dragging, a lifted copy follows the pointer, the card's own spot shows
 * a dashed outline, and the other cards make room as you go. The page scrolls
 * by itself near the top and bottom edges. Letting go saves the new order.
 *
 * Cards are found by their `data-card` id inside `root`.
 */
export function useCardDrag({ root, scroller, enabled, onMove, onDrop, attr = "card" }: {
  root: RefObject<HTMLElement | null>;
  /** the box that scrolls on a computer; the window scrolls on a phone */
  scroller: RefObject<HTMLElement | null>;
  enabled: boolean;
  /** put `id` just before (or after) the card `over` */
  onMove: (id: string, over: string, after: boolean) => void;
  onDrop: (id: string) => void;
  /** what marks a draggable thing: data-card (cards on the page) or e.g. data-chip (icons) */
  attr?: string;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const cbs = useRef({ onMove, onDrop });
  cbs.current = { onMove, onDrop };

  useEffect(() => {
    const host = root.current;
    if (!host || !enabled) return;

    type State = {
      id: string; el: HTMLElement; type: string; sx: number; sy: number; x: number; y: number;
      live: boolean; timer?: number; ghost?: HTMLElement; gx: number; gy: number; scale: number; raf?: number;
    };
    let s: State | null = null;

    const scrollBox = () => {
      const b = scroller.current;
      return b && b.scrollHeight > b.clientHeight + 2 && getComputedStyle(b).overflowY !== "visible" ? b : null;
    };

    const lift = () => {
      if (!s) return;
      s.live = true;
      navigator.vibrate?.(12);
      const r = s.el.getBoundingClientRect();
      const scale = r.width / (s.el.offsetWidth || r.width);
      s.scale = scale;
      s.gx = s.x - r.left; s.gy = s.y - r.top;
      // a copy that follows the pointer, laid out at the card's real size and
      // shrunk the same way as the preview, so it looks exactly like the card
      const g = document.createElement("div");
      g.className = "page-preview card-ghost";
      const cs = getComputedStyle(s.el);
      Object.assign(g.style, {
        position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${s.el.offsetWidth}px`,
        zIndex: "9999", pointerEvents: "none", transformOrigin: "0 0",
        fontFamily: cs.fontFamily, color: cs.color, lineHeight: cs.lineHeight,
      } as CSSStyleDeclaration);
      s.el.classList.remove("card-holding");
      const copy = s.el.cloneNode(true) as HTMLElement;
      copy.removeAttribute(`data-${attr}`);
      copy.querySelectorAll("[data-no-drag]").forEach((n) => n.remove());
      copy.style.margin = "0";
      copy.style.outline = "none";
      copy.style.opacity = "1";
      copy.style.height = `${s.el.offsetHeight}px`;
      g.appendChild(copy);
      document.body.appendChild(g);
      s.ghost = g;
      place();
      setDragging(s.id);
      document.documentElement.classList.add("cards-dragging");
      tick();
    };

    const place = () => {
      if (!s?.ghost) return;
      const left = s.x - s.gx, top = s.y - s.gy;
      s.ghost.style.left = `${left}px`;
      s.ghost.style.top = `${top}px`;
      s.ghost.style.transform = `scale(${s.scale})`;
    };

    // where the dragged card should go, from the card under the pointer
    const hover = () => {
      if (!s?.live) return;
      const under = document.elementFromPoint(s.x, s.y)?.closest<HTMLElement>(`[data-${attr}]`);
      if (!under || !host.contains(under) || under.getAttribute(`data-${attr}`) === s.id) return;
      const r = under.getBoundingClientRect();
      const wide = r.width > host.getBoundingClientRect().width * 0.6;
      const after = wide ? s.y > r.top + r.height / 2 : s.x > r.left + r.width / 2;
      cbs.current.onMove(s.id, under.getAttribute(`data-${attr}`)!, after);
    };

    // scroll by itself near the top and bottom edges
    const tick = () => {
      if (!s?.live) return;
      const box = scrollBox();
      const top = box ? box.getBoundingClientRect().top : 0;
      const bottom = box ? box.getBoundingClientRect().bottom : window.innerHeight;
      const edge = 72;
      let dy = 0;
      if (s.y < top + edge) dy = -Math.ceil((top + edge - s.y) / 6);
      else if (s.y > bottom - edge) dy = Math.ceil((s.y - (bottom - edge)) / 6);
      if (dy) { if (box) box.scrollTop += dy; else window.scrollBy(0, dy); hover(); }
      s.raf = requestAnimationFrame(tick);
    };

    const end = (drop: boolean) => {
      if (!s) return;
      const was = s;
      s = null;
      window.clearTimeout(was.timer);
      was.el.classList.remove("card-holding");
      if (was.raf) cancelAnimationFrame(was.raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("touchmove", hold);
      if (!was.live) return;
      // settle the copy onto the card's new spot, then remove it
      const g = was.ghost;
      if (g) {
        const r = was.el.isConnected ? was.el.getBoundingClientRect() : null;
        if (r) {
          g.style.transition = "left 160ms ease, top 160ms ease, transform 160ms ease, box-shadow 160ms ease";
          g.style.left = `${r.left}px`; g.style.top = `${r.top}px`;
          g.classList.add("card-ghost-drop");
        }
        window.setTimeout(() => g.remove(), r ? 170 : 0);
      }
      setDragging(null);
      document.documentElement.classList.remove("cards-dragging");
      // the release would otherwise count as a tap that opens the card
      const swallow = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
      if (drop) cbs.current.onDrop(was.id);
    };

    const move = (e: PointerEvent) => {
      if (!s) return;
      s.x = e.clientX; s.y = e.clientY;
      const far = Math.hypot(s.x - s.sx, s.y - s.sy);
      if (!s.live) {
        if (s.type === "touch") { if (far > 8) end(false); }  // it's a swipe: let it scroll
        else if (far > 6) lift();
        return;
      }
      place();
      hover();
    };
    const up = () => end(true);
    const cancel = () => end(false);
    // once a card is lifted on a phone, the finger moves the card, not the page
    const hold = (e: TouchEvent) => { if (s?.live) e.preventDefault(); };

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || s) return;
      const t = e.target as HTMLElement;
      if (t.closest("[data-no-drag], input, textarea, select, button")) return;
      const el = t.closest<HTMLElement>(`[data-${attr}]`);
      const elId = el?.getAttribute(`data-${attr}`);
      if (!el || !host.contains(el) || !elId) return;
      s = { id: elId, el, type: e.pointerType, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, live: false, gx: 0, gy: 0, scale: 1 };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      if (e.pointerType === "touch") {
        window.addEventListener("touchmove", hold, { passive: false });
        el.classList.add("card-holding");
        s.timer = window.setTimeout(lift, 350);
      }
    };
    const noMenu = (e: Event) => { if (s) e.preventDefault(); };
    const noNative = (e: DragEvent) => e.preventDefault();

    host.addEventListener("pointerdown", down);
    host.addEventListener("contextmenu", noMenu);
    host.addEventListener("dragstart", noNative);
    return () => {
      end(false);
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("contextmenu", noMenu);
      host.removeEventListener("dragstart", noNative);
    };
  }, [root, scroller, enabled, attr]);

  return dragging;
}
