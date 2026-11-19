"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/LogoMark";

/**
 * rinkbio.com/reagansbabe (Figma P4). It is the link in every example on the
 * site (the landing page, QR codes, sample invoices), so anyone who scans or
 * types it lands here, learns the person is made up, and is sent on to Rink.
 */
export function SampleRedirect() {
  const [left, setLeft] = useState(5);
  useEffect(() => {
    if (left <= 0) { window.location.replace("/"); return; }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <main className="grid min-h-dvh place-items-center bg-accent-soft px-5 py-10">
      <section className="flex w-full max-w-[440px] flex-col items-center gap-3.5 rounded-[28px] bg-surface px-7 pb-7 pt-8 text-center shadow-[0_12px_32px_rgba(0,0,0,0.08)]">
        <Link href="/" aria-label="Rink"><LogoMark size={36} tile /></Link>
        <span className="grid h-[72px] w-[72px] place-items-center rounded-full bg-accent/90 font-display text-[30px] font-bold text-white" aria-hidden>R</span>
        <h1 className="font-display text-[26px] font-bold leading-tight">Reagan’s Babe isn&apos;t real.</h1>
        <p className="text-[15px] leading-relaxed text-muted">We made Reagan’s Babe up to show off what a Rink page can do. You, on the other hand, are very real, and your page can be live in two minutes.</p>
        <Link href="/signup" className="mt-1 grid h-12 w-full place-items-center rounded-[14px] bg-accent text-[15px] font-semibold text-white hover:brightness-95">Make my page</Link>
        <p className="text-[13px] font-medium text-muted" aria-live="polite">Taking you to rinkbio.com in {Math.max(0, left)}…</p>
      </section>
    </main>
  );
}
