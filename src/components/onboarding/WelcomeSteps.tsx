"use client";

import { useState } from "react";
import { Check, ChevronRight, Download } from "lucide-react";
import QRCode from "qrcode";
import { BrandTile } from "@/components/BrandIcon";

/**
 * "Do these next" on You are live (Figma E4). Each row is one tap: the two
 * bios copy a link (and say where to paste it), WhatsApp opens with a message.
 */
export interface WelcomeStep { k: string; title: string; body: string; copy?: string; where?: string; href?: string }

export function WelcomeSteps({ steps }: { steps: WelcomeStep[] }) {
  const [done, setDone] = useState<string | null>(null);
  const row = "flex w-full items-center gap-3 rounded-xl bg-white/[0.08] px-3 py-3 text-left hover:bg-white/[0.12]";
  return (
    <ul className="space-y-3">
      {steps.map((s) => {
        const inner = (
          <>
            <BrandTile k={s.k} size={30} radius={8} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{s.title}</span>
              <span className="block text-xs text-white/55">{done === s.k ? <span className="inline-flex items-center gap-1 text-[#7CE3A9]"><Check size={12} /> Copied. {s.where}</span> : s.body}</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-white/50" />
          </>
        );
        return (
          <li key={s.k}>
            {s.copy
              ? <button type="button" className={row} onClick={async () => { try { await navigator.clipboard.writeText(s.copy!); setDone(s.k); } catch { /* blocked */ } }}>{inner}</button>
              : <a href={s.href} target="_blank" rel="noopener noreferrer" className={row}>{inner}</a>}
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
