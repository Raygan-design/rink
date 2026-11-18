"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Check, Loader2 } from "lucide-react";
import { cx } from "@/lib/utils";
import { shortenPublic, type ShortenResult } from "@/app/shorten/actions";
import { CopyButton } from "@/components/CopyButton";

/** Shorten a link with no account. The upsell is the only thing we ask for. */
export function Shortener({ className }: { className?: string }) {
  const [url, setUrl] = useState("");
  const [res, setRes] = useState<ShortenResult | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className={cx("w-full max-w-[720px] text-left", className)}>
      <form
        onSubmit={(e) => { e.preventDefault(); start(async () => setRes(await shortenPublic(url))); }}
        className="flex flex-col gap-2 rounded-[18px] border-2 border-line bg-surface p-2 shadow-[0_10px_28px_rgba(0,0,0,0.08)] focus-within:border-ink sm:flex-row sm:items-center sm:pl-5"
      >
        <input
          value={url}
          onChange={(e) => { setUrl(e.target.value); setRes(null); }}
          placeholder="Paste a long link…"
          aria-label="Link to shorten"
          inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          className="min-w-0 flex-1 bg-transparent px-3 py-3 text-[17px] text-ink outline-none placeholder:text-[#B5B3AA] sm:px-0"
        />
        <button type="submit" disabled={pending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3.5 text-base font-semibold text-white hover:brightness-95 disabled:opacity-70">
          {pending ? <Loader2 size={18} className="animate-spin" /> : null}{pending ? "Shortening…" : "Shorten"}
        </button>
      </form>

      {res && !res.ok && (
        <p role="alert" className="mt-3 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{res.error}</p>
      )}

      {res && res.ok && (
        <div className="mt-4 space-y-3 rounded-[18px] border border-line bg-surface p-4">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ok"><Check size={15} strokeWidth={3} /> Your short link is ready</p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="min-w-0 flex-1 truncate font-display text-xl font-bold">{res.url.replace(/^https?:\/\//, "")}</span>
            <CopyButton text={res.url} label="Copy" className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white" />
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-accent px-4 py-3">
            <BarChart3 size={18} className="shrink-0 text-white" />
            <p className="min-w-0 flex-1 text-sm font-semibold text-white">Want to see who clicks, from where and when? Create a free account to track it.</p>
            <Link href="/signup" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[13px] font-semibold text-accent">
              Create account <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
