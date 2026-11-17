"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, Plus, X } from "lucide-react";
import { checkUsername, completeOnboarding } from "@/app/onboarding/actions";
import { Logo } from "@/components/Logo";
import { BRAND } from "@/lib/brand";
import { PublicPage } from "@/components/public/PublicPage";
import { Button, Field, TextArea } from "@/components/ui";
import { AddPicker } from "@/components/editor/AddPicker";
import { hostOf } from "@/lib/utils";
import { USE_CASES, VIBES, vibeTheme } from "@/lib/presets";
import type { BlockRow, BlockSize, Layout, PageRow } from "@/lib/types";
import { cx } from "@/lib/utils";

// Colour and theme used to be asked twice. Now there is one "Style" step.
const STEPS = ["Profile", "Use case", "Style", "Links"] as const;

type Avail = { state: "idle" | "checking" | "ok" | "bad"; reason?: string };
interface DraftLink { title: string; url: string }

const SIZES: BlockSize[] = ["w", "s", "s", "w", "t", "s", "s", "w"];

function MiniLayout({ kind }: { kind: Layout }) {
  const bar = (c = "#E2E0D8") => <i className="block h-5 rounded-md" style={{ background: c }} />;
  return (
    <div className="flex h-[132px] flex-col gap-1.5 rounded-2xl bg-app p-3">
      <div className="flex items-center gap-1.5"><i className="h-5 w-5 rounded-full bg-accent" /><i className="h-2 w-12 rounded bg-ink/70" /></div>
      {kind === "list" && <>{bar("#14130F")}{bar()}{bar()}</>}
      {kind === "bento" && (
        <div className="grid flex-1 grid-cols-2 gap-1.5">
          <i className="col-span-2 rounded-lg bg-gradient-to-br from-accent to-[#7C2D12]" />
          <i className="rounded-lg bg-white" /><i className="rounded-lg bg-[#1ED760]" />
        </div>
      )}
      {kind === "featured" && (<><i className="block h-[62px] rounded-xl bg-gradient-to-br from-accent to-[#7C2D12]" />{bar("#14130F")}{bar()}</>)}
    </div>
  );
}

export function OnboardingFlow({ defaultName }: { defaultName: string }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(defaultName);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [useCase, setUseCase] = useState("musician");
  const [vibe, setVibe] = useState("soft");
  const [layout, setLayout] = useState<Layout>("bento");
  const [links, setLinks] = useState<DraftLink[]>([]);
  const [avail, setAvail] = useState<Avail>({ state: "idle" });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  // availability check, debounced
  useEffect(() => {
    const v = username.trim().toLowerCase();
    if (!v) { setAvail({ state: "idle" }); return; }
    setAvail({ state: "checking" });
    const t = setTimeout(async () => {
      const r = await checkUsername(v);
      setAvail(r.ok ? { state: "ok" } : { state: "bad", reason: r.reason });
    }, 350);
    return () => clearTimeout(t);
  }, [username]);

  const theme = useMemo(() => vibeTheme(vibe), [vibe]);

  const previewPage = useMemo<PageRow>(() => ({
    id: "draft", owner: "draft", username: username || "yourname", display_name: name, bio, avatar_url: null,
    layout, use_case: useCase, theme, published: true, created_at: "",
  }), [username, name, bio, layout, useCase, theme]);

  const previewBlocks = useMemo<BlockRow[]>(() => {
    const filled = links.map((l) => l.title);
    const src = filled.length ? filled : ["Your first link", "Your second link", "Your third link"];
    return src.map((title, i) => ({
      id: `d${i}`, page_id: "draft", kind: "link" as const, size: layout === "bento" ? SIZES[i % SIZES.length] : "w",
      position: i, data: { title }, link_id: null, visible: true, starts_at: null, ends_at: null, link: null,
    }));
  }, [links, layout]);

  const uc = USE_CASES.find((u) => u.key === useCase) ?? USE_CASES[0];

  function pickUseCase(key: string) {
    setUseCase(key);
    const next = USE_CASES.find((u) => u.key === key);
    if (next) setLayout(next.layout);
  }

  function next() {
    setError("");
    if (step === 0) {
      if (!name.trim()) return setError("Add your name or brand.");
      if (avail.state !== "ok") return setError(avail.reason ?? "Pick a link name that's available.");
    }
    if (step < STEPS.length - 1) return setStep(step + 1);
    start(async () => {
      const r = await completeOnboarding({ username, display_name: name, bio, use_case: useCase, layout, theme, links });
      if (r?.error) setError(r.error);
    });
  }

  const [picking, setPicking] = useState(false);
  const closePicker = () => setPicking(false);
  const pickerApi = {
    addLink: async (url: string, title: string) => { setLinks((l) => (l.length >= 8 ? l : [...l, { title, url }])); return null; },
    addBlock: async () => "Add photos, notes and more once your page is live.",
  };
  const last = step === STEPS.length - 1;

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_520px]">
      <div className="flex flex-col px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center gap-4">
          <Logo />
          <div className="ml-auto flex items-center gap-1.5">
            {STEPS.map((s, i) => <i key={s} className={cx("h-1.5 w-8 rounded-full", i <= step ? "bg-ink" : "bg-subtle")} />)}
          </div>
          <span className="whitespace-nowrap text-[13px] font-medium text-muted">Step {step + 1} of {STEPS.length}</span>
        </div>

        <div className="my-auto w-full max-w-[640px] py-10">
          {step === 0 && (
            <section className="space-y-5">
              <Heading title="Tell people who you are" sub="Your name, link and bio show at the top of your page. You can change them any time." />
              <Field label="Display name" name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name or brand" autoFocus />
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold" htmlFor="handle">Your link</label>
                <div className={cx("flex items-center rounded-xl border bg-surface px-3.5 py-3 text-sm",
                  avail.state === "ok" ? "border-ok" : avail.state === "bad" ? "border-danger" : "border-line")}>
                  <span className="text-muted">{BRAND.host}/</span>
                  <input id="handle" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ""))}
                    placeholder="yourname" className="min-w-0 flex-1 bg-transparent font-medium outline-none" maxLength={30} />
                  {avail.state === "checking" && <span className="text-xs text-muted">Checking…</span>}
                  {avail.state === "ok" && <span className="rounded-full bg-ok-soft px-2 py-0.5 text-[11px] font-semibold text-ok">Available</span>}
                </div>
                {avail.state === "bad" && <p className="mt-1.5 text-xs font-medium text-danger">{avail.reason}</p>}
                {avail.state === "ok" && <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-ok"><Check size={13} /> {username} is available</p>}
              </div>
              <TextArea label="Bio" name="bio" value={bio} onChange={(e) => setBio(e.target.value.slice(0, 160))} placeholder="Say what you do in a line or two. People read this first." />
              <p className="-mt-3 text-right text-xs text-muted">{bio.length} / 160</p>
            </section>
          )}

          {step === 1 && (
            <section className="space-y-5">
              <Heading title="What will you use it for?" sub="We'll start you with a layout that suits it. You can change anything later." />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {USE_CASES.map((u) => (
                  <button key={u.key} type="button" onClick={() => pickUseCase(u.key)}
                    className={cx("rounded-2xl border bg-surface p-4 text-left transition", useCase === u.key ? "border-accent ring-2 ring-accent" : "border-line hover:border-ink/30")}>
                    <p className="text-[15px] font-semibold">{u.label}</p>
                    <p className="mt-1 text-xs text-muted">{u.desc}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-6">
              <Heading title="Pick your style" sub="Choose a look and a layout. The preview updates as you tap. You can fine-tune every colour later." />
              <div>
                <p className="mb-2.5 text-[13px] font-semibold">Look</p>
                <div className="grid grid-cols-3 gap-2.5">
                  {VIBES.map((v) => (
                    <button key={v.key} type="button" onClick={() => setVibe(v.key)}
                      className={cx("rounded-2xl border bg-surface p-2.5 text-left transition", vibe === v.key ? "border-accent ring-2 ring-accent" : "border-line hover:border-ink/30")}>
                      <span className="flex h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl p-2.5" style={{ background: v.theme.bg }}>
                        <i className="block h-3.5 w-3.5 rounded-full" style={{ background: v.theme.accent }} />
                        {[0, 1].map((k) => <i key={k} className="block h-3 w-full" style={{ background: v.theme.button, borderRadius: Math.min(v.theme.radius, 8) }} />)}
                      </span>
                      <span className="mt-2 block px-0.5 text-sm font-semibold">{v.name}</span>
                      <span className="block px-0.5 text-[11px] text-muted">{v.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2.5 text-[13px] font-semibold">Layout</p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {([["list", "List", "Clean stack of buttons"], ["bento", "Bento", "Tiles in any size"], ["featured", "Featured", "One big highlight on top"]] as const).map(([k, n, d]) => (
                    <button key={k} type="button" onClick={() => setLayout(k)}
                      className={cx("rounded-[20px] border bg-surface p-2.5 text-left transition", layout === k ? "border-accent ring-2 ring-accent" : "border-line hover:border-ink/30")}>
                      <MiniLayout kind={k} />
                      <p className="px-1.5 pt-2.5 text-sm font-semibold">{n}{k === "bento" && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-white">Most personal</span>}</p>
                      <p className="px-1.5 pb-1.5 text-xs text-muted">{d}</p>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="space-y-5">
              <Heading title="Add your first links" sub="Pick where it goes and type your handle. Each link gets its own short link, so you can see who clicks." />
              <AddPicker open={picking} onClose={closePicker} api={pickerApi} linksOnly />
              <div className="space-y-2.5">
                {links.map((l, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`https://www.google.com/s2/favicons?domain=${hostOf(l.url)}&sz=64`} alt="" width={28} height={28} className="h-7 w-7 rounded-md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{l.title}</p>
                      <p className="truncate text-xs text-muted">{l.url.replace(/^https?:\/\//, "")}</p>
                    </div>
                    <button type="button" aria-label="Remove link" onClick={() => setLinks(links.filter((_, j) => j !== i))} className="p-2 text-muted hover:text-ink"><X size={16} /></button>
                  </div>
                ))}
                <button type="button" onClick={() => setPicking(true)} disabled={links.length >= 8}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-ink py-3.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
                  <Plus size={18} /> {links.length ? "Add another" : "Add your first link"}
                </button>
              </div>
              <p className="rounded-xl bg-accent-soft px-4 py-3 text-[13px]">You can add photos, notes, WhatsApp and more once your page is live.</p>
            </section>
          )}

          {error && <p role="alert" className="mt-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

          <div className="mt-8 flex items-center gap-3">
            {step > 0 && <Button kind="ghost" type="button" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</Button>}
            <span className="flex-1" />
            {last && <button type="button" onClick={next} className="text-sm font-medium text-muted hover:text-ink">Skip for now</button>}
            <Button type="button" onClick={next} disabled={pending}>
              {last ? (pending ? "Publishing…" : "Publish my page") : "Continue"} <ArrowRight size={16} />
            </Button>
          </div>
        </div>
      </div>

      <aside className="hidden items-start justify-center bg-subtle pt-9 lg:flex">
        <div>
          <p className="mx-auto mb-3 w-fit rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-ok" />Live preview</p>
          <div className="w-[360px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink">
            <div className="h-[760px] overflow-y-auto rounded-[36px]">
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
      <h1 className="font-display text-4xl font-bold leading-tight md:text-5xl">{title}</h1>
      <p className="mt-2 text-[15px] text-muted">{sub}</p>
    </div>
  );
}
