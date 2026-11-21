"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Download, Link2, Loader2, Mail, Plus, Trash2, X } from "lucide-react";
import QRCode from "qrcode";
import { CopyButton } from "@/components/CopyButton";
import { BrandTile } from "@/components/BrandIcon";
import { buildUrl, detectPlatform, isFullLink, platformByKey } from "@/lib/platforms";
import { useCardDrag } from "@/components/editor/useCardDrag";
import type { Social } from "@/lib/types";
import { cx } from "@/lib/utils";

/**
 * "Icons under your name" (Figma B · Icons · editing one / adding).
 * Tap a chip to change its link, move it, make it a card or remove it; the ×
 * on each chip is always there, so it works on a phone or iPad too. Drag a
 * chip to move it (hold it first on a phone). Adding is one box: paste a link
 * and the app and its logo are picked for you.
 */
export function SocialsEditor({ socials, onChange, bare, onMakeCard }: {
  socials: Social[]; onChange: (next: Social[]) => void; bare?: boolean;
  /** turn an icon into a card on the page */
  onMakeCard?: (s: Social) => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  // while a chip is being dragged its order lives here, and is saved when it's let go
  const [local, setLocal] = useState<{ id: string; s: Social }[]>([]);
  const ids = useRef(0);
  const box = useRef<HTMLUListElement>(null);
  useEffect(() => { setLocal(socials.map((s) => ({ id: `c${ids.current++}`, s }))); }, [socials]);
  const dragging = useCardDrag({
    root: box, scroller: box, enabled: socials.length > 1 && editing === null, attr: "chip",
    onMove: (id, over, after) => setLocal((l) => {
      const a = l.findIndex((x) => x.id === id);
      const rest = l.filter((x) => x.id !== id);
      const t = rest.findIndex((x) => x.id === over);
      if (a < 0 || t < 0) return l;
      const at = t + (after ? 1 : 0);
      if (at === a) return l;
      rest.splice(at, 0, l[a]);
      return rest;
    }),
    onDrop: () => setLocal((l) => { const next = l.map((x) => x.s); if (next.some((x, i) => x !== socials[i])) onChange(next); return l; }),
  });
  const remove = (i: number) => { onChange(socials.filter((_, j) => j !== i)); setEditing(null); };
  const move = (i: number, by: -1 | 1) => {
    const j = i + by;
    if (j < 0 || j >= socials.length) return;
    const next = [...socials];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    setEditing(j);
  };

  return (
    <section className={bare ? "" : "rounded-[20px] border border-line bg-surface p-5"}>
      {!bare && <h2 className="text-[15px] font-semibold">Social icons</h2>}
      {!bare && <p className="mt-0.5 text-xs text-muted">Small round icons under your name. Great for all your accounts in one row.</p>}
      <ul ref={box} className={cx("flex flex-wrap gap-1.5", !bare && "mt-3")}>
        {local.map(({ id, s: x }, i) => (
          <li key={id} data-chip={id} {...(dragging === id ? { "data-dragging": "" } : {})}
            className={cx("flex items-center rounded-full border bg-surface", editing === i ? "border-ink" : "border-line", dragging === id && "opacity-40")}>
            <span role="button" tabIndex={0} onClick={() => { setEditing(editing === i ? null : i); setAdding(false); }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setEditing(editing === i ? null : i); } }}
              aria-label={`Change ${platformByKey(x.platform).label}`} aria-expanded={editing === i}
              className="flex min-h-9 cursor-pointer select-none items-center gap-1.5 py-1 pl-1.5 pr-1">
              <BrandTile k={x.platform} size={20} />
              <span className="max-w-[140px] truncate text-xs font-semibold">{platformByKey(x.platform).label}</span>
            </span>
            <button type="button" aria-label={`Remove ${platformByKey(x.platform).label}`} onClick={() => remove(i)}
              className="mr-1 grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-subtle hover:text-danger"><X size={13} /></button>
          </li>
        ))}
        {!adding && (
          <li><button type="button" onClick={() => { setAdding(true); setEditing(null); }} className="flex min-h-9 items-center gap-1 rounded-full bg-subtle px-3 text-xs font-semibold hover:bg-line"><Plus size={13} /> Add</button></li>
        )}
      </ul>
      {socials.length > 1 && <p className="mt-2 text-[11px] text-muted">Tap an icon to change it. Drag to move it (hold it first on a phone).</p>}

      {editing !== null && socials[editing] && (
        <IconForm key={`e${editing}`} start={socials[editing]} submitLabel="Save"
          onSubmit={(s) => { onChange(socials.map((x, j) => (j === editing ? s : x))); setEditing(null); }}
          extra={(
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" aria-label="Move left" disabled={editing === 0} onClick={() => move(editing, -1)} className="grid h-9 w-9 place-items-center rounded-xl border border-line hover:bg-app disabled:opacity-35"><ArrowLeft size={15} /></button>
              <button type="button" aria-label="Move right" disabled={editing === socials.length - 1} onClick={() => move(editing, 1)} className="grid h-9 w-9 place-items-center rounded-xl border border-line hover:bg-app disabled:opacity-35"><ArrowRight size={15} /></button>
              {onMakeCard && <button type="button" onClick={() => { const s = socials[editing]; remove(editing); onMakeCard(s); }} className="h-9 rounded-xl border border-line px-3 text-[13px] font-semibold hover:bg-app">Make it a card</button>}
              <span className="flex-1" />
              <button type="button" onClick={() => remove(editing)} className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-danger hover:bg-[#FEF3F2]"><Trash2 size={14} /> Remove</button>
            </div>
          )}
          onCancel={() => setEditing(null)} />
      )}
      {(adding || (!bare && socials.length === 0)) && (
        <IconForm submitLabel="Add" onCancel={() => setAdding(false)}
          onSubmit={(s) => {
            if (socials.length >= 10) { setError("You can show up to 10 icons."); return; }
            onChange([...socials, s]); setAdding(false); setError("");
          }} />
      )}
      {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
    </section>
  );
}

/**
 * One box for an icon's link. A pasted link (or email) picks its app and logo
 * by itself; for a bare handle they choose the app from a short row.
 */
function IconForm({ start, submitLabel, onSubmit, onCancel, extra }: {
  start?: Social; submitLabel: string; onSubmit: (s: Social) => void; onCancel: () => void; extra?: React.ReactNode;
}) {
  const shownStart = start ? start.url.replace(/^mailto:/i, "").replace(/^https?:\/\/(www\.)?/, "") : "";
  const [value, setValue] = useState(shownStart);
  const [chosen, setChosen] = useState<string | null>(start?.platform ?? null);
  const [err, setErr] = useState("");
  const v = value.trim();
  const detected = detectPlatform(v) ?? (isFullLink(v) ? platformByKey("website") : null);
  const key = detected?.key ?? chosen;
  const bareHandle = v.length > 0 && !detected;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!v) return;
    if (!key) { setErr("Which app is this? Pick one below."); return; }
    const url = buildUrl(platformByKey(key), v);
    try { new URL(url); } catch { setErr("That doesn't look like a link."); return; }
    onSubmit({ platform: key, url });
  };
  return (
    <form onSubmit={submit} className="mt-3 flex flex-col gap-2.5 rounded-2xl border border-line bg-app/60 p-3">
      <div className="flex items-center gap-2">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface">
          {key ? <BrandTile k={key} size={26} /> : <Link2 size={18} className="text-muted" />}
        </span>
        <input autoFocus value={value} onChange={(e) => { setValue(e.target.value); setErr(""); }} inputMode="url" aria-label="Link"
          placeholder="Paste a link, like tiktok.com/@you"
          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm focus:border-ink" />
        <button disabled={!v} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3.5 text-[13px] font-semibold text-white disabled:opacity-40">
          {submitLabel === "Add" && <Plus size={14} />}{submitLabel}
        </button>
        <button type="button" onClick={onCancel} aria-label="Cancel" className="grid h-10 w-9 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface hover:text-ink"><X size={16} /></button>
      </div>
      {bareHandle && (
        <div>
          <p className="mb-1.5 text-[11px] font-medium text-muted">Typed just a name? Pick the app:</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_APPS.map((k) => (
              <button key={k} type="button" aria-pressed={chosen === k} onClick={() => { setChosen(k); setErr(""); }}
                className={cx("flex min-h-8 items-center gap-1.5 rounded-full border bg-surface py-1 pl-1 pr-2.5 text-xs font-semibold", chosen === k ? "border-ink" : "border-line")}>
                <BrandTile k={k} size={18} /> {platformByKey(k).label}
              </button>
            ))}
          </div>
        </div>
      )}
      {err && <p role="alert" className="text-xs font-medium text-danger">{err}</p>}
      {extra}
    </form>
  );
}

const QUICK_APPS = ["instagram", "tiktok", "youtube", "x", "threads", "snapchat", "facebook", "linkedin", "whatsapp", "spotify", "substack", "github"];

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
    // its own text colour and font: opened from a dark page it used to inherit white text, so words vanished
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4 font-sans leading-normal text-ink" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92dvh] w-full max-w-[600px] space-y-5 overflow-y-auto rounded-3xl bg-surface p-6 text-ink shadow-2xl" onClick={(e) => e.stopPropagation()}>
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
