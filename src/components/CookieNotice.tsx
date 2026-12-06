"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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

  if (!open || hidesNotice(path)) return null;
  return (
    <div role="dialog" aria-label="Cookies" className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-[880px] flex-col gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_8px_24px_-4px_rgba(24,29,39,0.12)] sm:bottom-6 sm:flex-row sm:items-center sm:gap-6 sm:px-5 sm:py-[18px] print:hidden">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-ink">Cookies on Rink</p>
        <p className="mt-1 text-[13px] leading-[1.45] text-muted">
          We use a sign-in cookie and a time-zone cookie to make Rink work. With your OK we also remember which pages you have visited, so creators can welcome you back. Nothing is sold or shared. Read our{" "}
          <Link href="/privacy" className="font-semibold text-ink underline">Privacy page</Link>.
        </p>
      </div>
      <div className="flex gap-2.5 sm:shrink-0">
        <button type="button" onClick={() => choose("essential")} className="min-h-11 flex-1 rounded-[10px] border border-[#d5d7da] bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-subtle sm:flex-none">Only essential</button>
        <button type="button" onClick={() => choose("all")} className="min-h-11 flex-1 rounded-[10px] bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 sm:flex-none">Accept all</button>
      </div>
    </div>
  );
}

/** A link for the Privacy page: shows the notice again so the choice can be changed. */
export function CookieChoicesLink() {
  return (
    <button type="button" className="font-semibold text-ink underline" onClick={() => { document.cookie = `${CONSENT_COOKIE}=; path=/; max-age=0; samesite=lax`; window.dispatchEvent(new Event(CONSENT_EVENT)); }}>
      Change your cookie choice
    </button>
  );
}
