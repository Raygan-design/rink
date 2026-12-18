"use client";

import { useState } from "react";
import { Share } from "lucide-react";
import { LogoMark } from "@/components/LogoMark";
import dynamic from "next/dynamic";

// loaded only when Share is tapped, so the QR code library stays out of every visitor's download
const ShareModal = dynamic(() => import("@/components/editor/extras").then((m) => m.ShareModal), { ssr: false });

/**
 * The bar at the top of a page visitors open (Figma P1): the Rink logo on the
 * left (it opens rinkbio.com), Share on the right.
 */
export function PageTopBar({ url, name }: { url: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center pb-[18px]">
      <a href="/" aria-label="Made with Rink" className="grid h-11 min-w-11 place-items-center rounded-lg"><LogoMark size={30} tile /></a>
      <button type="button" onClick={() => setOpen(true)} aria-label="Share this page"
        className="ml-auto grid h-11 w-11 place-items-center rounded-full bg-white/85 text-ink shadow-[0_2px_6px_rgba(0,0,0,0.06)] hover:bg-white">
        <Share size={17} />
      </button>
      {open && <ShareModal url={url} name={name} title="Share this page" qr={false} onClose={() => setOpen(false)} />}
    </div>
  );
}
