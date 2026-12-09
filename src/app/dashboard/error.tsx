"use client";

import { useEffect } from "react";
import { buttonClass } from "@/components/ui";

/**
 * If a dashboard screen breaks while it loads: plain words, nothing is lost, and a way to try again.
 * It sits inside the dashboard, so the menu stays (the full-page version is src/app/error.tsx).
 */
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="grid min-h-[60dvh] place-items-center px-6">
      <div className="flex max-w-lg flex-col items-center gap-4 text-center">
        <span aria-hidden className="grid h-16 w-16 place-items-center rounded-[20px] bg-accent-soft font-display text-3xl font-bold text-accent">!</span>
        <h1 className="font-display text-[24px] font-bold leading-tight md:text-[32px]">Something went wrong on our side</h1>
        <p className="text-[15px] text-muted">Your page and your changes are safe. Try again in a moment.</p>
        <button type="button" onClick={reset} className={buttonClass("accent", "mt-2 min-h-12")}>Try again</button>
      </div>
    </div>
  );
}
