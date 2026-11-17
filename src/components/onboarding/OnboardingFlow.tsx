"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, Plus, X } from "lucide-react";
import { checkUsername, completeOnboarding } from "@/app/onboarding/actions";
import { Logo } from "@/components/Logo";
import { PublicPage } from "@/components/public/PublicPage";
import { Button, Field, TextArea } from "@/components/ui";
import { PAGE_COLOURS, USE_CASES, VIBES, vibeTheme } from "@/lib/presets";
import type { BlockRow, BlockSize, Layout, PageRow, Theme } from "@/lib/types";
import { cx, readableOn } from "@/lib/utils";

const STEPS = ["Profile", "Use case", "Vibe", "Layout", "Links"] as const;

function keepTheme(bg: string): Theme {
  const dark = readableOn(bg) === "#FFFFFF";
  return {
    bg, text: dark ? "#FFFFFF" : "#14130F", accent: "#FF5A36",
    button: dark ? "#2A2924" : "#FFFFFF", buttonText: dark ? "#FFFFFF" : "#14130F",
    radius: 18, font: "space-grotesk",
  };
}

type Avail = { state: "idle" | "checking" | "ok" | "bad"; reason?: string };
interface DraftLink { title: string; url: string }

const SIZES: BlockSize[] = ["w", "s", "s", "w", "t", "s", "s", "w"];

function MiniLayout({ kind }: { kind: Layout }) {
  const bar = (c = "#E2E0D8") => <i className="block h-5 rounded-md" style={{ background: c }} />;
  return (
    <div className="flex h-[150px] flex-col gap-1.5 rounded-2xl bg-app p-3">
      <div className="flex items-center gap-1.5"><i className="h-5 w-5 rounded-full bg-accent" /><i className="h-2 w-12 rounded bg-ink/70" /></div>
      {kind === "list" && <>{bar("#14130F")}{bar()}{bar()}{bar()}</>}
      {kind === "bento" && (
        <div className="grid flex-1 grid-cols-2 gap-1.5">
          <i className="col-span-2 rounded-lg bg-gradient-to-br from-accent to-[#7C2D12]" />
          <i className="rounded-lg bg-white" /><i className="rounded-lg bg-[#1ED760]" />
        </div>
      )}
      {kind === "featured" && (
        <>
          <i className="block h-[70px] rounded-xl bg-gradient-to-br from-accent to-[#7C2D12]" />
          {bar("#14130F")}{bar()}
        </>
      )}
    </div>
  );
}

export function OnboardingFlow({ defaultName }: { defaultName: string }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(defaultName);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [bg, setBg] = useState(PAGE_COLOURS[1]);
  const [useCase, setUseCase] = useState("musician");
  const [vibe, setVibe] = useState("keep");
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

  const theme = useMemo(() => (vibe === "keep" ? keepTheme(bg) : vibeTheme(vibe)), [vibe, bg]);

  const previewPage = useMemo<PageRow>(() => ({
    id: "draft", owner: "draft", username: username || "yourname", display_name: name, bio, avatar_url: null,
    layout, use_case: useCase, theme, published: true, created_at: "",
  }), [username, name, bio, layout, useCase, theme]);

  const previewBlocks = useMemo<BlockRow[]>(() => {
    const filled = links.filter((l) => l.title || l.url);
    const src = filled.length ? filled : [{ title: "Your first link", url: "" }, { title: "Your second link", url: "" }, { title: "Your third link", url: "" }];
    return src.map((l, i) => ({
      id: `d${i}`, page_id: "draft", kind: "link" as const, size: layout === "bento" ? SIZES[i % SIZES.length] : "w",
      position: i, data: { title: l.title || l.url }, link_id: null, visible: true, starts_at: null, ends_at: null, link: null,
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

  const addLink = (title = "") => setLinks((l) => (l.length >= 8 ? l : [...l, { title, url: "" }]));
  const setLink = (i: number, patch: Partial<DraftLink>) => setLinks((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));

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
                  <span className="text-muted">loop.link/</span>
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
              <div>
                <p className="mb-2 text-[13px] font-semibold">Page colour</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {PAGE_COLOURS.map((c) => (
                    <button key={c} type="button" aria-label={`Colour ${c}`} onClick={() => { setBg(c); setVibe("keep"); }}
                      className={cx("grid h-10 w-10 place-items-center rounded-full border border-line", bg === c && vibe === "keep" && "ring-2 ring-ink ring-offset-2")}
                      style={{ background: c }}>
                      {bg === c && vibe === "keep" && <Check size={16} color={readableOn(c)} />}
                    </button>
                  ))}
                  <label className="grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-[conic-gradient(#FF5A36,#FFE066,#1F9D6B,#3B6EF5,#7C4DFF,#FF5A36)]" title="Custom colour">
                    <Plus size={16} color="#fff" />
                    <input type="color" className="sr-only" value={bg} onChange={(e) => { setBg(e.target.value); setVibe("keep"); }} />
                  </label>
                </div>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="space-y-5">
              <Heading title="What will you use it for?" sub="We'll start you with the right layout. You can change anything later." />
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
            <section className="space-y-5">
              <Heading title="What's your vibe?" sub="Pick the closest one. We'll style your whole page. You can change anything later." />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <VibeCard selected={vibe === "keep"} onClick={() => setVibe("keep")} name="Keep my colours" desc="Use the colour you picked" bg={bg} fg={readableOn(bg) === "#FFFFFF" ? "#2A2924" : "#FFFFFF"} ac="#FF5A36" />
                {VIBES.map((v) => (
                  <VibeCard key={v.key} selected={vibe === v.key} onClick={() => setVibe(v.key)} name={v.name} desc={v.desc} bg={v.theme.bg} fg={v.theme.button} ac={v.theme.accent} />
                ))}
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="space-y-5">
              <Heading title="How should your page look?" sub="Pick a layout. Your links stay the same, so you can switch any time." />
              <div className="grid gap-3 sm:grid-cols-3">
                {([["list", "List", "Clean stack of buttons. Quick to set up."], ["bento", "Bento", "Tiles in any size. Photos, music, notes, WhatsApp."], ["featured", "Featured", "One big highlight on top, buttons below."]] as const).map(([k, n, d]) => (
                  <button key={k} type="button" onClick={() => setLayout(k)}
                    className={cx("rounded-[22px] border bg-surface p-3 text-left transition", layout === k ? "border-accent ring-2 ring-accent" : "border-line hover:border-ink/30")}>
                    <MiniLayout kind={k} />
                    <div className="px-1.5 pb-2 pt-3">
                      <p className="flex items-center font-display text-lg font-bold">{n}{k === "bento" && <span className="ml-auto rounded-full bg-accent px-2 py-0.5 font-sans text-[10px] font-semibold text-white">Most personal</span>}</p>
                      <p className="mt-1 text-xs text-muted">{d}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 4 && (
            <section className="space-y-5">
              <Heading title="Add your first links" sub="Paste a link. Each one gets its own short link so you can see who clicks." />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-medium text-muted">Quick add</span>
                {uc.ideas.map((i) => (
                  <button key={i} type="button" onClick={() => addLink(i)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium hover:bg-subtle">+ {i}</button>
                ))}
              </div>
              <div className="space-y-2.5">
                {links.map((l, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-2.5">
                    <input value={l.title} onChange={(e) => setLink(i, { title: e.target.value })} placeholder="Title" className="w-[38%] rounded-lg bg-app px-3 py-2.5 text-sm" />
                    <input value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} placeholder="instagram.com/you" className="min-w-0 flex-1 rounded-lg bg-app px-3 py-2.5 text-sm" />
                    <button type="button" aria-label="Remove link" onClick={() => setLinks(links.filter((_, j) => j !== i))} className="p-2 text-muted hover:text-ink"><X size={16} /></button>
                  </div>
                ))}
                {links.length < 8 && (
                  <button type="button" onClick={() => addLink()} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3.5 text-sm font-medium text-muted hover:bg-subtle">
                    <Plus size={16} /> Add a link
                  </button>
                )}
              </div>
              <p className="rounded-xl bg-accent-soft px-4 py-3 text-[13px]">Short links count every click, with country, device and time. Find them in Analytics.</p>
            </section>
          )}

          {error && <p role="alert" className="mt-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

          <div className="mt-8 flex items-center gap-3">
            {step > 0 && <Button kind="ghost" type="button" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</Button>}
            <span className="flex-1" />
            {step === STEPS.length - 1 && <button type="button" onClick={next} className="text-sm font-medium text-muted hover:text-ink">Skip for now</button>}
            <Button type="button" onClick={next} disabled={pending}>
              {step === STEPS.length - 1 ? (pending ? "Publishing…" : "Publish my page") : "Continue"} <ArrowRight size={16} />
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

function VibeCard({ selected, onClick, name, desc, bg, fg, ac }: { selected: boolean; onClick: () => void; name: string; desc: string; bg: string; fg: string; ac: string }) {
  return (
    <button type="button" onClick={onClick}
      className={cx("rounded-[20px] border bg-surface p-3 text-left transition", selected ? "border-accent ring-2 ring-accent" : "border-line hover:border-ink/30")}>
      <div className="flex h-24 flex-col items-center gap-1.5 rounded-xl p-3" style={{ background: bg }}>
        <i className="h-5 w-5 rounded-full" style={{ background: ac }} />
        {[0, 1, 2].map((k) => <i key={k} className="block h-3 w-full rounded-md" style={{ background: fg }} />)}
      </div>
      <p className="mt-2.5 px-1 text-sm font-semibold">{name}</p>
      <p className="px-1 text-xs text-muted">{desc}</p>
    </button>
  );
}
