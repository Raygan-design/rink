"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The phone's Back button closes the window on top instead of leaving the page. Each open window adds one
 * history step; Back removes it and closes that window (the newest first).
 *
 * When a window is closed some other way (its button, Escape, or a button that moves to another page), its step
 * is NOT pulled back out: pulling it back at the same moment the page moves on would undo that move. The step is
 * remembered as a spare one instead, and if Back ever lands on it (same address, no window open) it is skipped
 * straight away, so Back never seems to do nothing.
 */
// the last thing focused outside any window: a window that focuses its own input as it draws (autoFocus) would
// otherwise be taken for the thing that opened it, and focus would have nowhere to go back to
let lastOutside: HTMLElement | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("focusin", (e) => {
    const t = e.target as HTMLElement | null;
    if (t && t !== document.body && !t.closest('[aria-modal="true"]')) lastOutside = t;
  });
  // some browsers (Safari, Firefox on a Mac) do not focus a button when it is clicked: remember it from the click
  document.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement | null)?.closest<HTMLElement>("button, a[href], [role=button]");
    if (t && !t.closest('[aria-modal="true"]')) lastOutside = t;
  }, true);
}

type Open = { close: () => void; href: string };
const openWindows: Open[] = [];
const spare: string[] = [];
let listening = false;
function onPop() {
  const top = openWindows.pop();
  if (top) { top.close(); return; }
  const i = spare.lastIndexOf(window.location.href);
  if (i >= 0) { spare.splice(i, 1); window.history.back(); }
}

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
    const active = document.activeElement as HTMLElement | null;
    const before = active && active !== document.body && !box.current?.contains(active) ? active : lastOutside;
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
    const entry: Open = { close: () => close.current?.(), href: "" };
    if (!listening) { window.addEventListener("popstate", onPop); listening = true; }
    // one tick later, so a window that opens and closes in the same moment (React's dev double run) adds no step
    const addStep = window.setTimeout(() => {
      entry.href = window.location.href;
      openWindows.push(entry);
      window.history.pushState(window.history.state, "");
    }, 0);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(addStep);
      document.removeEventListener("keydown", key);
      const at = openWindows.indexOf(entry);
      if (at >= 0) {
        // closed by its own button or Escape (not by Back): its history step stays behind as a spare
        openWindows.splice(at, 1);
        spare.push(entry.href);
      }
      // back to the button that opened it, if it is still on the page
      // a moment later: the page behind is still switched off ("inert") until the window's other cleanups have run
      if (before) window.setTimeout(() => { if (document.contains(before) && !document.activeElement?.closest('[aria-modal="true"]') && !before.closest("[inert]")) before.focus({ preventScroll: true }); }, 60);
    };
  }, [open, box]);
}
