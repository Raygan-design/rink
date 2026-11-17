"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignLeft, ArrowLeft, Clock, Heart, Hourglass, Image as ImageIcon, Link2, Loader2, MapPin, MessageCircle, Music, Play, Search, Type, X,
} from "lucide-react";
import { PlatformBadge } from "@/components/PlatformPicker";
import { embedFor } from "@/lib/embeds";
import { buildUrl, LINK_PLATFORMS, platformByKey, titleFor, type LinkPlatform } from "@/lib/platforms";
import type { BlockKind } from "@/lib/types";
import { cx } from "@/lib/utils";

type Cat = "Suggested" | "Social" | "Media" | "Contact" | "Events" | "Text" | "View all";
const CATS: Cat[] = ["Suggested", "Social", "Media", "Contact", "Events", "Text", "View all"];

const ICON: Partial<Record<BlockKind, React.ComponentType<{ size?: number }>>> = {
  link: Link2, heading: Type, note: AlignLeft, now: Clock, countdown: Hourglass, whatsapp: MessageCircle,
  tip: Heart, map: MapPin, video: Play, music: Music, photo: ImageIcon,
};

interface Option {
  id: string;
  label: string;
  desc: string;
  cats: Cat[];
  platform?: LinkPlatform; // type a handle
  kind?: BlockKind;        // a block
  needsLink?: boolean;     // video / music: ask for the link first
}

const social = (key: string, desc: string, cats: Cat[]): Option => ({ id: key, label: platformByKey(key).label, desc, cats, platform: platformByKey(key) });

const OPTIONS: Option[] = [
  social("instagram", "Link to your Instagram", ["Suggested", "Social"]),
  { id: "video", label: "Video", desc: "YouTube, Vimeo or TikTok, plays on your page", cats: ["Suggested", "Media"], kind: "video", needsLink: true },
  { id: "whatsapp", label: "WhatsApp chat", desc: "Let people message you", cats: ["Suggested", "Contact"], kind: "whatsapp" },
  social("tiktok", "Link to your TikTok", ["Suggested", "Social"]),
  { id: "countdown", label: "Countdown", desc: "Build hype for a launch", cats: ["Suggested", "Events"], kind: "countdown" },
  { id: "tip", label: "Tip jar", desc: "Get paid with any payment link", cats: ["Suggested", "Contact"], kind: "tip" },
  { id: "music", label: "Music", desc: "Spotify, Apple Music or SoundCloud, plays on your page", cats: ["Media"], kind: "music", needsLink: true },
  { id: "photo", label: "Photo", desc: "Show a picture", cats: ["Media"], kind: "photo" },
  social("youtube", "Link to your channel", ["Social"]),
  social("x", "Link to your X profile", ["Social"]),
  social("facebook", "Link to your page", ["Social"]),
  social("linkedin", "Link to your profile", ["Social"]),
  social("snapchat", "Link to your Snapchat", ["Social"]),
  social("threads", "Link to your Threads", ["Social"]),
  social("pinterest", "Link to your Pinterest", ["Social"]),
  social("twitch", "Link to your channel", ["Social", "Media"]),
  social("telegram", "Let people message you", ["Contact", "Social"]),
  social("github", "Link to your code", ["Social"]),
  social("spotify", "Link to your Spotify", ["Media"]),
  social("soundcloud", "Link to your SoundCloud", ["Media"]),
  { id: "map", label: "Map", desc: "Show where to find you", cats: ["Contact", "Events"], kind: "map" },
  { id: "now", label: "Now", desc: "What you're up to right now", cats: ["Events", "Text"], kind: "now" },
  { id: "heading", label: "Heading", desc: "Split your page into sections", cats: ["Text"], kind: "heading" },
  { id: "note", label: "Note", desc: "A short message to visitors", cats: ["Text"], kind: "note" },
  social("website", "Any web address", ["Social", "Contact"]),
];

type Step = { type: "platform"; p: LinkPlatform } | { type: "embed"; kind: "video" | "music" };

export interface PickerApi {
  addLink: (url: string, title: string) => Promise<string | null>; // error message or null
  addBlock: (kind: BlockKind, data?: Record<string, string>) => Promise<string | null>;
}

const looksLikeLink = (v: string) => /^https?:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v);

export function AddPicker({ open, onClose, api, linksOnly }: { open: boolean; onClose: () => void; api: PickerApi; linksOnly?: boolean }) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<Cat>("Suggested");
  const [step, setStep] = useState<Step | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(""); setCat("Suggested"); setStep(null); setValue(""); setError(""); setBusy(false);
    setTimeout(() => input.current?.focus(), 30);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);

  useEffect(() => { if (step) setTimeout(() => input.current?.focus(), 30); }, [step]);

  const list = useMemo(() => {
    const pool = linksOnly ? OPTIONS.filter((o) => o.platform) : OPTIONS;
    const q = query.trim().toLowerCase();
    if (q) return pool.filter((o) => (o.label + " " + o.desc).toLowerCase().includes(q));
    if (linksOnly) return pool;
    return cat === "View all" ? pool : pool.filter((o) => o.cats.includes(cat));
  }, [query, cat, linksOnly]);

  if (!open) return null;

  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true); setError("");
    const err = await fn();
    setBusy(false);
    if (err) setError(err); else onClose();
  };

  const pasted = query.trim();
  const pastedIsLink = looksLikeLink(pasted);
  const embed = pastedIsLink && !linksOnly ? embedFor(pasted) : null;
  const embedKind: "video" | "music" | null = embed ? (/spotify|soundcloud|music\.apple/i.test(pasted) ? "music" : "video") : null;

  const submitPasted = () => {
    if (!pastedIsLink || busy) return;
    if (embedKind) return run(() => api.addBlock(embedKind, { url: pasted, title: "" }));
    const hit = LINK_PLATFORMS.find((x) => x.prefix && pasted.toLowerCase().includes(x.prefix.split("/")[0]));
    const p = hit ?? platformByKey("website");
    return run(() => api.addLink(buildUrl(p, pasted), titleFor(p, pasted)));
  };

  const choose = (o: Option) => {
    setError("");
    if (o.platform) { setStep({ type: "platform", p: o.platform }); setValue(""); return; }
    if (o.needsLink && (o.kind === "video" || o.kind === "music")) { setStep({ type: "embed", kind: o.kind }); setValue(""); return; }
    if (o.kind) run(() => api.addBlock(o.kind!));
  };

  const submitStep = () => {
    if (!step || !value.trim() || busy) return;
    if (step.type === "platform") return run(() => api.addLink(buildUrl(step.p, value), titleFor(step.p, value)));
    const v = value.trim();
    if (!looksLikeLink(v)) { setError("Paste a link, like youtube.com/watch?v=…"); return; }
    return run(() => api.addBlock(step.kind, { url: /^https?:\/\//i.test(v) ? v : `https://${v}`, title: "" }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/45 p-4 pt-[8vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label="Add to your page" className="flex max-h-[84vh] w-full max-w-[760px] flex-col rounded-[24px] bg-surface p-5 shadow-2xl sm:p-7">
        <div className="mb-4 flex items-center gap-2">
          {step && <button type="button" aria-label="Back" onClick={() => { setStep(null); setError(""); }} className="rounded-lg p-1.5 hover:bg-app"><ArrowLeft size={18} /></button>}
          <h2 className="flex-1 font-display text-xl font-bold">
            {step ? (step.type === "platform" ? `Add ${step.p.label}` : step.kind === "video" ? "Add a video" : "Add music") : linksOnly ? "Add a link" : "Add to your page"}
          </h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 hover:bg-app"><X size={20} /></button>
        </div>

        {step ? (
          <form onSubmit={(e) => { e.preventDefault(); submitStep(); }} className="space-y-3 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-app px-3.5 focus-within:border-ink focus-within:bg-surface">
                {step.type === "platform" && <PlatformBadge p={step.p} size={26} />}
                {step.type === "platform" && step.p.prefix && <span className="shrink-0 text-sm text-muted">{step.p.prefix}</span>}
                <input ref={input} value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} autoComplete="off"
                  inputMode={step.type === "platform" && step.p.key === "whatsapp" ? "tel" : "url"}
                  placeholder={step.type === "platform" ? (step.p.prefix ? step.p.placeholder : "Paste a link") : step.kind === "video" ? "youtube.com/watch?v=…" : "open.spotify.com/…"}
                  className="min-w-0 flex-1 bg-transparent py-3.5 text-[15px] font-medium outline-none" />
              </div>
              <button disabled={busy || !value.trim()} className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-50">
                {busy && <Loader2 size={16} className="animate-spin" />} Add
              </button>
            </div>
            <p className="text-xs text-muted">
              {step.type === "embed" ? (step.kind === "video" ? "YouTube, Vimeo and TikTok links play right on your page." : "Spotify, Apple Music and SoundCloud links play right on your page.")
                : step.p.key === "whatsapp" ? "Your number with the country code, like 2348012345678."
                : step.p.key === "website" ? "Paste any web address." : "Just type your handle. You can also paste the full link."}
            </p>
            {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
          </form>
        ) : (
          <>
            <form onSubmit={(e) => { e.preventDefault(); submitPasted(); }} className="relative mb-4">
              <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input ref={input} value={query} onChange={(e) => { setQuery(e.target.value); setError(""); }} autoComplete="off"
                placeholder={linksOnly ? "Paste a link, or search (Instagram, TikTok…)" : "Paste a link, or search (YouTube, WhatsApp, countdown…)"}
                className="w-full rounded-[14px] border border-transparent bg-app py-3.5 pl-11 pr-4 text-[15px] outline-none focus:border-ink focus:bg-surface" />
            </form>
            {error && <p role="alert" className="mb-2 text-xs font-medium text-danger">{error}</p>}

            <div className="flex min-h-0 flex-1 flex-col gap-4 sm:flex-row">
              {!query && !linksOnly && (
                <nav className="flex shrink-0 gap-1 overflow-x-auto sm:w-40 sm:flex-col">
                  {CATS.map((c) => (
                    <button key={c} type="button" onClick={() => setCat(c)}
                      className={cx("shrink-0 rounded-[10px] px-3.5 py-2.5 text-left text-sm", cat === c ? "bg-app font-semibold" : "font-medium text-muted hover:bg-app")}>{c}</button>
                  ))}
                </nav>
              )}
              <div className="min-h-0 flex-1 overflow-y-auto">
                {pastedIsLink && (
                  <button type="button" onClick={submitPasted} disabled={busy}
                    className="mb-2 flex w-full items-center gap-3.5 rounded-xl border-2 border-accent bg-accent-soft p-3 text-left">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-white">{busy ? <Loader2 size={18} className="animate-spin" /> : <Link2 size={18} />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{embedKind ? (embedKind === "video" ? "Add this video" : "Add this music") : "Add this link"}</span>
                      <span className="block truncate text-[13px] text-muted">{pasted}</span>
                    </span>
                    <span className="text-xs font-semibold text-accent">Enter ↵</span>
                  </button>
                )}
                {list.length === 0 && !pastedIsLink && <p className="px-2 py-8 text-center text-sm text-muted">Nothing matches “{query}”. Paste a link to add it.</p>}
                <ul>
                  {list.map((o) => {
                    const Icon = o.kind ? ICON[o.kind] : null;
                    return (
                      <li key={o.id}>
                        <button type="button" onClick={() => choose(o)} disabled={busy} className="flex w-full items-center gap-3.5 rounded-xl p-2.5 text-left hover:bg-app">
                          {o.platform ? <PlatformBadge p={o.platform} size={40} /> : (
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">{Icon && <Icon size={19} />}</span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-semibold">{o.label}</span>
                            <span className="block truncate text-[13px] text-muted">{o.desc}</span>
                          </span>
                          <span className="text-lg text-muted">›</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
