"use client";

import { useState } from "react";
import Link from "next/link";
import { Copy } from "lucide-react";
import { cx } from "@/lib/utils";
import { ArrowDown, Check, ChevronRight, Download } from "lucide-react";
import QRCode from "qrcode";
import { BrandTile } from "@/components/BrandIcon";

/**
 * "Do these next" on You are live (Figma E4). Each row is one tap: the two
 * bios copy a link (and say where to paste it), WhatsApp opens with a message.
 */
/**
 * Copies text, falling back to the old way when the clipboard is blocked
 * (some in-app browsers block it). True when it worked.
 */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* try the old way */ }
  try {
    const t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  } catch { return false; }
}

export interface WelcomeStep { k: string; title: string; body: string; copy?: string; where?: string; href?: string }

/**
 * You are live, guided (Figma E4 · after copying). Most people stopped here
 * not knowing what to do, so it shows them: everything rises in, the link box
 * glows with "Start here · copy your link", and after each step the next one
 * lights up with a "Next" pill. A line counts what's done, and once anything is
 * done "Keep editing my page" gently pulses.
 */
export function WelcomeGuide({ url, shown, steps, editHref, qr }: { url: string; shown: string; steps: WelcomeStep[]; editHref: string; qr: React.ReactNode }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [blocked, setBlocked] = useState(false);
  const mark = (k: string) => setDone((d) => new Set(d).add(k));
  const copied = done.has("link");
  const order = ["link", ...steps.map((s) => s.k)];
  const next = order.find((k) => !done.has(k));
  const count = done.size;
  return (
    <div>
      <div className="rise relative mt-11" style={{ animationDelay: "240ms" }}>
        {/* the tag that says where to start, then what's next */}
        <span className={cx("absolute -top-7 left-3 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold shadow-lg",
          copied ? "bg-[#1F9D6B] text-white" : "nudge bg-white text-ink")}>
          {copied ? <><Check size={13} /> Copied. Next: add it to your bio <ArrowDown size={13} /></> : blocked ? <>Hold the link to copy it <ArrowDown size={13} /></> : <>Start here · copy your link <ArrowDown size={13} /></>}
        </span>
        <div className={cx("flex items-center gap-2 rounded-2xl bg-white/[0.08] py-2.5 pl-4 pr-2.5", next === "link" && "glow")}>
          <a href={url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-display text-xl font-bold hover:underline">{shown}</a>
          <button type="button" onClick={async () => { if (await copyText(url)) { mark("link"); setBlocked(false); } else setBlocked(true); }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-white">
            {copied ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}
          </button>
        </div>
      </div>
      <div className="rise mb-3 mt-6 flex items-center gap-3" style={{ animationDelay: "360ms" }}>
        <p className="text-[13px] font-semibold text-white/55">Do these next</p>
        <span className="flex-1" />
        <span className="text-[12px] font-semibold text-white/70">{count} of {order.length} done</span>
        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10"><i className="block h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${(count / order.length) * 100}%` }} /></span>
      </div>
      <WelcomeSteps steps={steps} done={done} next={next} onDone={mark} />
      <div className="rise mt-7 flex flex-wrap items-center gap-3" style={{ animationDelay: "720ms" }}>
        <Link href={editHref} className={cx("rounded-xl bg-white px-4 py-3 text-sm font-semibold text-ink", count > 0 && "pulse-ring")}>Keep editing my page</Link>
        {qr}
      </div>
    </div>
  );
}

export function WelcomeSteps({ steps, done: doneSet, next, onDone }: { steps: WelcomeStep[]; done?: Set<string>; next?: string; onDone?: (k: string) => void }) {
  const [done, setDone] = useState<string | null>(null);
  const row = "relative flex w-full items-center gap-3 rounded-xl bg-white/[0.08] px-3 py-3 text-left hover:bg-white/[0.12]";
  return (
    <ul className="space-y-3">
      {steps.map((s, i) => {
        const isNext = next === s.k;
        const ticked = doneSet?.has(s.k);
        const inner = (
          <>
            <BrandTile k={s.k} size={30} radius={8} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-sm font-semibold">{s.title}
                {isNext && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Next</span>}
                {ticked && <Check size={14} className="text-[#7CE3A9]" />}
              </span>
              <span className="block text-xs text-white/55">{done === s.k ? <span className="inline-flex items-center gap-1 text-[#7CE3A9]"><Check size={12} /> Copied. {s.where}</span> : s.body}</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-white/50" />
          </>
        );
        return (
          <li key={s.k} className="rise" style={{ animationDelay: `${440 + i * 90}ms` }}>
            {s.copy
              ? <button type="button" className={cx(row, isNext && "glow")} onClick={async () => { if (await copyText(s.copy!)) { setDone(s.k); onDone?.(s.k); } }}>{inner}</button>
              : <a href={s.href} target="_blank" rel="noopener noreferrer" onClick={() => onDone?.(s.k)} className={cx(row, isNext && "glow")}>{inner}</a>}
          </li>
        );
      })}
    </ul>
  );
}

/** Saves the page's QR code as a picture, for flyers and posters. */
export function QrDownload({ url, name }: { url: string; name: string }) {
  const save = async () => {
    const data = await QRCode.toDataURL(url, { margin: 2, width: 1024, color: { dark: "#14130F", light: "#FFFFFF" } });
    const a = document.createElement("a");
    a.href = data; a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "rink"}-qr.png`;
    a.click();
  };
  return (
    <button type="button" onClick={save} className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-4 py-3 text-sm font-semibold hover:bg-white/10">
      <Download size={15} /> Download QR
    </button>
  );
}
