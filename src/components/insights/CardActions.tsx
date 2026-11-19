"use client";

import { useState } from "react";
import { Copy, Pause, Play, QrCode } from "lucide-react";
import { toggleLink } from "@/app/dashboard/actions";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { ShareModal } from "@/components/editor/extras";

const btn = "inline-flex h-[34px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-semibold hover:bg-app";

/** Top bar of one card's Insights (Figma D5): Copy short link, QR code, Pause. */
export function CardActions({ id, short, slug, paused, back, demo }: { id: string; short: string; slug: string; paused: boolean; back: string; demo?: boolean }) {
  const [qr, setQr] = useState(false);
  return (
    <>
      <CopyBtn text={short} icon={false} className={btn}>
        <Copy size={15} /> Copy short link
      </CopyBtn>
      <button type="button" onClick={() => setQr(true)} className={btn}><QrCode size={15} /> QR code</button>
      <form action={demo ? undefined : toggleLink}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="active" value={String(paused)} />
        <input type="hidden" name="back" value={back} />
        <button type={demo ? "button" : "submit"} className={btn}>
          {paused ? <><Play size={15} /> Turn back on</> : <><Pause size={15} /> Pause</>}
        </button>
      </form>
      {qr && <ShareModal url={short} name={slug} title="Short link QR" tip={false} onClose={() => setQr(false)} />}
    </>
  );
}
