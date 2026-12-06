"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * What every window does for people using a keyboard or a screen reader:
 * focus moves into the window when it opens, Tab stays inside it, Escape closes it,
 * and focus goes back to the button that opened it.
 * Pass the window's box as `box`. Leave `onClose` out where Escape is handled elsewhere.
 */
export function useModal(open: boolean, box: RefObject<HTMLElement | null>, onClose?: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    // after the window has drawn: focus the first box to type in, or else the window itself
    const t = window.setTimeout(() => {
      const el = box.current;
      if (!el || el.contains(document.activeElement)) return;
      // on a touch phone don't jump into a text box: that pops the keyboard over the window
      const fine = window.matchMedia("(pointer: fine)").matches;
      const first = fine ? el.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), textarea, select") ?? el.querySelector<HTMLElement>(FOCUSABLE) : null;
      if (first && !first.closest("[data-no-autofocus]")) first.focus({ preventScroll: true });
      else { if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); }
    }, 30);
    const key = (e: KeyboardEvent) => {
      const el = box.current;
      if (!el) return;
      // only the window on top reacts (a window opened from this one handles its own keys)
      const tops = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].filter((d) => d.offsetParent !== null || getComputedStyle(d).position === "fixed");
      const top = tops[tops.length - 1];
      if (top && top !== el && !el.contains(top) && !top.contains(el)) return;
      if (e.key === "Escape" && close.current) { e.stopPropagation(); close.current(); return; }
      if (e.key !== "Tab") return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      if (!el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", key);
      // back to the button that opened it, if it is still on the page
      if (before && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, [open, box]);
}
