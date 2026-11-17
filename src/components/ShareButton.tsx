"use client";

import { useState } from "react";
import { QrCode, Share2 } from "lucide-react";
import { ShareModal } from "@/components/editor/extras";
import { cx } from "@/lib/utils";

/** Opens the share sheet (link, QR code, send). */
export function ShareButton({ url, name, kind = "accent", label = "Share", qr }: { url: string; name: string; kind?: "accent" | "ghost"; label?: string; qr?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={cx("inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold",
          kind === "accent" ? "bg-accent text-white hover:brightness-95" : "border border-line bg-surface hover:bg-subtle")}>
        {qr ? <QrCode size={15} /> : <Share2 size={15} />} {label}
      </button>
      {open && <ShareModal url={url} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}
