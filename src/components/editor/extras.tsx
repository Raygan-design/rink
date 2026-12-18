"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Download, Loader2, Lock, Plus, Share, Trash2, X } from "lucide-react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { downloadQr } from "@/lib/qr-download";
import { CopyButton } from "@/components/CopyButton";
import { BrandTile, RealBrandIcon } from "@/components/BrandIcon";
import { buildUrl, detectPlatform, platformByKey } from "@/lib/platforms";
import { useCardDrag } from "@/components/editor/useCardDrag";
import { PlatformSelect } from "@/components/PlatformPicker";
import { HandleInput } from "@/components/HandleInput";
import { MAX_SOCIALS } from "@/lib/socials";
import type { Social } from "@/lib/types";
import { cx } from "@/lib/utils";
import { useModal } from "@/components/useModal";
import { usePlanLock } from "@/components/plan/PlanLock";
import { LOCKS, lockButton } from "@/lib/plan-copy";

/**
 * "Icons under your name" (Figma B · Icons · editing one / adding).
 * Tap a chip to change its link, move it, make it a card or remove it; the ×
 * on each chip is always there, so it works on a phone or iPad too. Drag a
 * chip to move it (hold it first on a phone). Adding is one box: paste a link
 * and the app and its logo are picked for you.
 */
export function SocialsEditor({ socials, onChange, bare, onMakeCard, editAsk }: {
  socials: Social[]; onChange: (next: Social[]) => void; bare?: boolean;
  /** turn an icon into a card on the page */
  onMakeCard?: (s: Social) => void;
  /** an icon tapped on the page: open its edit row (and bring it into view) */
  editAsk?: { i: number; at: number } | null;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  useEffect(() => {
    if (!editAsk || !socials[editAsk.i]) return;
    setEditing(editAsk.i); setAdding(false);
    setTimeout(() => box.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }, [editAsk]); // eslint-disable-line react-hooks/exhaustive-deps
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
      {socials.length > 1 && <p className="mt-2 text-xs text-muted">Tap an icon to change it. Drag to move it (hold it first on a phone).</p>}

      {editing !== null && socials[editing] && (
        <IconForm key={`e${editing}`} start={socials[editing]} submitLabel="Save"
          onSubmit={(s) => { onChange(socials.map((x, j) => (j === editing ? s : x))); setEditing(null); }}
          extra={(
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" aria-label="Move left" disabled={editing === 0} onClick={() => move(editing, -1)} className="grid h-9 w-9 place-items-center rounded-xl border border-line hover:bg-app disabled:opacity-35"><ArrowLeft size={15} /></button>
              <button type="button" aria-label="Move right" disabled={editing === socials.length - 1} onClick={() => move(editing, 1)} className="grid h-9 w-9 place-items-center rounded-xl border border-line hover:bg-app disabled:opacity-35"><ArrowRight size={15} /></button>
              {onMakeCard && <button type="button" onClick={() => { const s = socials[editing]; remove(editing); onMakeCard(s); }} className="h-9 rounded-xl border border-line px-3 text-[13px] font-semibold hover:bg-app">Make it a card</button>}
              <span className="flex-1" />
              <button type="button" onClick={() => remove(editing)} className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-danger hover:bg-[#FEE4E2]"><Trash2 size={14} /> Remove</button>
            </div>
          )}
          onCancel={() => setEditing(null)} />
      )}
      {(adding || (!bare && socials.length === 0)) && (
        <IconForm submitLabel="Add" onCancel={() => setAdding(false)}
          onSubmit={(s) => {
            if (socials.length >= MAX_SOCIALS) { setError(`You can show up to ${MAX_SOCIALS} icons.`); return; }
            onChange([...socials, s]); setAdding(false); setError("");
          }} />
      )}
      {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
    </section>
  );
}

/**
 * An icon's link: pick the app from the dropdown (each with its logo) and type
 * the handle, or paste a whole link and the dropdown switches to the right
 * app by itself.
 */
function IconForm({ start, submitLabel, onSubmit, onCancel, extra }: {
  start?: Social; submitLabel: string; onSubmit: (s: Social) => void; onCancel: () => void; extra?: React.ReactNode;
}) {
  const [platform, setPlatform] = useState(start?.platform ?? "instagram");
  const [value, setValue] = useState(start ? start.url.replace(/^mailto:/i, "") : "");
  const [err, setErr] = useState("");
  const p = platformByKey(platform);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    const url = buildUrl(p, value);
    try { new URL(url); } catch { setErr("That doesn't look like a link."); return; }
    onSubmit({ platform, url });
  };
  return (
    <form onSubmit={submit} className="mt-3 flex flex-col gap-2.5 rounded-2xl border border-line bg-app/60 p-3">
      {/* the app and the box get the whole width; the buttons sit under them */}
      <div className="flex items-center gap-2">
        <PlatformSelect value={platform} onChange={(k) => { setPlatform(k); setErr(""); }} />
        <HandleInput className="min-w-0 flex-1 bg-surface" platform={p} value={value}
          onValue={(v) => { setValue(v); setErr(""); const hit = detectPlatform(v); if (hit && hit.key !== platform) setPlatform(hit.key); }} />
      </div>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-xs text-muted">Pick the app and type your name on it, or paste the whole link.</p>
        <button type="button" onClick={onCancel} className="h-9 shrink-0 rounded-xl px-3 text-[13px] font-semibold text-muted hover:bg-surface hover:text-ink">Cancel</button>
        <button disabled={!value.trim()} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3.5 text-[13px] font-semibold text-white disabled:opacity-40">
          {submitLabel === "Add" && <Plus size={14} />}{submitLabel}
        </button>
      </div>
      {err && <p role="alert" className="text-xs font-medium text-danger">{err}</p>}
      {extra}
    </form>
  );
}

/** The link in a field with Copy beside it (Figma E5): "Copied" shows for a moment after pressing. */
function LinkRow({ url, shown }: { url: string; shown: string }) {
  const slash = shown.indexOf("/") + 1;
  return (
    <div className="flex items-center gap-2">
      <p className="flex h-11 min-w-0 flex-1 items-center truncate rounded-xl border border-line bg-app px-3.5 text-sm" title={shown}>
        <span className="truncate"><span className="text-muted">{shown.slice(0, slash)}</span><span className="font-semibold">{shown.slice(slash)}</span></span>
      </p>
      <CopyButton text={url} label="Copy link" className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold leading-none text-white hover:brightness-95" />
    </div>
  );
}

/**
 * Share your page (Figma E5): the QR beside the link, and ways to send it.
 */
export function ShareModal({ url, name, onClose, title = "Share your page", qr: withQr = true, notice }: { url: string; name: string; onClose: () => void; title?: string; /** a warning above the link, with one button to fix it */ notice?: { text: string; action: string; onAction: () => void }; /** false: no QR code and no story picture (a form's QR code is made on its Settings tab, on Starter and above) */ qr?: boolean }) {
  const [qr, setQr] = useState("");
  // QR codes and the story picture are a Starter-and-up feature once paid plans are on; while they are off everyone keeps them.
  // Outside the dashboard (no plan known) there is no QR at all.
  const lock = usePlanLock();
  const canQr = withQr && !!lock && (lock.plan !== "free" || !lock.enforced);
  const qrLocked = withQr && !!lock && lock.plan === "free" && lock.enforced;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  useModal(mounted, box, onClose);
  // what the printed code holds: the same address plus s=qr, so a scan counts as a QR scan and not a link click
  const qrUrl = url + (url.includes("?") ? "&" : "?") + "s=qr";
  useEffect(() => {
    if (!canQr) return;
    let live = true;
    QRCode.toDataURL(qrUrl, { margin: 1, width: 560, color: { dark: "#14130F", light: "#FFFFFF" } }).then((d) => { if (live) setQr(d); }).catch(() => {});
    return () => { live = false; };
  }, [qrUrl, canQr]);
  const file = (name || "page").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const shown = url.replace(/^https?:\/\//, "");
  // "Share to…" opens the phone's own share list (Instagram, Snapchat, Messages...); only where the browser has one
  const [native, setNative] = useState(false);
  useEffect(() => { setNative(typeof navigator !== "undefined" && typeof navigator.share === "function"); }, []);
  const shareTo = () => { navigator.share?.({ title: name || shown, url }).catch(() => {}); };

  /** A 1080×1920 picture for an Instagram or WhatsApp story: the link and its QR. */
  const story = async () => {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
    const g = c.getContext("2d"); if (!g) return;
    g.fillStyle = "#FFF1EC"; g.fillRect(0, 0, 1080, 1920);
    const img = new Image(); img.src = await QRCode.toDataURL(qrUrl, { margin: 2, width: 640, color: { dark: "#14130F", light: "#FFFFFF" } });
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
    ...(canQr ? [["instagram", "Story image", story] as [string, string, () => void]] : []),
    ["x", "X", `https://x.com/intent/post?url=${encodeURIComponent(url)}`],
    ["facebook", "Facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`],
    ["telegram", "Telegram", `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(name)}`],
    ["linkedin", "LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`],
    ["email", "Email", `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(url)}`],
  ];
  // round brand icons with the name underneath, in a row you swipe (the same look as a phone's own share sheet)
  const tile = "group flex w-[72px] shrink-0 flex-col items-center gap-2 text-[12px] font-medium text-ink";

  // drawn at the top of the page (a portal): opened from the sticky sidebar it was stuck under raised rows, like an invoice row
  if (!mounted) return null;
  return createPortal(
    // its own text colour and font: opened from a dark page it used to inherit white text, so words vanished
    <div ref={box} className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4 font-sans leading-normal text-ink" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92dvh] w-full max-w-[600px] space-y-5 overflow-y-auto rounded-3xl bg-surface p-6 text-ink shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center">
          <h2 className="font-display text-[22px] font-bold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="hit relative ml-auto rounded-lg p-1.5 text-muted hover:bg-subtle"><X size={20} /></button>
        </div>
        {notice && (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-[#FFFAEB] px-4 py-3 text-[13.5px] leading-[18px] text-[#B54708]">
            <span className="min-w-0 flex-1">{notice.text}</span>
            <button type="button" onClick={notice.onAction} className="shrink-0 rounded-[10px] bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:brightness-95">{notice.action}</button>
          </div>
        )}
        {qrLocked && lock && (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="grid h-[132px] w-[132px] shrink-0 place-items-center rounded-2xl border border-line bg-app"><Lock size={30} strokeWidth={1.6} className="text-muted/60" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <LinkRow url={url} shown={shown} />
              <p className="mt-2.5 text-[13px] leading-[18px] text-muted">{LOCKS.qr.reason} It comes with Starter.</p>
              <button type="button" onClick={() => { onClose(); lock.ask("qr"); }} className="hit mt-2.5 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-subtle px-3.5 text-[13px] font-semibold leading-none text-muted hover:text-ink"><Lock size={14} aria-hidden /> {lockButton("qr", lock.plan)}</button>
            </div>
          </div>
        )}
        {canQr && (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="grid h-[132px] w-[132px] shrink-0 place-items-center rounded-2xl border border-line bg-white p-3">
              {qr
                ? <img src={qr} alt={`QR code for ${name}`} className="h-full w-full" />
                : <Loader2 className="animate-spin text-muted" />}
            </span>
            <div className="min-w-0 flex-1">
              <LinkRow url={url} shown={shown} />
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button type="button" disabled={!qr} onClick={() => { void downloadQr(qrUrl, file, "png"); }}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line px-3.5 text-[13px] font-semibold leading-none hover:bg-app disabled:opacity-50">
                  <Download size={15} /> Download QR (PNG)
                </button>
                <button type="button" disabled={!qr} onClick={() => { void downloadQr(qrUrl, file, "svg"); }}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line px-3.5 text-[13px] font-semibold leading-none hover:bg-app disabled:opacity-50">
                  <Download size={15} /> SVG
                </button>
              </div>
              <p className="mt-2.5 text-xs text-muted">Print the QR on flyers, menus and posters. The PNG is 1024 px wide; the SVG stays sharp at any size.</p>
            </div>
          </div>
        )}
        {!withQr && <LinkRow url={url} shown={shown} />}
        {withQr && !lock && <LinkRow url={url} shown={shown} />}
        <div>
          <p className="mb-2.5 text-[13px] font-semibold text-muted">Send it</p>
          <div className="relative">
          <div className="swipe-row -mx-6 flex gap-1 overflow-x-auto px-5 pb-1 pr-12">
            {native && (
              <button type="button" onClick={shareTo} className={tile}>
                <span className="grid h-14 w-14 place-items-center rounded-full bg-subtle transition group-active:scale-95 group-hover:opacity-90"><Share size={24} strokeWidth={2} /></span>
                Share to…
              </button>
            )}
            {send.map(([k, label, go]) => {
              const icon = <span className="transition group-active:scale-95 group-hover:opacity-90"><RealBrandIcon k={k} size={56} /></span>;
              return typeof go === "string"
                ? <a key={k} href={go} target="_blank" rel="noopener noreferrer" className={tile}>{icon}{label}</a>
                : <button key={k} type="button" onClick={go} className={tile}>{icon}{label}</button>;
            })}
          </div>
          <span aria-hidden className="pointer-events-none absolute inset-y-0 -right-6 w-12 bg-gradient-to-l from-surface to-transparent" />
          </div>
        </div>
      </div>
    </div>
  , document.body);
}
