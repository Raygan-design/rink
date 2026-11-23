"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { DONE } from "@/lib/done";

/** Shows "Invoice deleted" and the like for a few seconds after an action sends you to another screen. */
function Notice() {
  const sp = useSearchParams();
  const path = usePathname();
  const key = sp.get("done");
  const n = Math.min(500, Math.max(1, parseInt(sp.get("n") ?? "1", 10) || 1));
  const [shown, setShown] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    const say = key ? DONE[key] : undefined;
    if (!say) return;
    setShown({ id: Date.now(), text: say(n) });
    // take it out of the address, so a refresh or a copied link doesn't show it again
    const u = new URL(window.location.href);
    u.searchParams.delete("done");
    u.searchParams.delete("n");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  }, [key, n, path]);

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), 4000);
    return () => clearTimeout(t);
  }, [shown]);

  if (!shown) return null;
  return (
    <div key={shown.id} role="status" aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-40 z-[70] flex justify-center px-4 md:bottom-6">
      <div className="flex items-center gap-2.5 rounded-[14px] bg-ink px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(20,19,15,0.25)]">
        <Check size={16} strokeWidth={3} className="shrink-0 text-[#7CE3A9]" /> {shown.text}
      </div>
    </div>
  );
}

export function DoneToast() {
  return <Suspense fallback={null}><Notice /></Suspense>;
}
