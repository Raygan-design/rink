"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignLeft, ArrowLeft, ClipboardList, Clock, Heart, Hourglass, Image as ImageIcon, Link2, Loader2, MapPin, MessageCircle, Music, Play, Plus, Search, Type, X,
} from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { HandleInput } from "@/components/HandleInput";
import { embedFor } from "@/lib/embeds";
import { buildUrl, detectPlatform, LINK_PLATFORMS, platformByKey, titleFor, type LinkPlatform } from "@/lib/platforms";
import type { BlockKind } from "@/lib/types";

const ICON: Partial<Record<BlockKind, React.ComponentType<{ size?: number }>>> = {
  link: Link2, heading: Type, note: AlignLeft, now: Clock, countdown: Hourglass, whatsapp: MessageCircle,
  tip: Heart, map: MapPin, video: Play, music: Music, photo: ImageIcon, form: ClipboardList,
};

interface Option {
  id: string;
  label: string;
  desc: string;
  platform?: LinkPlatform; // type a handle
  kind?: BlockKind;        // a block
  needsLink?: boolean;     // video / music: ask for the link first
  needsForm?: boolean;     // form: pick which one first
  tint?: string;           // card colour for blocks
  wide?: boolean;
}

const plat = (key: string, desc = ""): Option => ({ id: key, label: platformByKey(key).label, desc, platform: platformByKey(key) });

/** Platforms: shown as a grid of real logos. */
const PLATFORMS: Option[] = [
  "instagram", "tiktok", "youtube", "whatsapp", "x", "spotify", "threads", "substack", "email", "pinterest", "medium", "reddit",
  "facebook", "linkedin", "snapchat", "telegram", "twitch", "apple-music", "soundcloud", "github", "website",
].map((k) => plat(k));
/** The two rows of six shown before "More" (Figma B · Add sheet). */
const QUICK = new Set(["instagram", "tiktok", "youtube", "whatsapp", "x", "spotify", "threads", "substack", "email", "pinterest", "medium", "reddit"]);

/** Things that make a page feel like yours. Each has its own colour. */
const BLOCKS: Option[] = [
  { id: "video", label: "Video", desc: "Plays right on your page", kind: "video", needsLink: true, tint: "#FFE0DC", wide: true },
  { id: "countdown", label: "Countdown", desc: "Build hype for a launch", kind: "countdown", tint: "#FFE3C7", wide: true },
  { id: "form", label: "Form", desc: "Bookings, orders, sign-ups", kind: "form", needsForm: true, tint: "#E6EEFF", wide: true },
  { id: "music", label: "Music", desc: "Spotify, Apple, SoundCloud", kind: "music", needsLink: true, tint: "#D9F5E3" },
  { id: "whatsapp", label: "WhatsApp chat", desc: "Let people message you", kind: "whatsapp", tint: "#DDF7E8" },
  { id: "tip", label: "Tip jar", desc: "Get paid by link", kind: "tip", tint: "#FFE1EA" },
  { id: "photo", label: "Photo", desc: "Show a picture", kind: "photo", tint: "#E3E7FF" },
  { id: "map", label: "Map", desc: "Where to find you", kind: "map", tint: "#FFF1BF" },
  { id: "now", label: "Now", desc: "What you're up to", kind: "now", tint: "#EADDFB" },
  { id: "note", label: "Note", desc: "A message to visitors", kind: "note", tint: "#EFEBE0" },
  { id: "heading", label: "Heading", desc: "Split into sections", kind: "heading", tint: "#EFEBE0" },
];

type Step = { type: "platform"; p: LinkPlatform } | { type: "embed"; kind: "video" | "music" } | { type: "form" };

export interface PickerApi {
  addLink: (url: string, title: string) => Promise<string | null>; // error message or null
  addBlock: (kind: BlockKind, data?: Record<string, string>) => Promise<string | null>;
  /** show a profile as a small icon under the name instead of a card */
  addIcon?: (platform: string, url: string) => Promise<string | null>;
}

/** Profiles that can sit under your name as a small icon. */
const ICONABLE = new Set(["instagram", "tiktok", "youtube", "x", "facebook", "linkedin", "snapchat", "threads", "telegram", "pinterest", "twitch", "spotify", "apple-music", "soundcloud", "github", "whatsapp", "substack", "email", "medium", "reddit"]);

const looksLikeLink = (v: string) => /^https?:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v);

/** Adds whatever link was pasted: a video or music link becomes its own card, the rest a link card. Returns an error message or null. */
export async function addPasted(api: PickerApi, pasted: string): Promise<string | null> {
  const v = pasted.trim();
  if (!looksLikeLink(v)) return "Paste a link, like youtube.com/watch?v=…";
  if (embedFor(v)) {
    const kind: "video" | "music" = /spotify|soundcloud|music\.apple/i.test(v) ? "music" : "video";
    return api.addBlock(kind, { url: v, title: "" });
  }
  const hit = LINK_PLATFORMS.find((x) => x.prefix && v.toLowerCase().includes(x.prefix.split("/")[0]));
  const p = hit ?? platformByKey("website");
  return api.addLink(buildUrl(p, v), titleFor(p, v));
}

export function AddPicker({ open, onClose, api, linksOnly, forms = [] }: { open: boolean; onClose: () => void; api: PickerApi; linksOnly?: boolean; forms?: { id: string; title: string; slug: string; status: "draft" | "open" | "closed" }[] }) {
  const [query, setQuery] = useState("");
  const [step, setStep] = useState<Step | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asIcon, setAsIcon] = useState(false);
  const [allPlatforms, setAllPlatforms] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(""); setStep(null); setValue(""); setError(""); setBusy(false); setAsIcon(true); setAllPlatforms(false);
    setTimeout(() => input.current?.focus(), 30);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);

  useEffect(() => { if (step) setTimeout(() => input.current?.focus(), 30); }, [step]);

  const q = query.trim().toLowerCase();
  const match = (o: Option) => !q || (o.label + " " + o.desc).toLowerCase().includes(q);
  const allMatching = useMemo(() => PLATFORMS.filter(match), [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const platforms = q || allPlatforms ? allMatching : allMatching.filter((o) => QUICK.has(o.id));
  const blocks = useMemo(() => (linksOnly ? [] : BLOCKS.filter(match)), [q, linksOnly]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (o.needsForm) { setStep({ type: "form" }); return; }
    if (o.needsLink && (o.kind === "video" || o.kind === "music")) { setStep({ type: "embed", kind: o.kind }); setValue(""); return; }
    if (o.kind) run(() => api.addBlock(o.kind!));
  };

  const submitStep = () => {
    if (!step || step.type === "form" || !value.trim() || busy) return;
    if (step.type === "platform") {
      const url = buildUrl(step.p, value);
      if (asIcon && api.addIcon && ICONABLE.has(step.p.key)) return run(() => api.addIcon!(step.p.key, url));
      return run(() => api.addLink(url, titleFor(step.p, value)));
    }
    const v = value.trim();
    if (!looksLikeLink(v)) { setError("Paste a link, like youtube.com/watch?v=…"); return; }
    return run(() => api.addBlock(step.kind, { url: /^https?:\/\//i.test(v) ? v : `https://${v}`, title: "" }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 sm:items-start sm:p-4 sm:pt-[8vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Add to your page" className="flex max-h-[88dvh] w-full max-w-[720px] flex-col rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-2xl sm:max-h-[84vh] sm:rounded-[24px] sm:p-7">
        <div className="mb-4 flex items-center gap-2">
          {step && <button type="button" aria-label="Back" onClick={() => { setStep(null); setError(""); }} className="rounded-lg p-1.5 hover:bg-app"><ArrowLeft size={18} /></button>}
          <h2 className="flex-1 font-display text-xl font-bold">
            {step ? (step.type === "platform" ? `Add ${step.p.label}` : step.type === "form" ? "Add a form" : step.kind === "video" ? "Add a video" : "Add music") : linksOnly ? "Add a link" : "Add to your page"}
          </h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 hover:bg-app"><X size={20} /></button>
        </div>

        {step?.type === "form" ? (
          <div className="space-y-2.5 pb-2">
            <p className="text-sm text-muted">Pick the form this card opens. People fill it in on its own page.</p>
            {forms.length === 0 && (
              <a href="/dashboard/forms/new" className="flex min-h-14 items-center gap-3 rounded-2xl border-2 border-accent bg-accent-soft px-4 text-left text-[15px] font-semibold"><Plus size={18} /> Make your first form</a>
            )}
            <ul className="space-y-2">
              {forms.map((f) => (
                <li key={f.id}>
                  <button type="button" disabled={busy} onClick={() => run(() => api.addBlock("form", { form_id: f.id, title: f.title }))} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line px-4 text-left hover:bg-app">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><ClipboardList size={17} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{f.title}</span><span className="block truncate text-xs text-muted">rinkbio.com/f/{f.slug}{f.status === "closed" ? " · closed" : ""}</span></span>
                  </button>
                </li>
              ))}
            </ul>
            {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
          </div>
        ) : step ? (
          <form onSubmit={(e) => { e.preventDefault(); submitStep(); }} className="space-y-3 pb-2">
            {/* a profile that can also be an icon (Figma B4b): the box, two pictures to pick from, then one wide button */}
            {step.type === "platform" && api.addIcon && ICONABLE.has(step.p.key) ? (
              <>
                <HandleInput ref={input} size="lg" platform={step.p} value={value}
                  left={<BrandTile k={step.p.key} size={26} />}
                  onValue={(v) => { setValue(v); setError(""); const hit = detectPlatform(v); if (hit && hit.key !== step.p.key) setStep({ type: "platform", p: hit }); }} />
                {step.p.key === "email" && <p className="text-xs text-muted">Opens their email app with your address filled in.</p>}
                <p className="pt-2 text-[13px] font-semibold">Where should it show?</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {([true, false] as const).map((v) => (
                    <button key={String(v)} type="button" onClick={() => setAsIcon(v)} aria-pressed={asIcon === v}
                      className={"rounded-2xl p-3.5 text-left " + (asIcon === v ? "border-2 border-ink" : "row-tap border border-line")}>
                      <span className="flex h-[86px] flex-col justify-center gap-2.5 rounded-xl bg-accent-soft px-2.5">
                        {v ? (
                          <>
                            <span className="flex items-center gap-2"><i className="grid h-[18px] w-[18px] place-items-center rounded-full bg-accent text-[8px] font-bold not-italic text-white">A</i><i className="block h-1.5 w-12 rounded-full bg-ink/15" /></span>
                            <span className="flex items-center gap-1.5">
                              <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-white ring-2 ring-accent"><BrandTile k={step.p.key} size={13} radius={4} /></span>
                              {["tiktok", "youtube"].filter((k) => k !== step.p.key).map((k) => <span key={k} className="grid h-[22px] w-[22px] place-items-center rounded-full bg-white"><BrandTile k={k} size={13} radius={4} /></span>)}
                            </span>
                          </>
                        ) : (
                          <span className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-xs font-semibold"><BrandTile k={step.p.key} size={18} radius={5} /> {step.p.key === "email" ? "Email me" : `Follow me on ${step.p.label}`}</span>
                        )}
                      </span>
                      <span className="mt-3 block text-[13px] font-semibold">{v ? "Icon under your name" : "A card on the page"}</span>
                      <span className="mt-1 block text-xs text-muted">{v ? "Small and tidy. Best for profiles." : "Bigger. Shows clicks in Insights."}</span>
                    </button>
                  ))}
                </div>
                {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
                <button disabled={busy || !value.trim()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-semibold text-white disabled:opacity-50">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add {step.p.label}
                </button>
              </>
            ) : (
            <>
            <div className="flex items-center gap-2">
              {step.type === "platform" ? (
                <HandleInput ref={input} className="flex-1" size="lg" platform={step.p} value={value}
                  left={<BrandTile k={step.p.key} size={26} />}
                  onValue={(v) => { setValue(v); setError(""); const hit = detectPlatform(v); if (hit && hit.key !== step.p.key) setStep({ type: "platform", p: hit }); }} />
              ) : (
                <label className="flex min-w-0 flex-1 cursor-text items-center rounded-xl border border-line bg-app px-3.5 focus-within:border-ink focus-within:bg-surface">
                  <input ref={input} value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} autoComplete="off" inputMode="url"
                    placeholder={step.kind === "video" ? "youtube.com/watch?v=…" : "open.spotify.com/…"} className="min-w-0 flex-1 bg-transparent py-3.5 text-[15px] font-medium outline-none" />
                </label>
              )}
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
            </>
            )}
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

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pb-1">
              {pastedIsLink && (
                <button type="button" onClick={submitPasted} disabled={busy}
                  className="flex w-full items-center gap-3.5 rounded-2xl border-2 border-accent bg-accent-soft p-3 text-left">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-white">{busy ? <Loader2 size={18} className="animate-spin" /> : <Link2 size={18} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{embedKind ? (embedKind === "video" ? "Add this video" : "Add this music") : "Add this link"}</span>
                    <span className="block truncate text-[13px] text-muted">{pasted}</span>
                  </span>
                  <span className="text-xs font-semibold text-accent">Enter ↵</span>
                </button>
              )}

              {platforms.length > 0 && (
                <section>
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted">{linksOnly ? "Where does it go?" : "Your profiles"}</h3>
                  <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {platforms.map((o) => (
                      <li key={o.id}>
                        <button type="button" onClick={() => choose(o)} disabled={busy}
                          className="group flex w-full flex-col items-center gap-2 card-tap rounded-2xl bg-app px-1 py-3 hover:bg-subtle">
                          <BrandTile k={o.platform!.key} size={44} />
                          <span className="max-w-full truncate px-1 text-xs font-semibold">{o.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {!q && !allPlatforms && (
                    <button type="button" onClick={() => setAllPlatforms(true)} className="-mb-2 mt-1 py-2 text-xs font-semibold text-accent">More: Facebook, LinkedIn, Snapchat, Telegram, website…</button>
                  )}
                </section>
              )}

              {blocks.length > 0 && (
                <section>
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted">Blocks</h3>
                  <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {blocks.map((o) => {
                      const Icon = ICON[o.kind!];
                      return (
                        <li key={o.id} className={o.wide ? "col-span-2" : ""}>
                          <button type="button" onClick={() => choose(o)} disabled={busy} style={{ background: o.tint }}
                            className="flex h-full min-h-[88px] w-full flex-col justify-between card-tap rounded-2xl p-3.5 text-left">
                            <span className="grid h-8 w-8 place-items-center rounded-full bg-white/80 text-ink">{Icon && <Icon size={16} />}</span>
                            <span className="mt-3 block">
                              <span className="block text-[14px] font-bold leading-tight">{o.label}</span>
                              <span className="mt-0.5 block text-[11.5px] leading-snug text-ink/60">{o.desc}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {platforms.length === 0 && blocks.length === 0 && !pastedIsLink && (
                <p className="px-2 py-8 text-center text-sm text-muted">Nothing matches “{query}”. Paste a link to add it.</p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
