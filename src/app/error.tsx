"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";
import { buttonClass } from "@/components/ui";

/**
 * If something breaks while a screen loads (Figma V3 · Something went wrong):
 * plain words, the page and changes are safe, and a way back.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="flex max-w-lg flex-col items-center gap-4 text-center">
        <Logo className="mb-6" />
        <span aria-hidden className="grid h-16 w-16 place-items-center rounded-[20px] bg-accent-soft font-display text-3xl font-bold text-accent">!</span>
        <h1 className="font-display text-[28px] font-bold leading-tight md:text-[40px]">Something went wrong on our side</h1>
        <p className="text-[15px] text-muted md:text-[17px]">Your page and your changes are safe. Try again in a moment. If it keeps happening, tell us and we will sort it out.</p>
        <div className="mt-2 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
          <button type="button" onClick={reset} className={buttonClass("accent", "min-h-12")}>Try again</button>
          <Link href="/dashboard" className={buttonClass("ghost", "min-h-12")}>Go to Home</Link>
        </div>
      </div>
    </main>
  );
}
