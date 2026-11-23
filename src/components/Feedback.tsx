"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Two bits of "something is happening" feedback for the whole app:
 *
 * 1. A thin bar at the very top as soon as you tap a link to another screen, so a slow page never looks frozen.
 *    It creeps along and finishes when the new screen arrives.
 * 2. A form button that has been pressed shows a spinner and stops answering (data-working, styled in globals.css)
 *    for as long as the server is busy with it. It watches the app's own server calls, so no button needs changing.
 */
function Bars() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const here = `${path}?${search}`;
  const [bar, setBar] = useState<{ w: number; show: boolean; fast: boolean }>({ w: 0, show: false, fast: false });
  const timers = useRef<number[]>([]);
  const running = useRef(false);

  const clear = () => { timers.current.forEach((t) => clearTimeout(t)); timers.current = []; };
  const at = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
  const finish = () => {
    if (!running.current) return;
    running.current = false;
    clear();
    setBar({ w: 100, show: true, fast: true });
    at(220, () => setBar({ w: 100, show: false, fast: true }));
    at(520, () => setBar({ w: 0, show: false, fast: true }));
  };
  const start = () => {
    clear();
    running.current = true;
    setBar({ w: 8, show: true, fast: true });
    at(30, () => setBar({ w: 35, show: true, fast: false }));
    at(900, () => setBar({ w: 62, show: true, fast: false }));
    at(2600, () => setBar({ w: 80, show: true, fast: false }));
    at(9000, finish); // never leave it hanging
  };

  // the new screen arrived
  useEffect(() => { finish(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented && !(e.target as Element | null)?.closest?.("a[href]")) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-no-progress")) return;
      let u: URL;
      try { u = new URL(a.href, location.href); } catch { return; }
      if (u.origin !== location.origin) return;
      if (u.pathname === location.pathname && u.search === location.search) return; // same screen, or only a #part
      start();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      <div className="h-full rounded-r-full bg-accent shadow-[0_0_8px_var(--color-accent)]"
        style={{ width: `${bar.w}%`, opacity: bar.show ? 1 : 0, transition: bar.fast ? "width 160ms ease-out, opacity 260ms ease" : "width 1.6s cubic-bezier(0.1, 0.6, 0.3, 1), opacity 260ms ease" }} />
    </div>
  );
}

/** Marks pressed form buttons as "working" while a server call is in flight. */
function useWorkingButtons() {
  useEffect(() => {
    const marked = new Set<HTMLButtonElement>();
    let inflight = 0;
    let idle: number | undefined;
    const release = () => { marked.forEach((b) => b.removeAttribute("data-working")); marked.clear(); };

    const original = window.fetch;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const init = args[1];
      const req = args[0] instanceof Request ? args[0] : null;
      const headers = new Headers(init?.headers ?? req?.headers);
      const isAction = headers.has("next-action");
      if (isAction) { inflight++; window.clearTimeout(idle); }
      try { return await original(...args); }
      finally {
        if (isAction) {
          inflight--;
          // a moment after the last call finishes (a redirect needs a beat to show the next screen)
          if (inflight <= 0) { inflight = 0; idle = window.setTimeout(release, 250); }
        }
      }
    };

    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement | null;
      const btn = (e.submitter as HTMLButtonElement | null) ?? form?.querySelector<HTMLButtonElement>('button:not([type="button"])') ?? null;
      if (!btn || btn.disabled) return;
      btn.setAttribute("data-working", "");
      marked.add(btn);
      // nothing went to the server (a demo form, or a check that said no): stop the spinner again
      window.setTimeout(() => { if (inflight === 0) release(); }, 600);
      window.setTimeout(release, 20000); // never leave a button stuck
    };
    document.addEventListener("submit", onSubmit, true);
    return () => { document.removeEventListener("submit", onSubmit, true); window.fetch = original; window.clearTimeout(idle); release(); };
  }, []);
}

export function Feedback() {
  useWorkingButtons();
  return <Suspense fallback={null}><Bars /></Suspense>;
}
