"use client";

import { useEffect, useState } from "react";
import { Download, Loader2, Plus, X } from "lucide-react";
import QRCode from "qrcode";
import { CopyButton } from "@/components/CopyButton";
import { PlatformSelect } from "@/components/PlatformPicker";
import { buildUrl, platformByKey } from "@/lib/platforms";
import type { Social } from "@/lib/types";
import { hostOf } from "@/lib/utils";

export function SocialsEditor({ socials, onChange }: { socials: Social[]; onChange: (next: Social[]) => void }) {
  const [platform, setPlatform] = useState("instagram");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const p = platformByKey(platform);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const url = buildUrl(p, value);
    if (!value.trim()) return;
    try { new URL(url); } catch { return setError("That doesn't look like a link."); }
    if (socials.length >= 10) return setError("You can show up to 10 icons.");
    onChange([...socials, { platform, url }]);
    setValue(""); setError("");
  };

  return (
    <section className="rounded-[20px] border border-line bg-surface p-5">
      <h2 className="text-[15px] font-semibold">Social icons</h2>
      <p className="mt-0.5 text-xs text-muted">Small round icons under your name. Great for all your accounts in one row.</p>
      {socials.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {socials.map((x, i) => (
            <li key={i} className="flex items-center gap-2 rounded-full border border-line bg-app py-1 pl-1.5 pr-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://www.google.com/s2/favicons?domain=${hostOf(x.url)}&sz=64`} alt="" width={18} height={18} className="h-[18px] w-[18px] rounded" />
              <span className="max-w-[160px] truncate text-xs font-medium">{platformByKey(x.platform).label}</span>
              <button type="button" aria-label={`Remove ${x.platform}`} onClick={() => onChange(socials.filter((_, j) => j !== i))} className="rounded-full p-1 text-muted hover:bg-subtle hover:text-ink"><X size={13} /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="mt-3 flex items-center gap-2">
        <PlatformSelect value={platform} onChange={(k) => { setPlatform(k); setError(""); }} />
        <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line bg-app px-3 focus-within:border-ink focus-within:bg-surface">
          {p.prefix && <span className="shrink-0 select-none text-sm text-muted">{p.prefix}</span>}
          <input value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} placeholder={p.placeholder} aria-label="Social handle"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm font-medium outline-none" />
        </div>
        <button disabled={!value.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"><Plus size={15} /> Add</button>
      </form>
      {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
    </section>
  );
}

export function ShareModal({ url, name, onClose }: { url: string; name: string; onClose: () => void }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, { margin: 1, width: 560, color: { dark: "#14130F", light: "#FFFFFF" } }).then((d) => { if (live) setQr(d); }).catch(() => {});
    return () => { live = false; };
  }, [url]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Share your page">
      <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center">
          <h2 className="font-display text-2xl font-bold">Share your page</h2>
          <button aria-label="Close" onClick={onClose} className="ml-auto rounded-lg p-1.5 text-muted hover:bg-subtle"><X size={20} /></button>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-app py-2 pl-4 pr-2">
          <span className="min-w-0 flex-1 truncate font-display text-[15px] font-bold">{url.replace(/^https?:\/\//, "")}</span>
          <CopyButton text={url} label="Copy" className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-white" />
        </div>
        <div className="mx-auto mt-5 grid h-56 w-56 place-items-center rounded-2xl border border-line bg-white p-3">
          {qr
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={qr} alt={`QR code for ${name}`} className="h-full w-full" />
            : <Loader2 className="animate-spin text-muted" />}
        </div>
        <p className="mt-3 text-center text-xs text-muted">Scan to open your page. Print it on a flyer, card or shop window.</p>
        <a href={qr || undefined} download={`${name || "page"}-qr.png`}
          className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white aria-disabled:opacity-50" aria-disabled={!qr}>
          <Download size={16} /> Download QR code
        </a>
        <p className="mt-4 rounded-xl bg-accent-soft px-4 py-3 text-xs">
          Tip: use the <b>Bio links</b> tab to make a separate link for Instagram, TikTok and WhatsApp, so you can see which one brings people.
        </p>
      </div>
    </div>
  );
}
