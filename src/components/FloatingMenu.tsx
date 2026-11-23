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
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      if (!a) return;
      const h = box.current?.offsetHeight ?? 0;
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, a.right - width));
      const below = a.bottom + 6;
      const top = below + h > window.innerHeight - 8 && a.top - 6 - h > 8 ? a.top - 6 - h : below;
      setPos({ top, left });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, anchorRef, width, children]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const scroll = () => onClose();
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", scroll, true);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); window.removeEventListener("scroll", scroll, true); };
  }, [open, onClose, anchorRef]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div ref={box} role="menu" style={{ position: "fixed", top: pos?.top ?? -9999, left: pos?.left ?? -9999, width, zIndex: 60, visibility: pos ? "visible" : "hidden" }}
      className="rounded-[14px] border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(20,19,15,0.16)]">
      {children}
    </div>,
    document.body,
  );
}
