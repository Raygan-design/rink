"use client";

import { useEffect, useState } from "react";
import { Download, Loader2, Mail, Plus, X } from "lucide-react";
import QRCode from "qrcode";
import { CopyButton } from "@/components/CopyButton";
import { BrandTile } from "@/components/BrandIcon";
import { PlatformSelect } from "@/components/PlatformPicker";
import { HandleInput } from "@/components/HandleInput";
import { buildUrl, detectPlatform, platformByKey } from "@/lib/platforms";
import type { Social } from "@/lib/types";
import { cx, hostOf } from "@/lib/utils";

export function SocialsEditor({ socials, onChange, bare }: { socials: Social[]; onChange: (next: Social[]) => void; bare?: boolean }) {
  const [platform, setPlatform] = useState("instagram");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const p = platformByKey(platform);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const url = buildUrl(p, value);
    if (!value.trim()) return;
    try { new URL(url); } catch { return setError("That doesn't look like a link."); }
    if (socials.length >= 10) return setError("You can show up to 10 icons.");
    onChange([...socials, { platform, url }]);
    setValue(""); setError(""); setAdding(false);
  };

  // in the editor (Figma B1): chips, then "+ Add" opens the box to add one
  const showForm = !bare || adding || socials.length === 0;
  return (
    <section className={bare ? "" : "rounded-[20px] border border-line bg-surface p-5"}>
      {!bare && <h2 className="text-[15px] font-semibold">Social icons</h2>}
      {!bare && <p className="mt-0.5 text-xs text-muted">Small round icons under your name. Great for all your accounts in one row.</p>}
      {(socials.length > 0 || bare) && (
        <ul className={bare ? "flex flex-wrap gap-1.5" : "mt-3 flex flex-wrap gap-2"}>
          {socials.map((x, i) => (
            <li key={i} className="group flex items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-1.5 pr-2.5">
              <BrandTile k={x.platform} size={18} />
              <span className="max-w-[160px] truncate text-xs font-semibold">{platformByKey(x.platform).label}</span>
              <button type="button" aria-label={`Remove ${x.platform}`} onClick={() => onChange(socials.filter((_, j) => j !== i))}
                className={cx("-mr-1 rounded-full p-0.5 text-muted hover:bg-subtle hover:text-ink", bare && "hidden group-hover:block group-focus-within:block")}><X size={12} /></button>
            </li>
          ))}
          {bare && socials.length > 0 && !adding && (
            <li><button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1 rounded-full bg-subtle px-2.5 py-[5px] text-xs font-semibold hover:bg-line"><Plus size={13} /> Add</button></li>
          )}
        </ul>
      )}
      {showForm && (
        <form onSubmit={add} className="mt-3 flex items-center gap-2">
          <PlatformSelect value={platform} onChange={(k) => { setPlatform(k); setError(""); }} />
          <HandleInput className="flex-1" platform={p} value={value}
            onValue={(v) => { setValue(v); setError(""); const hit = detectPlatform(v); if (hit && hit.key !== platform) setPlatform(hit.key); }} />
          <button disabled={!value.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"><Plus size={15} /> Add</button>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
    </section>
  );
}

/**
 * Share your page (Figma E5): the QR beside the link, ways to send it, and a
 * link for each place you share. With tip={false} (a short link) the last part is left out.
 */
export function ShareModal({ url, name, onClose, title = "Share your page", tip = true }: { url: string; name: string; onClose: () => void; title?: string; tip?: boolean }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, { margin: 1, width: 560, color: { dark: "#14130F", light: "#FFFFFF" } }).then((d) => { if (live) setQr(d); }).catch(() => {});
    return () => { live = false; };
  }, [url]);
  const file = (name || "page").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const shown = url.replace(/^https?:\/\//, "");

  /** A 1080×1920 picture for an Instagram or WhatsApp story: the link and its QR. */
  const story = async () => {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
    const g = c.getContext("2d"); if (!g) return;
    g.fillStyle = "#FFE9E3"; g.fillRect(0, 0, 1080, 1920);
    const img = new Image(); img.src = await QRCode.toDataURL(url, { margin: 2, width: 640, color: { dark: "#14130F", light: "#FFFFFF" } });
    await img.decode();
    g.fillStyle = "#FFFFFF"; g.beginPath(); g.roundRect(180, 520, 720, 720, 48); g.fill();
    g.drawImage(img, 220, 560, 640, 640);
    g.fillStyle = "#14130F"; g.textAlign = "center";
    g.font = "bold 72px sans-serif"; g.fillText(name || shown, 540, 400);
    g.font = "600 56px sans-serif"; g.fillStyle = "#FF5A36"; g.fillText(shown, 540, 1360);
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${file}-story.png`; a.click();
  };

  const send: [string, string, string | (() => void)][] = [
    ["whatsapp", "WhatsApp", `https://wa.me/?text=${encodeURIComponent(url)}`],
    ["x", "X", `https://x.com/intent/post?url=${encodeURIComponent(url)}`],
    ["instagram", "Story image", story],
    ["email", "Email", `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(url)}`],
  ];
  const tile = "flex flex-col items-center gap-2 rounded-2xl border border-line py-3 text-xs font-medium hover:bg-app";
  const places: [string, string, string][] = [["instagram", "Instagram bio", `${url}/ig`], ["tiktok", "TikTok bio", `${url}/tt`]];

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92dvh] w-full max-w-[600px] space-y-5 overflow-y-auto rounded-3xl bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center">
          <h2 className="font-display text-[22px] font-bold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="ml-auto rounded-lg p-1.5 text-muted hover:bg-subtle"><X size={20} /></button>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="grid h-[132px] w-[132px] shrink-0 place-items-center rounded-2xl border border-line bg-white p-3">
            {qr
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={qr} alt={`QR code for ${name}`} className="h-full w-full" />
              : <Loader2 className="animate-spin text-muted" />}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[22px] font-bold">{shown}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <CopyButton text={url} label="Copy link" className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-white" />
              <a href={qr || undefined} download={`${file}-qr.png`} aria-disabled={!qr}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-[13px] font-semibold hover:bg-app aria-disabled:opacity-50">
                <Download size={15} /> Download QR
              </a>
            </div>
            <p className="mt-2.5 text-xs text-muted">Print the QR on flyers, menus and posters.</p>
          </div>
        </div>
        <div>
          <p className="mb-2.5 text-[13px] font-semibold text-muted">Send it</p>
          <div className="grid grid-cols-4 gap-2.5">
            {send.map(([k, label, go]) => {
              const icon = k === "email" ? <span className="grid h-[34px] w-[34px] place-items-center rounded-[10px] bg-subtle"><Mail size={16} /></span> : <BrandTile k={k} size={34} radius={10} />;
              return typeof go === "string"
                ? <a key={k} href={go} target="_blank" rel="noopener noreferrer" className={tile}>{icon}{label}</a>
                : <button key={k} type="button" onClick={go} className={tile}>{icon}{label}</button>;
            })}
          </div>
        </div>
        {tip && (
          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-muted">A link for each place you share</p>
            <ul className="space-y-2.5">
              {places.map(([k, label, link]) => (
                <li key={k} className="flex items-center gap-2.5 rounded-xl bg-app px-2.5 py-2.5">
                  <BrandTile k={k} size={26} radius={7} />
                  <span className="min-w-0 flex-1 text-[13px] font-medium">{label}</span>
                  <span className="truncate text-xs font-semibold text-[#C2371A]">{link.replace(/^https?:\/\//, "")}</span>
                  <CopyButton text={link} className="inline-flex shrink-0 rounded-md p-1 text-[#C2371A] hover:bg-subtle" />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">We count visits from each one separately, so you know which place works.</p>
          </div>
        )}
      </div>
    </div>
  );
}
