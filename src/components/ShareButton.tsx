"use client";

import { useState } from "react";
import { QrCode, Share } from "lucide-react";
import { ShareModal } from "@/components/editor/extras";
import { cx } from "@/lib/utils";

/** Opens the share sheet (link, QR code, send). */
export function ShareButton({ url, name, kind = "accent", label = "Share", qr }: { url: string; name: string; kind?: "accent" | "ghost" | "onDark" | "step"; label?: string; qr?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={cx("inline-flex items-center justify-center gap-1.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold",
          kind === "accent" ? "bg-accent text-white hover:brightness-95"
            : kind === "step" ? "shrink-0 bg-subtle text-ink hover:bg-line"
            : kind === "onDark" ? "border border-white/25 px-5 py-3 text-[15px] text-white hover:bg-white/10"
            : "border border-line bg-surface text-ink hover:bg-subtle")}>
        {kind !== "step" && (qr ? <QrCode size={15} /> : <Share size={15} />)} {label}
      </button>
      {open && <ShareModal url={url} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}
