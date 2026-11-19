"use client";

import { createElement, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Small motion helpers for the marketing pages. Each one leaves the content
 * fully visible without JavaScript and for people who ask for less motion.
 */

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Smooth, eased scroll to a section (about 700 ms, ease-in-out), below the sticky nav. */
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const nav = document.querySelector<HTMLElement>("[data-marketing-nav]")?.offsetHeight ?? 0;
  const to = el.getBoundingClientRect().top + window.scrollY - nav;
  history.replaceState(null, "", `#${id}`);
  if (reducedMotion()) { window.scrollTo(0, to); return; }
  const from = window.scrollY, d = to - from, start = performance.now(), dur = 700;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    window.scrollTo(0, from + d * ease(t));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Calls back once when the element comes into view. */
export function useInView<T extends Element>(margin = "0px 0px -12% 0px") {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [seen, margin]);
  return [ref, seen] as const;
}

/**
 * Fade-and-rise for a block: each direct child comes in 60 ms after the one
 * before (opacity 0 → 1, 16 px up). Things already on screen when the page
 * loads are left alone, so nothing flickers.
 */
export function Reveal({ as = "div", className, id, children }: { as?: string; className?: string; id?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"idle" | "armed" | "in">("idle");
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.9) return; // already visible
    Array.from(el.children).forEach((c, i) => (c as HTMLElement).style.setProperty("--i", String(i)));
    setState("armed");
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setState("in"); io.disconnect(); } }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const cls = [className, state !== "idle" && "rk-armed", state === "in" && "rk-in"].filter(Boolean).join(" ");
  return createElement(as, { ref, className: cls, id }, children);
}

/** A number that counts up from 0 when it comes into view. */
export function CountUp({ value, format, className }: { value: number; format?: (n: number) => string; className?: string }) {
  const [ref, seen] = useInView<HTMLSpanElement>();
  const [n, setN] = useState(value);
  const armed = useRef(false);
  useEffect(() => {
    if (reducedMotion()) return;
    if (!armed.current) { armed.current = true; const el = ref.current; if (el && el.getBoundingClientRect().top > window.innerHeight) setN(0); }
  }, [ref]);
  useEffect(() => {
    if (!seen || reducedMotion()) { setN(value); return; }
    const start = performance.now(), dur = 1100;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      setN(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, value]);
  return <span ref={ref} className={className}>{format ? format(n) : n.toLocaleString("en-US")}</span>;
}

/** Counts from the old figure to the new one whenever `value` changes (totals in the builder, prices). */
export function Tween({ value, format }: { value: number; format: (n: number) => string }) {
  const [n, setN] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    const from = last.current; last.current = value;
    if (from === value || reducedMotion()) { setN(value); return; }
    const start = performance.now(), dur = 450;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      setN(from + (value - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(n)}</>;
}

/** Adds the spring class for one run of the animation. */
export function spring(el: Element | null) {
  if (!el || reducedMotion()) return;
  el.classList.remove("rk-spring");
  void (el as HTMLElement).offsetWidth;
  el.classList.add("rk-spring");
}
