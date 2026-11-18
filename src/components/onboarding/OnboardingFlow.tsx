"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, Loader2, Plus, Sparkles, X } from "lucide-react";
import { checkUsername, completeOnboarding } from "@/app/onboarding/actions";
import { BrandTile } from "@/components/BrandIcon";
import { AddPicker } from "@/components/editor/AddPicker";
import { HandleInput } from "@/components/HandleInput";
import { Logo } from "@/components/Logo";
import { CLAIM_KEY } from "@/components/landing/ClaimForm";
import { PublicPage } from "@/components/public/PublicPage";
import { BRAND } from "@/lib/brand";
import { FONTS } from "@/lib/font-stacks";
import { buildUrl, platformByKey, titleFor } from "@/lib/platforms";
import { VIBES, vibeTheme } from "@/lib/presets";
import type { BlockRow, Layout, PageRow, Social } from "@/lib/types";
import { cx, hostOf } from "@/lib/utils";

const STEPS = ["Your link", "Your profiles", "Your look"] as const;
const PROFILES = ["instagram", "tiktok", "youtube", "whatsapp", "x", "spotify", "facebook", "snapchat"];

type Avail = { state: "idle" | "checking" | "ok" | "bad"; reason?: string };
interface DraftLink { title: string; url: string }

/** A few free alternatives when the name someone wants is taken. */
function suggestions(name: string, wanted: string) {
  const base = (name || wanted).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 20);
  if (base.length < 3) return [];
  return [...new Set([base, `${base}hq`, `its${base}`, `${base}.official`, `the${base}`])].filter((x) => x !== wanted).slice(0, 4);
}

export function OnboardingFlow({ defaultName, defaultClaim = "" }: { defaultName: string; defaultClaim?: string }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(defaultName);
  const [username, setUsername] = useState(defaultClaim);
  const [peek, setPeek] = useState(false);
  const [bio, setBio] = useState("");
  const [vibe, setVibe] = useState("soft");
  const [layout, setLayout] = useState<Layout>("list");
  const [picked, setPicked] = useState<string[]>(["instagram"]);
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [asIcons, setAsIcons] = useState(false);
  const [extra, setExtra] = useState<DraftLink[]>([]);
  const [avail, setAvail] = useState<Avail>({ state: "idle" });
  const [free, setFree] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [picking, setPicking] = useState(false);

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
      if (r.ok) { setFree([]); return; }
      const ideas = suggestions(name, v);
      const ok: string[] = [];
      for (const s of ideas) { if ((await checkUsername(s)).ok) ok.push(s); if (ok.length === 3) break; }
      setFree(ok);
    }, 350);
    return () => clearTimeout(t);
  }, [username, name]);

  const theme = useMemo(() => vibeTheme(vibe), [vibe]);
  const filled = picked.filter((k) => (handles[k] ?? "").trim());
  const profileLinks = filled.map((k) => ({ title: titleFor(platformByKey(k), handles[k]), url: buildUrl(platformByKey(k), handles[k]), key: k }));

  const previewPage = useMemo<PageRow>(() => ({
    id: "draft", owner: "draft", username: username || "yourname", display_name: name || "Your name", bio, avatar_url: null,
    layout, use_case: null, theme, published: true, created_at: "",
    socials: asIcons ? profileLinks.map((p) => ({ platform: p.key, url: p.url })) : [],
  }), [username, name, bio, layout, theme, asIcons, profileLinks]); // eslint-disable-line react-hooks/exhaustive-deps

  const previewBlocks = useMemo<BlockRow[]>(() => {
    const cards = [...(asIcons ? [] : profileLinks), ...extra];
    const src = cards.length ? cards : [{ title: "Your first link", url: "" }, { title: "Your second link", url: "" }, { title: "Your third link", url: "" }];
    return src.map((c, i) => ({
      id: `d${i}`, page_id: "draft", kind: "link" as const, size: layout === "bento" ? (i % 3 === 0 ? "w" : "s") : "w",
      position: i, data: { title: c.title }, link_id: null, visible: true, starts_at: null, ends_at: null,
      link: c.url ? { slug: "", destination: c.url, title: c.title } : null,
    }));
  }, [asIcons, profileLinks, extra, layout]); // eslint-disable-line react-hooks/exhaustive-deps

  function next() {
    setError("");
    if (step === 0) {
      if (avail.state !== "ok") return setError(avail.reason ?? "Pick a link name that's available.");
      if (!name.trim()) return setError("Add your name or brand.");
    }
    if (step < STEPS.length - 1) return setStep(step + 1);
    start(async () => {
      const socials: Social[] = asIcons ? profileLinks.map((p) => ({ platform: p.key, url: p.url })) : [];
      const links = [...(asIcons ? [] : profileLinks.map(({ title, url }) => ({ title, url }))), ...extra];
      const r = await completeOnboarding({ username, display_name: name, bio, use_case: "other", layout, theme, links, socials });
      if (r?.error) setError(r.error);
    });
  }

  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const last = step === STEPS.length - 1;

  return (
    <main className="grid min-h-dvh grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_520px]">
      <AddPicker open={picking} onClose={() => setPicking(false)} linksOnly
        api={{ addLink: async (url, title) => { setExtra((l) => (l.length >= 6 ? l : [...l, { title, url }])); return null; }, addBlock: async () => "You can add that once your page is live." }} />
      <div className="flex min-w-0 flex-col px-5 pb-44 pt-5 sm:px-12 sm:py-7 lg:px-16">
        <div className="flex items-center gap-4">
          <Logo />
          <div className="ml-auto flex items-center gap-1.5">
            {STEPS.map((s, i) => <i key={s} className={cx("h-1.5 rounded-full transition-all", i === step ? "w-9 bg-accent" : i < step ? "w-5 bg-accent" : "w-5 bg-subtle")} />)}
          </div>
          <span className="whitespace-nowrap text-[13px] font-medium text-muted">Step {step + 1} of {STEPS.length}</span>
        </div>

        <div className="my-auto w-full max-w-[560px] py-10">
          {step > 0 && <button type="button" onClick={() => { setError(""); setStep(step - 1); }} className="mb-5 inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-ink"><ArrowLeft size={15} /> Back</button>}

          {step === 0 && (
            <section className="space-y-5">
              <Heading title="Claim your link" sub="This is the one link you will share everywhere." />
              <div>
                <div className={cx("flex items-center rounded-2xl border-2 bg-surface px-4 py-3.5 text-[17px]",
                  avail.state === "ok" ? "border-ok" : avail.state === "bad" ? "border-danger" : "border-ink")}>
                  <span className="text-muted">{BRAND.host}/</span>
                  <input autoFocus value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ""))} aria-label="Your link"
                    placeholder="yourname" className="min-w-0 flex-1 bg-transparent font-semibold outline-none" maxLength={30} />
                  {avail.state === "checking" && <Loader2 size={16} className="animate-spin text-muted" />}
                  {avail.state === "ok" && <Check size={18} className="text-ok" />}
                </div>
                {avail.state === "ok" && <p className="mt-2 text-[13px] font-medium text-ok">{BRAND.host}/{username} is yours</p>}
                {avail.state === "bad" && <p className="mt-2 text-[13px] font-medium text-danger">{avail.reason}</p>}
                {free.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted">Free:</span>
                    {free.map((s) => <button key={s} type="button" onClick={() => setUsername(s)} className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold hover:border-ink">{s}</button>)}
                  </div>
                )}
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-semibold">Your name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name or brand" className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] focus:border-ink" />
              </label>
              <label className="block">
                <span className="mb-1.5 flex text-[13px] font-semibold">One line about you <span className="ml-auto font-normal text-muted">optional · {bio.length}/160</span></span>
                <input value={bio} onChange={(e) => setBio(e.target.value.slice(0, 160))} placeholder="Afrosoul singer in Lagos" className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] focus:border-ink" />
              </label>
            </section>
          )}

          {step === 1 && (
            <section className="space-y-5">
              <Heading title="Where can people find you?" sub="Tap the ones you use and type your username. We make the link." />
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {PROFILES.map((k) => {
                  const on = picked.includes(k);
                  return (
                    <button key={k} type="button" onClick={() => toggle(k)} aria-pressed={on} aria-label={platformByKey(k).label}
                      className={cx("relative grid place-items-center rounded-2xl border bg-surface py-3", on ? "border-2 border-ink" : "border-line hover:border-ink/30")}>
                      <BrandTile k={k} size={34} />
                      {on && <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ok text-white"><Check size={11} strokeWidth={3} /></span>}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2.5">
                {picked.map((k) => (
                  <div key={k} className="flex items-center gap-2">
                    <HandleInput className="flex-1" platform={platformByKey(k)} value={handles[k] ?? ""} left={<BrandTile k={k} size={24} />}
                      onValue={(v) => setHandles((h) => ({ ...h, [k]: v }))} />
                    <button type="button" aria-label={`Remove ${platformByKey(k).label}`} onClick={() => toggle(k)} className="rounded-lg p-2 text-muted hover:bg-subtle hover:text-ink"><X size={16} /></button>
                  </div>
                ))}
                {extra.map((l, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`https://www.google.com/s2/favicons?domain=${hostOf(l.url)}&sz=64`} alt="" width={24} height={24} className="h-6 w-6 rounded" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{l.title}</span>
                    <button type="button" aria-label="Remove link" onClick={() => setExtra(extra.filter((_, j) => j !== i))} className="p-1 text-muted hover:text-ink"><X size={16} /></button>
                  </div>
                ))}
                <button type="button" onClick={() => setPicking(true)} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent"><Plus size={15} /> Add any other link</button>
              </div>
              {filled.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent-soft p-3">
                  <span className="text-[13px] font-semibold">Show your profiles as</span>
                  {([[false, "Cards"], [true, "Icons under my name"]] as const).map(([v, l]) => (
                    <button key={l} type="button" onClick={() => setAsIcons(v)} className={cx("rounded-full px-3 py-1.5 text-xs font-semibold", asIcons === v ? "bg-ink text-white" : "bg-surface")}>{l}</button>
                  ))}
                </div>
              )}
            </section>
          )}

          {step === 2 && (
            <section className="space-y-6">
              <Heading title="Pick a look" sub="Tap one to try it on. You can change everything later." />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {VIBES.map((v) => (
                  <button key={v.key} type="button" onClick={() => setVibe(v.key)}
                    className={cx("rounded-2xl border bg-surface p-2.5 text-left", vibe === v.key ? "border-2 border-ink" : "border-line hover:border-ink/30")}>
                    <span className="flex h-[110px] flex-col items-center gap-2 rounded-xl p-3" style={{ background: v.theme.bg }}>
                      <i className="block h-5 w-5 rounded-full" style={{ background: v.theme.accent }} />
                      {[0, 1, 2].map((k) => <i key={k} className="block h-3.5 w-full" style={{ background: v.theme.button, borderRadius: Math.min(v.theme.radius, 8) }} />)}
                    </span>
                    <span className="mt-2 flex items-center gap-1.5 px-0.5 text-sm font-semibold" style={{ fontFamily: FONTS[v.theme.font]?.stack }}>
                      {vibe === v.key && <span className="grid h-4 w-4 place-items-center rounded-full bg-ok text-white"><Check size={10} strokeWidth={3} /></span>}{v.name}
                    </span>
                  </button>
                ))}
              </div>
              <div>
                <p className="mb-2 text-[13px] font-semibold">Layout</p>
                <div className="inline-flex flex-wrap rounded-xl bg-subtle p-1">
                  <button type="button" onClick={() => setLayout("list")} className={cx("rounded-[9px] px-3.5 py-2 text-[13px]", layout === "list" ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>List</button>
                  {["Bento", "Featured"].map((n) => (
                    <span key={n} className="rounded-[9px] px-3.5 py-2 text-[13px] font-medium text-muted/60">{n} · soon</span>
                  ))}
                </div>
              </div>
            </section>
          )}

          {error && <p role="alert" className="mt-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

          {/* on a phone the main button sits in a bar pinned to the bottom, always in reach */}
          <div className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-surface px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3 sm:static sm:mt-8 sm:border-0 sm:bg-transparent sm:p-0">
            <button type="button" onClick={next} disabled={pending}
              className={cx("inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-semibold text-white disabled:opacity-60 sm:flex-none sm:py-3", last ? "bg-accent" : "bg-ink")}>
              {last ? (pending ? <><Loader2 size={16} className="animate-spin" /> Publishing…</> : <><Sparkles size={16} /> Finish and go live</>) : <>Continue <ArrowRight size={16} /></>}
            </button>
            {step === 1 && <button type="button" onClick={() => setStep(2)} className="text-sm font-medium text-muted hover:text-ink">Skip for now</button>}
            <button type="button" onClick={() => setPeek(true)} className="inline-flex w-full items-center justify-center gap-1.5 text-[13px] font-semibold text-muted lg:hidden sm:w-auto">
              <Eye size={15} /> See my page so far
            </button>
          </div>
        </div>
      </div>

      {peek && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Your page so far">
          <button aria-label="Close" className="absolute inset-0 bg-ink/45" onClick={() => setPeek(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-[26px] bg-surface pb-[max(env(safe-area-inset-bottom),16px)]">
            <div className="sticky top-0 z-10 flex items-center bg-surface px-5 pb-2 pt-3">
              <p className="flex-1 font-display text-lg font-bold">Your page so far</p>
              <button onClick={() => setPeek(false)} aria-label="Close" className="rounded-full bg-subtle p-1.5"><X size={18} /></button>
            </div>
            <div className="mx-4 overflow-hidden rounded-[22px] border border-line">
              <PublicPage page={previewPage} blocks={previewBlocks} preview />
            </div>
          </div>
        </div>
      )}

      <aside className="hidden items-start justify-center bg-subtle pt-9 lg:flex">
        <div>
          <p className="mx-auto mb-3 w-fit rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-ok" />Live preview</p>
          <div className="w-[360px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink">
            <div className="h-[740px] overflow-y-auto rounded-[36px]">
              <PublicPage page={previewPage} blocks={previewBlocks} preview />
            </div>
          </div>
        </div>
      </aside>
    </main>
  );
}

function Heading({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h1 className="font-display text-[30px] font-bold leading-tight sm:text-4xl md:text-5xl">{title}</h1>
      <p className="mt-2 text-[15px] text-muted">{sub}</p>
    </div>
  );
}
