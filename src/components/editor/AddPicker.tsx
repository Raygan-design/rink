"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Lock, AlignLeft, ArrowLeft, ClipboardList, Clock, Copy, Globe, Heart, Hourglass, Image as ImageIcon, Link2, Loader2, MapPin, MessageCircle, Music, Play, Plus, Search, Type, X,
} from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { HandleInput } from "@/components/HandleInput";
import { normalisePhone } from "@/lib/blocks";
import { embedFor } from "@/lib/embeds";
import { buildUrl, detectPlatform, LINK_PLATFORMS, platformByKey, titleFor, type LinkPlatform } from "@/lib/platforms";
import { useModal } from "@/components/useModal";
import { useInertBehind } from "@/components/Dialog";
import { FeatureUpgradeDialog } from "@/components/plan/UpgradeDialog";
import type { BillingProps } from "@/components/settings/BillingScreen";
import { CARD_NAME } from "@/lib/plan-limits";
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
  /** a small chip under the list instead of a full row (Figma G10 "More:") */
  chip?: boolean;
}

const plat = (key: string, desc = ""): Option => ({ id: key, label: platformByKey(key).label, desc, platform: platformByKey(key) });

/** Platforms: shown as a grid of real logos. */
const PLATFORMS: Option[] = [
  "instagram", "tiktok", "youtube", "whatsapp", "x", "spotify", "threads", "substack", "email", "pinterest", "medium", "reddit",
  "facebook", "linkedin", "snapchat", "telegram", "twitch", "apple-music", "soundcloud", "github", "website",
].map((k) => plat(k));
/** The two rows of six shown before "More" (Figma B · Add sheet). */
const QUICK = new Set(["instagram", "tiktok", "youtube", "whatsapp", "x", "spotify", "threads", "substack", "email", "pinterest", "medium", "reddit"]);

/** Things you can add (Figma G10): rows of two with a soft icon, then the rarer ones as small chips. */
const BLOCKS: Option[] = [
  { id: "website", label: "Website", desc: "Any link, with its picture", platform: platformByKey("website") },
  { id: "video", label: "Video", desc: "YouTube, TikTok, Vimeo", kind: "video", needsLink: true },
  { id: "music", label: "Music", desc: "Spotify, Apple, SoundCloud", kind: "music", needsLink: true },
  { id: "whatsapp", label: "WhatsApp chat", desc: "People message you", kind: "whatsapp" },
  { id: "countdown", label: "Countdown", desc: "Build hype for a launch", kind: "countdown" },
  { id: "tip", label: "Tip jar", desc: "Get paid by link", kind: "tip" },
  { id: "photo", label: "Photo", desc: "Show a picture", kind: "photo" },
  { id: "form", label: "Form", desc: "Questions, sign-ups, enquiries", kind: "form", needsForm: true },
  { id: "map", label: "Map", desc: "Where to find you", kind: "map", chip: true },
  { id: "now", label: "Now playing", desc: "What you're up to", kind: "now", chip: true },
  { id: "heading", label: "Heading", desc: "Split into sections", kind: "heading", chip: true },
  { id: "note", label: "Note", desc: "A message to visitors", kind: "note", chip: true },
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

/** A phone number pasted on its own (0801 234 5678, +233 24 123 4567): it becomes a WhatsApp card. */
const looksLikePhone = (v: string) => /^\+?[\d\s().-]{7,20}$/.test(v.trim()) && v.replace(/\D/g, "").length >= 7;
const phoneCard = (v: string): Record<string, string> => ({ phone: normalisePhone(v, "233"), cc: "233" });

const looksLikeLink = (v: string) => /^https?:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v);

/** Adds whatever link was pasted: a video or music link becomes its own card, the rest a link card. Returns an error message or null. */
export async function addPasted(api: PickerApi, pasted: string): Promise<string | null> {
  const v = pasted.trim();
  if (looksLikePhone(v)) return api.addBlock("whatsapp", phoneCard(v));
  if (!looksLikeLink(v)) return "Paste a link, like youtube.com/watch?v=…";
  if (embedFor(v)) {
    const kind: "video" | "music" = /spotify|soundcloud|music\.apple/i.test(v) ? "music" : "video";
    return api.addBlock(kind, { url: v, title: "" });
  }
  const hit = LINK_PLATFORMS.find((x) => x.prefix && v.toLowerCase().includes(x.prefix.split("/")[0]));
  const p = hit ?? platformByKey("website");
  return api.addLink(buildUrl(p, v), titleFor(p, v));
}

export function AddPicker({ open, onClose, api, linksOnly, forms = [], locks = {}, billing }: { open: boolean; onClose: () => void; api: PickerApi; linksOnly?: boolean; /** cards this plan cannot add yet, and the plan each needs (worked out on the server) */ locks?: Partial<Record<string, "starter" | "pro">>; billing?: BillingProps; forms?: { id: string; title: string; slug: string; status: "draft" | "open" | "closed" }[] }) {
  const [query, setQuery] = useState("");
  const [step, setStep] = useState<Step | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asIcon, setAsIcon] = useState(false);
  const [allPlatforms, setAllPlatforms] = useState(false);
  const [locked, setLocked] = useState<BlockKind | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // focus stays in the window, Tab and Escape too, and the page behind can't be reached until it closes
  useModal(open, box, onClose);
  useInertBehind(open, box);
  const [canPaste, setCanPaste] = useState(false);
  useEffect(() => { setCanPaste(typeof navigator !== "undefined" && !!navigator.clipboard?.readText); }, []);

  useEffect(() => {
    if (!open) return;
    setQuery(""); setStep(null); setValue(""); setError(""); setBusy(false); setAsIcon(true); setAllPlatforms(false);
    setTimeout(() => input.current?.focus(), 30);
  }, [open]);

  useEffect(() => { if (step) setTimeout(() => input.current?.focus(), 30); }, [step]);

  const q = query.trim().toLowerCase();
  const match = (o: Option) => !q || (o.label + " " + o.desc).toLowerCase().includes(q);
  const allMatching = useMemo(() => PLATFORMS.filter(match), [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const platforms = q || allPlatforms ? allMatching : allMatching.filter((o) => QUICK.has(o.id));
  const blocks = useMemo(() => (linksOnly ? [] : BLOCKS.filter(match)), [q, linksOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = blocks.filter((o) => !o.chip);
  const chips = blocks.filter((o) => o.chip);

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
    if (busy) return;
    if (looksLikePhone(pasted) && !linksOnly) { if (locks.whatsapp) { setLocked("whatsapp"); return; } return run(() => api.addBlock("whatsapp", phoneCard(pasted))); }
    if (!pastedIsLink) return;
    if (embedKind) return run(() => api.addBlock(embedKind, { url: pasted, title: "" }));
    const hit = LINK_PLATFORMS.find((x) => x.prefix && pasted.toLowerCase().includes(x.prefix.split("/")[0]));
    const p = hit ?? platformByKey("website");
    return run(() => api.addLink(buildUrl(p, pasted), titleFor(p, pasted)));
  };

  /** a card this plan cannot add yet: the upgrade window opens instead (Figma H3) */
  const lockedOf = (o: Option) => (o.kind ? locks[o.kind] ?? null : null);
  const choose = (o: Option) => {
    setError("");
    if (o.kind && lockedOf(o)) { setLocked(o.kind); return; }
    if (o.platform) { setStep({ type: "platform", p: o.platform }); setValue(""); return; }
    if (o.needsForm) { setStep({ type: "form" }); return; }
    if (o.needsLink && (o.kind === "video" || o.kind === "music")) { setStep({ type: "embed", kind: o.kind }); setValue(""); return; }
    if (o.kind) run(() => api.addBlock(o.kind!));
  };

  const submitStep = () => {
    if (!step || step.type === "form" || !value.trim() || busy) return;
    if (step.type === "platform") {
      if (step.p.key === "whatsapp" && value.trim().startsWith("0")) { setError("Start with the country code, like 233 or 234. Or add a WhatsApp card, which lets you pick the country."); return; }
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
      <div ref={box} role="dialog" aria-modal="true" aria-label="Add to your page" className="flex max-h-[88dvh] w-full max-w-[640px] flex-col rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-2xl sm:max-h-[84vh] sm:rounded-[24px] sm:p-6">
        <div className="mb-[18px] flex items-center gap-2">
          {step && <button type="button" aria-label="Back" onClick={() => { setStep(null); setError(""); }} className="rounded-lg p-1.5 hover:bg-app"><ArrowLeft size={18} /></button>}
          <h2 className="flex-1 font-display text-[22px] font-bold leading-7">
            {step ? (step.type === "platform" ? `Add ${step.p.label}` : step.type === "form" ? "Add a form" : step.kind === "video" ? "Add a video" : "Add music") : linksOnly ? "Add a link" : "Add to your page"}
          </h2>
          <button type="button" aria-label="Close" onClick={onClose} className="hit -m-1.5 rounded-lg p-1.5 text-muted hover:bg-app hover:text-ink"><X size={20} /></button>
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
                      <span className="mt-1 block text-xs text-muted">{v ? "Small and tidy. Best for profiles." : "Bigger. Shows how many people tapped it."}</span>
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
                : step.p.key === "whatsapp" ? "Your number the way you dial it, like 0801 234 5678."
                : step.p.key === "website" ? "Paste any web address." : "Just type your handle. You can also paste the full link."}
            </p>
            {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
            </>
            )}
          </form>
        ) : (
          <>
            <form onSubmit={(e) => { e.preventDefault(); submitPasted(); }} className="relative mb-[18px]">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input ref={input} value={query} onChange={(e) => { setQuery(e.target.value); setError(""); }} autoComplete="off"
                placeholder={linksOnly ? "Paste a link or search" : "Paste a link or search"} aria-label="Paste a link or search"
                className="h-12 w-full rounded-[14px] border-2 border-line bg-surface pl-[42px] pr-3.5 text-[15px] outline-none placeholder:text-[#666C77] focus:border-ink" />
            </form>
            {error && <p role="alert" className="-mt-2.5 mb-2 text-xs font-medium text-danger">{error}</p>}

            <div className="-mx-1 min-h-0 flex-1 space-y-[18px] overflow-y-auto px-1 pb-1">
              {!pastedIsLink && !linksOnly && looksLikePhone(pasted) && (
                <button type="button" onClick={submitPasted} disabled={busy}
                  className="flex w-full items-center gap-3.5 rounded-2xl border-2 border-accent bg-accent-soft p-3 text-left">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-white">{busy ? <Loader2 size={18} className="animate-spin" /> : <MessageCircle size={18} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">Add as a WhatsApp chat</span>
                    <span className="block truncate text-[13px] text-muted">{pasted}</span>
                  </span>
                  <span className="text-xs font-semibold text-accent">Enter ↵</span>
                </button>
              )}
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

              {!pastedIsLink && !q && canPaste && (
                // Figma Phone · Add to your page: one tap adds the link you copied (the phone asks first)
                <button type="button" disabled={busy} onClick={async () => {
                  try { const v = (await navigator.clipboard.readText()).trim(); if (looksLikeLink(v)) { setQuery(v); } else setError("There is no link on your clipboard. Copy one first."); } catch { setError("Rink couldn't read your clipboard. Paste the link in the box instead."); }
                }} className="card-tap flex w-full items-center gap-3 rounded-[14px] bg-accent-soft px-3.5 py-3 text-left md:hidden">
                  <Copy size={18} className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-[17px]">Paste from clipboard</span><span className="block truncate text-xs text-muted">Adds the link you copied</span></span>
                </button>
              )}

              {platforms.length > 0 && (
                <section>
                  {/* one line on a computer ("Or choose what to add"); "Your profiles" and "Blocks" on a phone (Figma G10 / Phone · Add to your page) */}
                  <h3 className="mb-2.5 text-[13px] font-semibold text-muted">{linksOnly ? "Where does it go?" : <><span className="md:hidden">Your profiles</span><span className="hidden md:inline">Or choose what to add</span></>}</h3>
                  <ul className="grid grid-cols-4 gap-2 md:grid-cols-6">
                    {platforms.map((o) => (
                      <li key={o.id}>
                        <button type="button" onClick={() => choose(o)} disabled={busy}
                          className="card-tap flex h-[71px] w-full flex-col items-center justify-center gap-1.5 rounded-[14px] border border-line bg-surface hover:bg-app">
                          <BrandTile k={o.platform!.key} size={30} radius={9} />
                          <span className="max-w-full truncate text-[10px] font-medium leading-[13px] tracking-[-0.01em] md:px-0.5 md:text-[11px] md:tracking-normal">{o.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {!q && !allPlatforms && (
                    <button type="button" onClick={() => setAllPlatforms(true)} className="hit mt-2 py-1 text-left text-xs font-medium text-[#E04A26] hover:underline">More: Facebook, LinkedIn, Snapchat, Telegram, website…</button>
                  )}
                </section>
              )}

              {rows.length > 0 && (
                <section>
                  <h3 className="mb-2.5 text-[13px] font-semibold text-muted md:hidden">Cards</h3>
                  <ul className="grid grid-cols-2 gap-2">
                    {rows.map((o) => {
                      const Icon = o.kind ? ICON[o.kind] : Globe;
                      return (
                        <li key={o.id}>
                          <button type="button" onClick={() => choose(o)} disabled={busy}
                            className="card-tap flex min-h-[60px] w-full items-center gap-2.5 rounded-[14px] border border-line bg-surface p-2.5 text-left hover:bg-app md:p-3">
                            <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent">{Icon && <Icon size={17} />}</span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-4 md:truncate">{o.label}{lockedOf(o) && <span className="inline-flex items-center gap-1 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"><Lock size={9} strokeWidth={2.6} aria-hidden />{lockedOf(o) === "pro" ? "Pro" : "Starter"}</span>}</span>
                              <span className="mt-px hidden truncate text-[11px] leading-[13px] text-muted md:block">{o.desc}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {chips.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted">More:</span>
                  {chips.map((o) => (
                    <button key={o.id} type="button" onClick={() => choose(o)} disabled={busy} title={o.desc}
                      className="hit rounded-full border border-line px-2.5 py-[5px] text-xs font-medium leading-[15px] hover:bg-app">{o.label}</button>
                  ))}
                </div>
              )}

              {!q && !linksOnly && <p className="hidden text-xs text-muted md:block">Tip: paste any link and we work out the rest. New cards go to the top of your page.</p>}

              {platforms.length === 0 && blocks.length === 0 && !pastedIsLink && (
                <p className="px-2 py-8 text-center text-sm text-muted">Nothing matches “{query}”. Paste a link to add it.</p>
              )}
            </div>
          </>
        )}
      </div>
      {locked && (() => {
        const need = locks[locked] ?? "pro";
        const W: Record<string, { body: string }> = {
          tip: { body: "Let people send you a thank-you payment right from your page." },
          form: { body: "Show one of your forms as a card on your page." },
          countdown: { body: "Build hype for a launch with a live countdown." },
          whatsapp: { body: "Let people message you on WhatsApp in one tap." },
        };
        const inc = need === "pro" ? ["All-time insights", "Smart page rules", "Data export for analytics, forms and invoices", "Unlimited invoices and forms"] : ["Remove “Made with Rink”", "Invoices and forms (up to 10 invoices a month)", "90 days of insights", "Countdown and WhatsApp cards"];
        return <FeatureUpgradeDialog open onClose={() => setLocked(null)} billing={billing} need={need} title={`${CARD_NAME[locked] ?? "This card"} ${locked === "tip" ? "is" : "are"} on ${need === "pro" ? "Pro" : "Starter"}`} body={W[locked]?.body ?? ""} includes={inc} />;
      })()}
    </div>
  );
}
