"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, QrCode, X } from "lucide-react";
import { copyText } from "@/lib/copy";
import { cx } from "@/lib/utils";

/**
 * Right after you shorten a link: the new link, big, with a Copy button, so you don't have to hunt for it in the list.
 * "Close" takes it away (and the ?new= part of the address with it).
 */
export function NewLinkCard({ short, onQr }: { short: string; onQr?: () => void }) {
  const [copied, setCopied] = useState(false);
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const copy = async () => {
    if (await copyText(short)) { setCopied(true); setTimeout(() => setCopied(false), 2200); }
    else window.prompt("Copy your link:", short);
  };
  const close = () => {
    setHidden(true);
    const u = new URL(window.location.href);
    u.searchParams.delete("new");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  };
  return (
    <div role="status" className="rise relative flex flex-col gap-3 rounded-[20px] border border-[#A6F4C5] bg-ok-soft p-4 pr-12 sm:flex-row sm:items-center sm:gap-4 sm:p-5 sm:pr-14">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ok text-white"><Check size={20} strokeWidth={3} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ok-ink">Your short link is ready</p>
        <p className="mt-0.5 break-all font-display text-[20px] font-bold leading-tight text-ink sm:text-[22px]">{short.replace(/^https?:\/\//, "")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={copy}
          className={cx("inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white", copied ? "bg-ok" : "bg-ink hover:brightness-125")}>
          {copied ? <><Check size={16} strokeWidth={3} /> Copied</> : <><Copy size={16} /> Copy link</>}
        </button>
        {onQr && <button type="button" onClick={onQr} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold hover:bg-app"><QrCode size={16} /> QR code</button>}
        <a href={short} target="_blank" rel="noreferrer" data-no-progress className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold hover:bg-app"><ExternalLink size={16} /> Test it</a>
      </div>
      <button type="button" onClick={close} aria-label="Close" className="hit absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-ok-ink hover:bg-white/60 sm:right-4 sm:top-4"><X size={17} /></button>
    </div>
  );
}
