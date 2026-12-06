"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

/**
 * Every window, panel and pop-up menu that has more inside than fits on the screen says so:
 * the bottom edge fades and a small "More below" pill sits over it. A tap on the pill scrolls down.
 * The editors' bottom panels (always scrollable, always on screen) get the fade only.
 * Mounted once in the root layout; it finds the scroll areas itself, so no window needs to opt in.
 */
const SCOPE = "[role=dialog], [role=menu], [role=listbox], [data-scroll-hint], [data-sheet]";

type Hint = { key: number; left: number; bottom: number; width: number; bg: string; radius: string; pill: boolean; el: HTMLElement };

/** The colour behind an element (its own, or the nearest parent's that has one). */
const bgOf = (el: HTMLElement | null): string => {
  while (el) { const c = getComputedStyle(el).backgroundColor; if (c && c !== "transparent" && !c.endsWith(", 0)")) return c; el = el.parentElement; }
  return "rgb(255, 255, 255)";
};

export function ScrollHints() {
  const [hints, setHints] = useState<Hint[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const ids = new WeakMap<HTMLElement, number>();
    let next = 1;
    let raf = 0;

    const check = () => {
      raf = 0;
      const found: Hint[] = [];
      // while a window is open, only what is inside the top one (the page behind it is covered)
      const modals = [...document.querySelectorAll<HTMLElement>("[aria-modal=true]")].filter((m) => m.getClientRects().length > 0);
      const top = modals[modals.length - 1];
      const roots = [...document.querySelectorAll<HTMLElement>(SCOPE)].filter((r) => !top || top.contains(r) || r.contains(top) || (r.matches("[role=menu], [role=listbox]") && !top.contains(r) && +getComputedStyle(r).zIndex > 50));
      const seen = new Set<HTMLElement>();
      roots.forEach((root) => {
        const list = [root, ...root.querySelectorAll<HTMLElement>("*")];
        for (const el of list) {
          if (seen.has(el)) continue;
          if (top && !top.contains(el) && !el.contains(top)) { if (el.dataset.more) delete el.dataset.more; continue; }
          seen.add(el);
          if (el.scrollHeight <= el.clientHeight + 4 || el.clientHeight < 80) { if (el.dataset.more) delete el.dataset.more; continue; }
          const oy = getComputedStyle(el).overflowY;
          if (oy !== "auto" && oy !== "scroll") { if (el.dataset.more) delete el.dataset.more; continue; }
          const left = el.scrollHeight - el.clientHeight - el.scrollTop;
          if (left > 12) {
            el.dataset.more = "below";
            const r = el.getBoundingClientRect();
            // only when the bottom of the area is on the screen (a sheet half off the screen shows its own edge)
            if (r.bottom <= window.innerHeight + 1 && r.height > 120) {
              if (!ids.has(el)) ids.set(el, next++);
              found.push({ key: ids.get(el)!, left: r.left, width: r.width, bottom: window.innerHeight - r.bottom, bg: bgOf(el), radius: `0 0 ${getComputedStyle(el).borderBottomRightRadius} ${getComputedStyle(el).borderBottomLeftRadius}`, pill: !!el.closest("[role=dialog], [role=listbox], [data-scroll-hint]") || el.matches("[role=menu]"), el });
            }
          } else if (el.dataset.more) delete el.dataset.more;
        }
      });
      setHints((old) => (old.length === found.length && old.every((h, i) => h.key === found[i].key && Math.abs(h.bottom - found[i].bottom) < 1 && Math.abs(h.left - found[i].left) < 1 && h.width === found[i].width) ? old : found));
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(check); };

    const mo = new MutationObserver(soon);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "open"] });
    document.addEventListener("scroll", soon, true);
    window.addEventListener("resize", soon);
    const tick = setInterval(soon, 600); // panels that slide or grow without changing the page
    soon();
    return () => { mo.disconnect(); document.removeEventListener("scroll", soon, true); window.removeEventListener("resize", soon); clearInterval(tick); cancelAnimationFrame(raf); };
  }, []);

  if (!mounted || hints.length === 0) return null;
  return createPortal(
    <>
      {hints.map((h) => (
        <div key={h.key}>
        <div aria-hidden className="pointer-events-none fixed z-[69] h-14" style={{ left: h.left, width: h.width, bottom: h.bottom, background: `linear-gradient(to bottom, transparent, ${h.bg})`, borderRadius: h.radius }} />
        {h.pill && <button type="button" data-scroll-hint-pill
          onClick={() => h.el.scrollBy({ top: Math.round(h.el.clientHeight * 0.7), behavior: "smooth" })}
          style={{ left: h.left + h.width / 2, bottom: h.bottom + 10 }}
          className="fixed z-[70] inline-flex h-8 -translate-x-1/2 items-center justify-center gap-1 rounded-full border border-line bg-surface pl-3 pr-2.5 text-xs font-semibold leading-none text-ink shadow-[0_4px_14px_rgba(20,19,15,0.16)]">
          More below <ChevronDown size={14} strokeWidth={2.5} aria-hidden />
        </button>}
        </div>
      ))}
    </>,
    document.body,
  );
}
