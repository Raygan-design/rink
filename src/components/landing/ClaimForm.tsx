"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { cx } from "@/lib/utils";

export const CLAIM_KEY = "rink:claim";

/** "rinkbio.com/[yourname] Claim your link": keeps the name and carries it through sign-up. */
export function ClaimForm({ dark, className }: { dark?: boolean; className?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const clean = (v: string) => v.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 30);
  return (
    <form
      className={cx("flex w-full max-w-[560px] flex-col gap-2 rounded-[18px] border border-line bg-surface p-2 shadow-[0_10px_28px_rgba(0,0,0,0.08)] sm:flex-row sm:items-center sm:pl-5", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const n = clean(name);
        try { if (n) localStorage.setItem(CLAIM_KEY, n); } catch {}
        router.push(n ? `/signup?claim=${encodeURIComponent(n)}` : "/signup");
      }}
    >
      <label className="flex min-w-0 flex-1 items-center px-3 py-2.5 text-[17px] sm:px-0">
        <span className="shrink-0 font-medium text-muted">{BRAND.host}/</span>
        <input value={name} onChange={(e) => setName(clean(e.target.value))} placeholder="yourname" aria-label="Your name for your link"
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
          className="min-w-0 flex-1 bg-transparent font-semibold text-ink outline-none placeholder:text-[#B5B3AA]" />
      </label>
      <button type="submit" className={cx("inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-base font-semibold text-white hover:brightness-95", dark ? "bg-ink" : "bg-accent")}>
        Claim your link <ArrowRight size={18} />
      </button>
    </form>
  );
}
