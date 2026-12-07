"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * A menu that opens under a button (the "..." on a table row) but is drawn on top of the whole page, so a card
 * with overflow-hidden can never cut it off. Opens upward when there is no room below. Closes when you tap
 * outside it, press Escape, or scroll the page.
 */
export function FloatingMenu({ anchorRef, open, onClose, width = 208, children }: {
  anchorRef: RefObject<HTMLElement | null>; open: boolean; onClose: () => void; width?: number; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; maxH: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      if (!a) return;
      const h = box.current?.scrollHeight ?? 0;
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, a.right - width));
      const below = a.bottom + 6;
      const roomBelow = window.innerHeight - 8 - below;
      const roomAbove = a.top - 6 - 8;
      // open where there is room; a long menu gets its own scrollbar instead of running off the screen
      const up = h > roomBelow && roomAbove > roomBelow;
      const maxH = Math.max(120, up ? roomAbove : roomBelow);
      const top = up ? a.top - 6 - Math.min(h, maxH) : below;
      setPos({ top, left, maxH });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, anchorRef, width, children]);

  useEffect(() => {
    if (!open) return;
    // plain buttons inside the menu are menu items for a screen reader
    box.current?.querySelectorAll("button:not([role])").forEach((b) => b.setAttribute("role", "menuitem"));
    const away = (e: MouseEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    // keys: Escape closes (back on the button), arrows move between the items, Tab leaves and closes
    const items = () => [...(box.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled])") ?? [])];
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); anchorRef.current?.focus(); return; }
      if (!box.current?.contains(document.activeElement)) return;
      if (e.key === "Tab") { onClose(); anchorRef.current?.focus(); return; }
      if (e.key === "Home" || e.key === "End") { e.preventDefault(); const l = items(); l[e.key === "Home" ? 0 : l.length - 1]?.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const list = items(); const at = list.indexOf(document.activeElement as HTMLElement);
      list[(at + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
    };
    // opened from the keyboard: start on the first item
    const t = window.setTimeout(() => { if (document.activeElement === anchorRef.current) items()[0]?.focus({ preventScroll: true }); }, 30);
    const scroll = (e: Event) => { if (box.current?.contains(e.target as Node)) return; onClose(); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", scroll, true);
    return () => { window.clearTimeout(t); document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); window.removeEventListener("scroll", scroll, true); };
  }, [open, onClose, anchorRef]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div ref={box} role="menu" style={{ position: "fixed", top: pos?.top ?? -9999, left: pos?.left ?? -9999, width, zIndex: 60, visibility: pos ? "visible" : "hidden", maxHeight: pos?.maxH }}
      className="overflow-y-auto overscroll-contain rounded-[14px] border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(20,19,15,0.16)]">
      {children}
    </div>,
    document.body,
  );
}
