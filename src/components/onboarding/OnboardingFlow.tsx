"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, GripVertical, Loader2, Sparkles, X } from "lucide-react";
import { checkUsername, completeOnboarding } from "@/app/onboarding/actions";
import { BrandTile } from "@/components/BrandIcon";
import { AddPicker } from "@/components/editor/AddPicker";
import { HandleInput } from "@/components/HandleInput";
import { Logo } from "@/components/Logo";
import { CLAIM_KEY } from "@/components/landing/ClaimForm";
import { PublicPage } from "@/components/public/PublicPage";
import { BRAND } from "@/lib/brand";
import { buildUrl, detectPlatform, platformByKey, titleFor } from "@/lib/platforms";
import { FIRST_LOOKS } from "@/lib/presets";
import type { BlockRow, Layout, PageRow, Social } from "@/lib/types";
import { useModal } from "@/components/useModal";
import { cx } from "@/lib/utils";

const STEPS = ["Your link", "Your profiles", "Your look"] as const;
const DRAFT_KEY = "rink-onboarding-draft";
// four quick picks; "More" opens the full list (and any pasted link)
const PROFILES = ["instagram", "tiktok", "youtube", "spotify"];

const GHOST_BTN = "inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 text-[15px] font-semibold text-ink hover:border-ink/40 disabled:opacity-60";
const MAIN_BTN = "inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-[15px] font-semibold text-white disabled:opacity-60";

/** a phone is narrower than md (768px) */
function usePhone() {
  // null while the page is still loading (the server can't know the screen): the layout stays hidden on a phone
  // until the real answer is in, so it never flashes the computer layout first
  return useSyncExternalStore<boolean | null>(
    (cb) => { const m = window.matchMedia("(max-width: 767px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => null,
  );
}

/** Your real page in a small dark phone frame; it changes the moment you pick a look. */
function PagePreview({ children, peek, scrollKey, bg }: { children: React.ReactNode; /** the page colour, so the frame is filled when the page is short */ bg?: string; /** scrolls to the bottom when this changes (a card was added) */ scrollKey?: unknown; /** short box: the phone frame starts near the top and runs off the bottom, like the page editor */ peek?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // a new card lands at the bottom of the page: scroll the preview so it is in view
  useEffect(() => { const el = scroller.current; if (el && scrollKey !== undefined) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }, [scrollKey]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = peek ? Math.max(0, size.h - 44) : Math.max(0, size.h - 12);
  const W = Math.max(0, peek ? Math.min(size.w - 64, 250) : Math.min(size.w - 32, 300, H * 0.5));
  const zoom = Math.max(0.2, (W - 12) / 390);
  return (
    <div ref={box} className={cx("relative overflow-hidden bg-[#F2F4F7]", peek ? "h-full" : "min-h-0 flex-1")}>
      {peek && <p className="absolute left-3 top-3 z-10 w-fit rounded-full bg-surface px-3 py-1 text-[11px] font-semibold"><span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-ok align-middle" />Live preview</p>}
      {(peek ? size.h > 90 : H > 90) && (
        <div className={cx("absolute left-1/2 -translate-x-1/2 bg-ink p-1.5", peek ? "top-11 rounded-t-[34px] pb-0" : "top-1.5 rounded-[28px]")} style={{ width: W, height: H }} role="img" aria-label="Your page, with the look you picked">
          <div className={cx("overflow-hidden", peek ? "rounded-t-[28px]" : "rounded-[22px]")} style={{ height: peek ? H - 6 : H - 12 }}>
            {/* scrolls like the real page when there are more cards than fit; the cards themselves can't be clicked here */}
            <div ref={scroller} className="overscroll-contain overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ height: peek ? H - 6 : H - 12 }}>
              <div aria-hidden className="pointer-events-none select-none" style={{ background: bg, zoom, width: 390, minHeight: (peek ? H - 6 : H - 12) / zoom }}>{children}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** the three bars at the top are buttons: go back to a step you passed, or forward one step (it checks the step first) */
function StepBar({ step, onGo }: { step: number; onGo: (i: number) => void }) {
  return (
    <>
      <div className="ml-auto flex items-center max-[339px]:hidden">
        {STEPS.map((s, i) => (
          <button key={s} type="button" onClick={() => onGo(i)} aria-label={`Step ${i + 1}: ${s}`} aria-current={i === step ? "step" : undefined} className="-my-3 px-[3px] py-3">
            <i className={cx("block h-1.5 rounded-full transition-all", i === step ? "w-9 bg-accent" : i < step ? "w-5 bg-accent" : "w-5 bg-subtle")} />
          </button>
        ))}
      </div>
      <span className="whitespace-nowrap text-[13px] font-medium text-muted">Step {step + 1} of {STEPS.length}</span>
    </>
  );
}

type Avail = { state: "idle" | "checking" | "ok" | "bad"; reason?: string };
/** One link from step 2: an app and what was typed, and whether it shows as a card or a small icon under the name. */
interface Item { id: number; platform: string; value: string; as: "card" | "icon"; title?: string }

/** A few free alternatives when the name someone wants is taken. */
function suggestions(wanted: string) {
  const base = wanted.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 20);
  if (base.length < 3) return [];
  return [...new Set([base, `${base}hq`, `its${base}`, `${base}.official`, `the${base}`])].filter((x) => x !== wanted).slice(0, 4);
}

export function OnboardingFlow({ defaultName, defaultClaim = "", cc = "233", demo }: { defaultName: string; defaultClaim?: string; /** phone country code for numbers typed the local way */ cc?: string; /** /demo/onboarding: Finish explains instead of publishing */ demo?: boolean }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(defaultName);
  const [username, setUsername] = useState(defaultClaim);
  const [peek, setPeek] = useState(false);
  const [bio, setBio] = useState("");
  const [vibe, setVibe] = useState("soft"); // one of FIRST_LOOKS
  const [layout] = useState<Layout>("list"); // there is one layout
  const nextId = useRef(1);
  const [items, setItems] = useState<Item[]>([{ id: 0, platform: "instagram", value: "", as: "card" }]);
  const [avail, setAvail] = useState<Avail>({ state: "idle" });
  const [free, setFree] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [picking, setPicking] = useState(false);
  const [stripped, setStripped] = useState(false);
  const [restored, setRestored] = useState(false);
  const peekBox = useRef<HTMLDivElement>(null);
  const phone = usePhone();
  useModal(peek, peekBox, () => setPeek(false));
  // a refresh (or a phone that reloads the tab) keeps what was typed
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null");
      if (d && typeof d === "object") {
        if (typeof d.name === "string") setName(d.name);
        if (typeof d.username === "string" && d.username) setUsername(d.username);
        if (typeof d.bio === "string") setBio(d.bio);
        if (typeof d.vibe === "string" && FIRST_LOOKS.some((l) => l.key === d.vibe)) setVibe(d.vibe);
        if (Array.isArray(d.items) && d.items.length) {
          const ok = d.items.filter((x: Item) => x && typeof x.value === "string" && typeof x.platform === "string");
          if (ok.length) { setItems(ok); nextId.current = Math.max(...ok.map((x: Item) => x.id ?? 0)) + 1; }
        }
        if ([0, 1, 2].includes(d.step)) setStep(d.step);
      }
    } catch {}
    setRestored(true);
  }, []);
  useEffect(() => {
    if (!restored || demo) return;
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, name, username, bio, vibe, items })); } catch {}
  }, [restored, demo, step, name, username, bio, vibe, items]);
  // each step: back to the top and announce it (a screen reader hears nothing otherwise)
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
  }, [step]);

  // a name picked on the landing page comes along through sign-up
  useEffect(() => {
    try {
      const c = localStorage.getItem(CLAIM_KEY);
      if (c) { setUsername((u) => u || c); localStorage.removeItem(CLAIM_KEY); }
    } catch {}
  }, []);

  // availability check, debounced; when taken, offer free names
  useEffect(() => {
    const v = username.trim().toLowerCase();
    if (!v) { setAvail({ state: "idle" }); setFree([]); return; }
    setAvail({ state: "checking" });
    const t = setTimeout(async () => {
      const r = await checkUsername(v);
      setAvail(r.ok ? { state: "ok" } : { state: "bad", reason: r.reason });
    }, 350);
    return () => clearTimeout(t);
  }, [username]);
  // a few other free names, shown either way ("Also free:" in Figma E1); typing the name only changes these,
  // so the link is not checked again (and "Continue" is not blocked) while the name is typed
  useEffect(() => {
    const v = username.trim().toLowerCase();
    if (!v) return;
    const t = setTimeout(async () => {
      const ideas = suggestions(v);
      const ok: string[] = [];
      for (const s of ideas) { if ((await checkUsername(s)).ok) ok.push(s); if (ok.length === 3) break; }
      setFree(ok);
    }, 350);
    return () => clearTimeout(t);
  }, [username]);

  const theme = useMemo(() => (FIRST_LOOKS.find((l) => l.key === vibe) ?? FIRST_LOOKS[1]).theme, [vibe]);
  const filled = items.filter((it) => it.value.trim()).map((it) => {
    const p = platformByKey(it.platform);
    return { ...it, url: buildUrl(p, it.value, cc), shownTitle: it.title || titleFor(p, it.value) };
  });
  const cards = filled.filter((it) => it.as === "card");
  const icons = filled.filter((it) => it.as === "icon");
  const iconsOf = (list: typeof icons): Social[] => list.map((it) => ({ platform: it.platform, url: it.url }));
  const setItem = (id: number, patch: Partial<Item>) => setItems((l) => l.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const previewPage = useMemo<PageRow>(() => ({
    id: "draft", owner: "draft", username: username || "yourname", display_name: name || "Your name", bio, avatar_url: null,
    layout, use_case: null, theme, published: true, created_at: "",
    socials: iconsOf(icons),
  }), [username, name, bio, layout, theme, icons]);  

  const previewBlocks = useMemo<BlockRow[]>(() => {
    const shown = cards.map((c) => ({ title: c.shownTitle, url: c.url }));
    // blank cards until there is something to show (Figma E1), unless icons already fill the page
    const src = shown.length ? shown : icons.length ? [] : [{ title: "\u00a0", url: "" }, { title: "\u00a0", url: "" }, { title: "\u00a0", url: "" }];
    return src.map((c, i) => ({
      id: `d${i}`, page_id: "draft", kind: "link" as const, size: "w",
      position: i, data: { title: c.title }, link_id: null, visible: true, starts_at: null, ends_at: null,
      link: c.url ? { slug: "", destination: c.url, title: c.title } : null,
    }));
  }, [cards, icons, layout]);  

  function next() {
    setError("");
    if (step === 0) {
      if (!name.trim()) return setError("Add your name or brand.");
      if (!username.trim()) return setError("Type the link you want, like yourname.");
      if (avail.state === "checking") return setError("Checking that link name. Try again in a second.");
      if (avail.state !== "ok") return setError(avail.reason ?? "Pick a link name that's available.");
    }
    if (step === 1) {
      for (const it of filled) {
        const p = platformByKey(it.platform);
        const digits = it.url.replace(/\D/g, "");
        if (it.platform === "whatsapp" && (digits.length < 8 || digits.length > 15)) return setError("Check your WhatsApp number. Type it the way you dial it, like 0801 234 5678.");
        if (it.platform === "email" && !/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(it.url)) return setError("Check your email address. It should look like name@gmail.com.");
        if (it.platform !== "whatsapp" && it.platform !== "email" && /\s/.test(it.url.trim())) return setError(`Check the ${p.label} box. A username or link can't have spaces.`);
      }
    }
    if (step < STEPS.length - 1) return setStep(step + 1);
    if (demo) return setError("This is a demo, so nothing is published. Sign up to make your page.");
    start(async () => {
      const socials = iconsOf(icons);
      const links = cards.map((c) => ({ title: c.shownTitle, url: c.url }));
      try { sessionStorage.removeItem(DRAFT_KEY); } catch {}
      const r = await completeOnboarding({ username, display_name: name, bio, use_case: "other", layout, theme, links, socials });
      if (r?.error) {
        setError(r.error);
        try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, name, username, bio, vibe, items })); } catch {}
      }
    });
  }

  // a tile adds that app; tapping it again takes the last one of that app off
  const toggle = (k: string) => setItems((l) => {
    const last = [...l].reverse().find((it) => it.platform === k);
    return last ? l.filter((it) => it !== last) : [...l, { id: nextId.current++, platform: k, value: "", as: "card" }];
  });
  const last = step === STEPS.length - 1;
  const go = (i: number) => { if (i === step) return; setError(""); if (i < step) setStep(i); else next(); };

  // links can be dragged into a new order (on a keyboard: arrow up/down on the grip), like the cards in the page editor
  const dragId = useRef<number | null>(null);
  const [armed, setArmed] = useState<number | null>(null);
  const moveTo = (from: number, to: number) => setItems((l) => {
    const a = l.findIndex((x) => x.id === from), b = l.findIndex((x) => x.id === to);
    if (a < 0 || b < 0 || a === b) return l;
    const c = [...l]; const [m] = c.splice(a, 1); c.splice(b, 0, m); return c;
  });
  const nudge = (id: number, dir: -1 | 1) => setItems((l) => {
    const a = l.findIndex((x) => x.id === id), b = a + dir;
    if (a < 0 || b < 0 || b >= l.length) return l;
    const c = [...l]; [c[a], c[b]] = [c[b], c[a]]; return c;
  });

  // phones, last step: your real page above, the looks in a panel below (Figma "Pick a look · live")
  if (phone && step === 2) {
    return (
      <main className="fixed inset-0 z-40 flex flex-col bg-surface">
        <div className="flex h-14 shrink-0 items-center gap-3 px-4">
          <Logo />
          <StepBar step={step} onGo={go} />
        </div>
        <button type="button" onClick={() => { setError(""); setStep(step - 1); }} className="mx-4 mb-2 inline-flex min-h-9 w-fit items-center gap-1 text-[13px] font-medium text-muted hover:text-ink"><ArrowLeft size={15} /> Back</button>
        <div className="mx-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px]"><PagePreview bg={theme.bg}><PublicPage page={previewPage} blocks={previewBlocks} preview /></PagePreview></div>
        <section className="relative shrink-0 rounded-t-[24px] border-t border-line bg-surface">
          <div className="px-5 pb-1 pt-4">
            <h1 className="font-display text-xl font-bold leading-tight">Pick a look</h1>
            <p className="mt-0.5 text-[13px] text-muted">Tap one to try it on. You can change everything later.</p>
          </div>
          <div className="swipe-row gap-3 px-5 py-3">
            {FIRST_LOOKS.map((v) => {
              const on = vibe === v.key;
              const dark = v.theme.text === "#FFFFFF";
              return (
                <button key={v.key} type="button" onClick={() => setVibe(v.key)} aria-pressed={on} className="flex w-[96px] shrink-0 flex-col items-center gap-1.5 text-left">
                  <span className={cx("flex h-[104px] w-full flex-col items-center gap-1.5 rounded-2xl p-2.5", on ? "border-[3px] border-ink" : "border border-line")} style={{ background: v.theme.bg }}>
                    <span className="grid h-6 w-6 place-items-center rounded-full font-display text-xs font-bold text-white" style={{ background: v.theme.accent }}>{(name || "A").slice(0, 1).toUpperCase()}</span>
                    {[0, 1, 2].map((k) => (
                      <span key={k} className="flex h-4 w-full items-center rounded-md px-1.5" style={{ background: v.theme.button }}>
                        <i className={cx("block h-1 w-8 rounded-sm", dark ? "bg-white/35" : "bg-ink/35")} />
                      </span>
                    ))}
                  </span>
                  <span className={cx("flex min-h-6 items-center gap-1 text-[13px]", on ? "font-semibold" : "font-medium")}>
                    {on && <span className="grid h-4 w-4 place-items-center rounded-full bg-ok text-white"><Check size={10} strokeWidth={3} /></span>}{v.name}
                  </span>
                </button>
              );
            })}
          </div>
          {error && <p role="alert" className="absolute inset-x-4 bottom-full mb-2 rounded-xl bg-[#FEF3F2] px-4 py-2.5 text-sm font-medium text-danger shadow-md">{error}</p>}
          <div className="flex items-center gap-2.5 border-t border-line px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3">
            <button type="button" onClick={next} disabled={pending} className={cx(MAIN_BTN, "flex-1")}>
              {pending ? <><Loader2 size={16} className="animate-spin" /> Publishing…</> : <><Sparkles size={16} /> Finish and go live</>}
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <>
    {phone === null && <div className="p-5 md:hidden" aria-busy="true"><Logo /><p className="mt-6 flex items-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin" /> Getting your page ready…</p></div>}
    <main className={cx("grid min-h-dvh grid-cols-[minmax(0,1fr)]", phone === null && "max-md:invisible", step === 2 ? "lg:grid-cols-[minmax(0,1fr)_520px]" : "lg:grid-cols-[minmax(0,1fr)_560px]")}>
      <AddPicker open={picking} onClose={() => setPicking(false)} linksOnly
        api={{ addLink: async (url, title) => { setItems((l) => [...l, { id: nextId.current++, platform: detectPlatform(url)?.key ?? "website", value: url, as: "card", title }]); return null; }, addBlock: async () => "You can add that once your page is live." }} />
      <div className="flex min-w-0 flex-col px-5 pb-44 pt-5 sm:px-12 sm:py-7 lg:px-24 lg:pt-9">
        <div className="flex items-center gap-4">
          <Logo />
          <StepBar step={step} onGo={go} />
        </div>

        {/* top-aligned on a phone, so the keyboard doesn't push it around */}
        <div className="w-full max-w-[560px] pb-10 pt-7 sm:my-auto sm:py-10"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && (e.target as HTMLElement).tagName === "INPUT" && !pending) { e.preventDefault(); next(); } }}>
          <p className="sr-only" aria-live="polite">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>
          {step > 0 && <button type="button" onClick={() => { setError(""); setStep(step - 1); }} className="-my-2 mb-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-muted hover:text-ink"><ArrowLeft size={15} /> Back</button>}

          {step === 0 && (
            <section className="space-y-5">
              <Heading title="Claim your link" sub="This is the one link you will share everywhere." />
              <div>
                <div className={cx("flex items-center rounded-xl border-2 bg-surface px-4 py-3 text-[17px]",
                  avail.state === "bad" ? "border-danger" : "border-ink")}>
                  <span className="text-muted">{BRAND.host}/</span>
                  <input autoFocus value={username} onChange={(e) => { const raw = e.target.value.toLowerCase(); const clean = raw.replace(/[^a-z0-9_.-]/g, ""); setStripped(clean !== raw); setError(""); setUsername(clean); }} aria-label="Your link"
                    placeholder="yourname" className="min-w-0 flex-1 bg-transparent font-semibold outline-none" maxLength={30} />
                  {avail.state === "checking" && <Loader2 size={16} className="animate-spin text-muted" />}
                </div>
                <div aria-live="polite">
                  {stripped && <p className="mt-2 text-xs text-muted">Letters, numbers, dots, dashes and underscores only.</p>}
                  {avail.state === "ok" && <p className="mt-2 flex items-center gap-1 text-xs font-medium text-ok-ink"><Check size={14} /> {BRAND.host}/{username} is yours</p>}
                  {avail.state === "bad" && <p className="mt-2 text-[13px] font-medium text-danger">{avail.reason}</p>}
                </div>
                {free.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted">{avail.state === "ok" ? "Also free:" : "Free:"}</span>
                    {free.map((s) => <button key={s} type="button" onClick={() => setUsername(s)} className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3.5 text-xs font-medium hover:border-ink">{s}</button>)}
                  </div>
                )}
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-semibold">Your name</span>
                <input value={name} onChange={(e) => { setName(e.target.value); setError(""); }} placeholder="Your name or brand" maxLength={60} className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] focus:border-ink" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-semibold">One line about you (optional)</span>
                <input value={bio} onChange={(e) => setBio(e.target.value.slice(0, 160))} placeholder="Singer, songwriter and storyteller" className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] focus:border-ink" />
              </label>
            </section>
          )}

          {step === 1 && (
            <section className="space-y-5">
              <Heading title="Where can people find you?" sub="Tap an app, then type your username. Your page updates as you go." />
              {/* on a phone and tablet the page sits right here, so you see each link land (a computer has it on the right) */}
              <div className="h-[236px] overflow-hidden rounded-[20px] lg:hidden">
                <PagePreview peek bg={theme.bg} scrollKey={cards.length + icons.length}><PublicPage page={previewPage} blocks={previewBlocks} preview /></PagePreview>
              </div>
              <div>
                <p className="mb-2.5 text-[13px] font-semibold">Add yours</p>
                <div className="flex flex-wrap gap-2.5">
                  {PROFILES.map((k) => {
                    const on = items.some((it) => it.platform === k);
                    return (
                      <button key={k} type="button" onClick={() => toggle(k)} aria-pressed={on} aria-label={platformByKey(k).label}
                        className={cx("relative grid h-14 w-14 place-items-center rounded-2xl bg-surface", on ? "border-2 border-ink" : "border border-line hover:border-ink/30")}>
                        <BrandTile k={k} size={34} radius={10} />
                        {on && <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ok text-white"><Check size={11} strokeWidth={3} /></span>}
                      </button>
                    );
                  })}
                  <button type="button" onClick={() => setPicking(true)} aria-label="More apps, or paste a link"
                    className="grid h-14 w-14 place-items-center rounded-2xl border border-line bg-surface text-xs font-semibold text-muted hover:border-ink/30 hover:text-ink">More</button>
                </div>
              </div>
              {items.length > 0 && (
                <ul className="space-y-2.5">
                  {items.map((it) => {
                    const p = platformByKey(it.platform);
                    return (
                      <li key={it.id} draggable={armed === it.id}
                        onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; dragId.current = it.id; }}
                        onDragEnter={() => { if (dragId.current !== null) moveTo(dragId.current, it.id); }}
                        onDragOver={(e) => e.preventDefault()}
                        onDragEnd={() => { dragId.current = null; setArmed(null); }}
                        className={cx("flex flex-wrap items-center gap-x-1.5 gap-y-2 rounded-2xl border border-line bg-surface p-2", armed === it.id && "opacity-60")}>
                        <button type="button" aria-label={`Move ${p.label}. Drag, or use the up and down arrow keys.`} onPointerDown={() => setArmed(it.id)} onPointerUp={() => setArmed(null)}
                          onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); nudge(it.id, e.key === "ArrowUp" ? -1 : 1); } }}
                          className="order-1 grid h-9 w-6 shrink-0 cursor-grab place-items-center text-muted hover:text-ink active:cursor-grabbing"><GripVertical size={16} /></button>
                        <HandleInput className="order-2 min-w-[120px] flex-1" platform={p} value={it.value} left={<BrandTile k={it.platform} size={28} radius={8} />}
                          onValue={(v) => setItem(it.id, { value: v })} />
                        <div role="group" aria-label={`${p.label}: card or icon`} className="order-4 flex shrink-0 gap-0.5 rounded-full bg-subtle p-0.5 max-sm:ml-[30px] sm:order-3">
                          {([["card", "Card"], ["icon", "Icon"]] as const).map(([k, l]) => (
                            <button key={k} type="button" aria-pressed={it.as === k} onClick={() => setItem(it.id, { as: k })}
                              className={cx("min-h-9 rounded-full px-3 text-xs font-semibold", it.as === k ? "bg-ink text-white" : "text-muted hover:text-ink")}>{l}</button>
                          ))}
                        </div>
                        <button type="button" aria-label={`Remove ${p.label}`} onClick={() => setItems((l) => l.filter((x) => x.id !== it.id))} className="order-3 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink sm:order-4"><X size={16} /></button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {step === 2 && (
            <section className="space-y-6">
              <Heading title="Pick a look" sub="You can change everything later. Tap one to try it on." />
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                {FIRST_LOOKS.map((v) => {
                  const on = vibe === v.key;
                  const dark = v.theme.text === "#FFFFFF";
                  return (
                    <button key={v.key} type="button" onClick={() => setVibe(v.key)} aria-pressed={on} className="flex flex-col items-center gap-2 text-left">
                      <span className={cx("flex aspect-[172/220] w-full flex-col items-center gap-2 rounded-[18px] p-3.5", on ? "border-[3px] border-ink" : "border border-line hover:border-ink/30")} style={{ background: v.theme.bg }}>
                        <span className="grid h-8 w-8 place-items-center rounded-full font-display text-[13px] font-bold text-white" style={{ background: v.theme.accent }}>{(name || "A").slice(0, 1).toUpperCase()}</span>
                        {[0, 1, 2].map((k) => (
                          <span key={k} className="flex h-[30px] w-full items-center rounded-[10px] px-2" style={{ background: v.theme.button }}>
                            <i className={cx("block h-1.5 w-[60px] rounded-[3px]", dark ? "bg-white/35" : "bg-ink/35")} />
                          </span>
                        ))}
                      </span>
                      <span className={cx("flex items-center gap-1.5 text-sm", on ? "font-semibold" : "font-medium")}>
                        {on && <span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-ok text-white"><Check size={11} strokeWidth={3} /></span>}{v.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {error && <p role="alert" className="mt-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

          {/* on a phone the buttons sit in a bar pinned to the bottom, always in reach: a quiet one on the left, the orange one on the right */}
          <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2.5 border-t border-line bg-surface px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3 sm:static sm:mt-8 sm:gap-3 sm:border-0 sm:bg-transparent sm:p-0">
            {step === 0 && (
              <button type="button" onClick={() => setPeek(true)} className={cx(GHOST_BTN, "lg:hidden")}><Eye size={16} /> See my page</button>
            )}
            {step === 1 && <button type="button" onClick={() => setStep(2)} className={GHOST_BTN}>Skip for now</button>}
            <button type="button" onClick={next} disabled={pending} className={cx(MAIN_BTN, "flex-1 sm:flex-none")}>
              {last ? (pending ? <><Loader2 size={16} className="animate-spin" /> Publishing…</> : <><Sparkles size={16} /> Finish and go live</>) : <>Continue <ArrowRight size={16} /></>}
            </button>
          </div>
        </div>
      </div>

      {peek && (
        <div ref={peekBox} tabIndex={-1} className="fixed inset-0 z-50 outline-none lg:hidden" role="dialog" aria-modal="true" aria-label="Your page so far">
          <button aria-label="Close" className="absolute inset-0 bg-ink/45" onClick={() => setPeek(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-[26px] bg-surface pb-[max(env(safe-area-inset-bottom),16px)]">
            <div className="sticky top-0 z-10 flex items-center bg-surface px-5 pb-2 pt-3">
              <p className="flex-1 font-display text-lg font-bold">Your page so far</p>
              <button type="button" onClick={() => setPeek(false)} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full text-muted"><span className="grid h-9 w-9 place-items-center rounded-full bg-subtle"><X size={18} /></span></button>
            </div>
            <div className="mx-4 overflow-hidden rounded-[22px] border border-line">
              <PublicPage page={previewPage} blocks={previewBlocks} preview />
            </div>
          </div>
        </div>
      )}

      <aside className="hidden items-center justify-center bg-[#F2F4F7] lg:flex">
        <div>
          <p className="mx-auto mb-3 w-fit rounded-full bg-surface px-3 py-1 text-xs font-semibold"><span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-ok align-middle" />Live preview</p>
          {/* a 390-wide page in a 320 phone, as in Figma E1 */}
          <div className="w-[320px] overflow-hidden rounded-[40px] border-8 border-ink bg-ink">
            <div className="h-[800px] w-[390px] overflow-y-auto rounded-[41px] [zoom:0.7795]">
              <PublicPage page={previewPage} blocks={previewBlocks} preview />
            </div>
          </div>
        </div>
      </aside>
    </main>
    </>
  );
}

function Heading({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h1 tabIndex={-1} className="font-display text-[30px] font-bold leading-tight outline-none sm:text-4xl md:text-[40px]">{title}</h1>
      <p className="mt-3 text-[15px] text-muted md:text-base">{sub}</p>
    </div>
  );
}
