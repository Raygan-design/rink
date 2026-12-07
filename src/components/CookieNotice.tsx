"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CONSENT_COOKIE, CONSENT_EVENT, hidesNotice, parseConsent, type Consent } from "@/lib/consent";

function choose(c: Consent) {
  document.cookie = `${CONSENT_COOKIE}=${c}; path=/; max-age=31536000; samesite=lax`;
  // "Only essential" also removes the optional "seen this page" cookie that may already be there
  if (c === "essential") document.cookie = "rink_seen=; path=/; max-age=0; samesite=lax";
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

/** Small notice at the bottom of public pages. Shows until the visitor picks; the choice lasts 12 months. */
export function CookieNotice() {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const sync = () => setOpen(parseConsent(document.cookie) === null);
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    return () => window.removeEventListener(CONSENT_EVENT, sync);
  }, []);

  const shown = open && !hidesNotice(path);
  const box = useRef<HTMLDivElement>(null);

  // while the notice is up, tell the page how much room it takes (--cookie-h), so the bottom of the page can be scrolled clear of it
  useEffect(() => {
    const root = document.documentElement;
    const el = box.current;
    if (!shown || !el) { root.style.removeProperty("--cookie-h"); return; }
    const measure = () => { root.style.setProperty("--cookie-h", `${Math.ceil(window.innerHeight - el.getBoundingClientRect().top)}px`); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); root.style.removeProperty("--cookie-h"); };
  }, [shown]);

  if (!shown) return null;
  return (
    <div ref={box} role="dialog" aria-label="Cookies" className="fixed inset-x-2 bottom-2 z-[60] mx-auto flex max-w-[880px] flex-col gap-2 rounded-2xl border border-line bg-surface p-2.5 shadow-[0_8px_24px_-4px_rgba(24,29,39,0.12)] sm:inset-x-3 sm:bottom-6 sm:flex-row sm:items-center sm:gap-6 sm:px-5 sm:py-[18px] print:hidden">
      <div className="min-w-0 flex-1">
        {/* phones: one short line; the full words are on the Privacy page */}
        <p className="px-1 text-xs leading-4 text-muted sm:hidden">
          Optional cookies remember the pages you visit.{" "}
          <Link href="/privacy" className="hit font-semibold text-ink underline">Privacy page</Link>
        </p>
        <p className="hidden text-[15px] font-semibold text-ink sm:block">Cookies on Rink</p>
        <p className="mt-1 hidden text-[13px] leading-[1.45] text-muted sm:block">
          We use a sign-in cookie and a time-zone cookie to make Rink work. With your OK we also remember which pages you have visited, so creators can welcome you back. Nothing is sold or shared. Read our{" "}
          <Link href="/privacy" className="relative font-semibold text-ink underline after:absolute after:inset-x-0 after:-inset-y-3.5 after:content-['']">Privacy page</Link>.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 sm:shrink-0 sm:gap-2.5">
        <button type="button" onClick={() => choose("essential")} className="min-h-11 min-w-[8rem] flex-1 rounded-[10px] border border-[#d5d7da] bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-subtle sm:flex-none">Essential only</button>
        <button type="button" onClick={() => choose("all")} className="min-h-11 min-w-[8rem] flex-1 rounded-[10px] bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 sm:flex-none">Accept all</button>
      </div>
    </div>
  );
}

/** A link for the Privacy page: shows the notice again so the choice can be changed. */
export function CookieChoicesLink() {
  return (
    <button type="button" className="relative font-semibold text-ink underline after:absolute after:inset-x-0 after:-inset-y-3.5 after:content-['']" onClick={() => { document.cookie = `${CONSENT_COOKIE}=; path=/; max-age=0; samesite=lax`; window.dispatchEvent(new Event(CONSENT_EVENT)); }}>
      Change your cookie choices
    </button>
  );
}
