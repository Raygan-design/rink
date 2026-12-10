"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, Upload } from "lucide-react";
import { Cover, FormFill, resolveLook, type FillOwner } from "@/components/forms/FormFill";
import { useFormDraft } from "@/components/forms/FormDraft";
import { Switch } from "@/components/forms/ui";
import { useCrop } from "@/components/PhotoCrop";
import { FONTS } from "@/lib/font-stacks";
import type { FormLook } from "@/lib/forms";
import type { FontKey, Theme } from "@/lib/types";
import { cx } from "@/lib/utils";

const ACCENTS = ["#FF5A36", "#181D27", "#1F9D6B", "#2E90FA", "#7A5AF8", "#EE46BC", "#D97F14", "#C9261A", "#0E9384", "#175CD3", "#C11574", "#667085"];
const BACKGROUNDS = ["#FBF4EC", "#FFFFFF", "#F2F4F7", "#181D27", "#FFF1EC", "#ECFDF3", "#EFF8FF", "#F4F3FF", "#FDF2FA", "#FFFAEB", "#101828", "#000000"];
const TEXTS = ["#181D27", "#FFFFFF", "#535862", "#101828"];
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const HEX6 = /^#[0-9a-fA-F]{6}$/;
/** "#abc", "abc" and "AABBCC" all become "#AABBCC"; anything else is not a colour (null). */
function toHex(raw: string): string | null {
  let v = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(v)) v = v.split("").map((c) => c + c).join("");
  return /^[0-9a-fA-F]{6}$/.test(v) ? `#${v.toUpperCase()}` : null;
}

/**
 * Pick any colour: ready-made ones, a colour wheel ("Custom"), or type a code like #6C4AB6.
 * `round` draws the choices as circles (accent), otherwise as rounded squares (backgrounds, text).
 */
function ColourPicker({ colours, value, onPick, round, label, auto }: {
  colours: string[]; value: string; onPick: (c: string) => void; round?: boolean; label: string;
  /** an extra first choice, e.g. "Auto" for the text colour */
  auto?: { on: boolean; onPick: () => void };
}) {
  const [text, setText] = useState(value.toUpperCase());
  useEffect(() => setText(value.toUpperCase()), [value]);
  const custom = !auto?.on && !colours.some((c) => same(c, value));
  const box = round ? "h-8 w-8 rounded-full pointer-coarse:h-11 pointer-coarse:w-11" : "h-9 w-9 rounded-[10px] pointer-coarse:h-11 pointer-coarse:w-11";
  const inner = round ? "h-6 w-6 rounded-full" : "h-7 w-7 rounded-lg";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2.5">
        {auto && (
          <button type="button" aria-label={`${label}: automatic`} aria-pressed={auto.on} onClick={auto.onPick}
            className={cx("hit inline-flex h-9 items-center rounded-[10px] border-2 px-3 text-[13px] font-semibold", auto.on ? "border-ink" : "border-line text-muted hover:text-ink")}>Auto</button>
        )}
        {colours.map((c) => {
          const on = !auto?.on && same(c, value);
          return (
            <button key={c} type="button" aria-label={`${label} ${c}`} aria-pressed={on} onClick={() => onPick(c)}
              className={cx("grid place-items-center border-2", box, on ? "border-ink" : "border-transparent")}><i className={cx("block border border-line", inner)} style={{ background: c }} /></button>
          );
        })}
        {/* the colour wheel: opens the browser's own colour chooser */}
        <label title="Pick any colour" className={cx("relative grid cursor-pointer place-items-center border-2 focus-within:border-ink", box, custom ? "border-ink" : "border-transparent")}>
          <i className={cx("block border border-line", inner)} style={{ background: custom ? value : "conic-gradient(from 0deg, #FF5A36, #F79009, #FDE047, #17B26A, #2E90FA, #7A5AF8, #EE46BC, #FF5A36)" }} />
          <input type="color" aria-label={`${label}: custom colour`} value={HEX6.test(value) ? value : "#000000"} onChange={(e) => onPick(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
      </div>
      <label className="flex items-center gap-2.5">
        <i className="block h-9 w-9 shrink-0 rounded-[10px] border border-line" style={{ background: HEX6.test(value) ? value : "transparent" }} aria-hidden />
        <input value={text} maxLength={7} spellCheck={false} autoComplete="off" aria-label={`${label} code`} placeholder="#6C4AB6"
          onChange={(e) => { setText(e.target.value); const h = toHex(e.target.value); if (h) onPick(h); }}
          onBlur={() => setText(value.toUpperCase())}
          className="h-9 w-[120px] rounded-[10px] border border-[#D5D7DA] bg-surface px-3 font-mono text-[13px] uppercase focus:border-ink" />
        <span className="text-xs text-muted">Type any colour code</span>
      </label>
    </div>
  );
}

const Section = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-3">
    <div>
      <h3 className="text-sm font-semibold leading-[17px]">{title}</h3>
      {sub && <p className="mt-0.5 text-[12.5px] leading-[15px] text-muted">{sub}</p>}
    </div>
    {children}
  </section>
);
const Rule = () => <div className="h-px bg-line" />;
const Row = ({ title, sub, on, onChange }: { title: string; sub: string; on: boolean; onChange: (v: boolean) => void }) => (
  <div className="flex items-center gap-3">
    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-[17px]">{title}</span><span className="mt-0.5 block text-[12.5px] leading-[15px] text-muted">{sub}</span></span>
    <Switch on={on} onChange={onChange} label={title} />
  </div>
);
function Segments<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex w-fit gap-0.5 rounded-xl bg-subtle p-1">
      {options.map(([k, label]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={cx("hit h-8 rounded-[9px] px-4 text-[13px]", value === k ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>{label}</button>
      ))}
    </div>
  );
}

/** Cuts a picture to 1200 wide and turns it into a small JPEG, so it can live with the form. */
async function shrink(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  const img = await new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = URL.createObjectURL(file); });
  if (!img) return null;
  const w = 1200, h = 400;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const scale = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, (w - img.width * scale) / 2, (h - img.height * scale) / 2, img.width * scale, img.height * scale);
  for (const q of [0.8, 0.65, 0.5, 0.35]) {
    const url = c.toDataURL("image/jpeg", q);
    if (url.length < 390_000) return url;
  }
  return null;
}

/** The Look tab (Figma G7): the form as people see it, with the choices beside it. */
export function FormLookTab({ theme, owner, canHideCredit = true, billing }: { theme: Theme; owner: FillOwner; canHideCredit?: boolean; billing?: string }) {
  const { form, draft, change, slug } = useFormDraft();
  const look = draft.look;
  const L = resolveLook(theme, look);
  const [device, setDevice] = useState<"phone" | "computer">("computer");
  const [thanks, setThanks] = useState(false);
  const [coverMsg, setCoverMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [cropDialog, crop] = useCrop();
  // on a phone the preview starts as a phone
  useEffect(() => { if (window.matchMedia("(max-width: 767px)").matches) setDevice("phone"); }, []);
  const set = (p: Partial<FormLook>) => change("look", { ...look, ...p });
  /** changing a colour or the font means leaving the page's look; everything else stays as it was */
  const own = (p: Partial<FormLook>) => set(look.follow ? { follow: false, bg: L.bg, accent: L.accent, font: L.font, ...p } : p);
  const fontOwn = !look.follow && !!look.font && look.font !== theme.font;
  const live = { ...draft, status: "open" as const };

  return (
    <div className="flex flex-col md:min-h-[calc(100dvh-64px)] md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-3.5 px-4 pb-4 pt-3.5 md:px-7 md:pb-7 md:pt-[22px]">
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-semibold">Preview</span>
          <span className="text-[13px] text-muted">Changes show here as you make them</span>
          <span className="flex-1" />
          {/* a phone always previews as a phone, so the switch only shows on a computer */}
          <div role="tablist" className="hidden gap-0.5 rounded-xl bg-subtle p-1 md:flex md:bg-surface">
            {(["phone", "computer"] as const).map((d) => (
              <button key={d} type="button" role="tab" aria-selected={device === d} onClick={() => setDevice(d)}
                className={cx("h-8 rounded-[9px] px-4 text-[13px] capitalize", device === d ? "bg-surface font-semibold md:bg-subtle" : "font-medium text-muted")}>{d === "phone" ? "Phone" : "Computer"}</button>
            ))}
          </div>
        </div>
        <div className="flex justify-center">
          {/* a phone: the preview keeps to part of the screen and scrolls on its own, so the settings below are close by */}
          <div ref={preview} className={cx("max-h-[min(460px,55dvh)] w-full scroll-mt-[124px] overflow-y-auto overscroll-contain rounded-2xl border border-line md:max-h-none md:overflow-hidden", device === "phone" ? "max-w-[390px]" : "max-w-[700px]")}>
            <FormFill key={thanks ? "done" : "fill"} preview slug={slug} theme={theme} owner={owner} form={live} forceState={thanks ? "done" : undefined} />
          </div>
        </div>
      </div>

      {cropDialog}
      <aside className="flex w-full shrink-0 flex-col gap-[18px] border-t border-line bg-surface px-5 pb-6 pt-5 md:w-[420px] md:border-l md:border-t-0">
        <div>
          <h2 className="font-display text-lg font-bold leading-[23px]">Look</h2>
          <p className="mt-0.5 text-[13px] leading-4 text-muted">How your form looks to people.</p>
        </div>

        <Section title="Follows your page" sub={`Colours and font come from your page theme, ${FONTS[theme.font]?.label}.`}>
          <Row title="Use my page look" sub="Turn off to set this form on its own." on={look.follow} onChange={(v) => set(v ? { follow: true } : { follow: false, bg: L.bg, accent: L.accent, font: L.font })} />
          <div className="flex items-center gap-2.5 rounded-xl bg-app px-3 py-2.5">
            {[theme.accent, theme.bg, theme.text].map((c, i) => <i key={i} className="block h-[18px] w-[18px] rounded-full border border-line" style={{ background: c }} />)}
            <span className="min-w-0 flex-1 truncate text-[13px] text-muted">Your page · {FONTS[theme.font]?.label}</span>
            <a href="/dashboard/editor?mode=design" className="hit text-[13px] font-semibold text-accent">Edit page</a>
          </div>
        </Section>
        <Rule />
        <Section title="Accent colour" sub="Buttons, ticks and stars.">
          <ColourPicker round label="Accent" colours={ACCENTS} value={L.accent} onPick={(c) => own({ accent: c, button: c })} />
        </Section>
        <Section title="Background">
          <ColourPicker label="Background" colours={BACKGROUNDS} value={L.bg} onPick={(c) => own({ bg: c, text: undefined })} />
        </Section>
        <Section title="Text colour" sub="Auto picks dark or light so it is always easy to read.">
          <ColourPicker label="Text" colours={TEXTS} value={L.text} auto={{ on: look.follow || !look.text, onPick: () => own({ text: undefined }) }} onPick={(c) => own({ text: c })} />
        </Section>
        <Rule />
        <Section title="Cover picture" sub="Wide pictures work best, about 1200 × 400.">
          <div className="flex flex-wrap items-center gap-3">
            <div className="h-[54px] w-24 shrink-0 overflow-hidden rounded-[10px] border border-line">{L.cover ? <Cover accent={L.accent} image={look.coverImage} className="h-full w-full" /> : <span className="block h-full w-full bg-subtle" />}</div>
            <button type="button" onClick={() => file.current?.click()} className="hit inline-flex h-9 items-center gap-[7px] rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app"><Upload size={16} /> Change</button>
            <button type="button" disabled={!L.cover} onClick={() => set({ cover: false, coverImage: undefined })} className="hit inline-flex h-[34px] items-center rounded-[11px] bg-subtle px-3.5 text-[13px] font-semibold hover:brightness-95 disabled:opacity-50">Remove</button>
            <input ref={file} type="file" accept="image/*" className="sr-only" onChange={async (e) => {
              const picked = e.target.files?.[0]; e.target.value = "";
              if (!picked) return;
              // choose which part of the wide picture is used (drag and zoom), as a 3 : 1 strip
              const f = await crop(picked, { shape: "banner", title: "Choose the part for the cover", max: 1200 });
              if (!f) return;
              const url = await shrink(f);
              if (url) { set({ cover: true, coverImage: url }); setCoverMsg(""); } else setCoverMsg("That picture could not be used. Try a JPG or PNG.");
            }} />
          </div>
          {coverMsg && <p role="alert" className="text-xs font-medium text-danger">{coverMsg}</p>}
        </Section>
        <Rule />
        <Section title="Buttons">
          <Segments value={look.buttonStyle ?? "filled"} onChange={(v) => set({ buttonStyle: v })} options={[["filled", "Filled"], ["outline", "Outline"], ["soft", "Soft"]]} />
          <Segments value={look.shape ?? "round"} onChange={(v) => set({ shape: v })} options={[["square", "Square"], ["round", "Round"], ["pill", "Pill"]]} />
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold leading-4">Button says</span>
            <input value={draft.button_label} maxLength={30} onChange={(e) => change("button_label", e.target.value)} className="h-[42px] w-full rounded-xl border border-[#D5D7DA] bg-surface px-3.5 text-sm focus:border-ink" />
          </label>
        </Section>
        <Section title="Font">
          <Row title="Use my page font" sub={`${FONTS[theme.font]?.label}${theme.font === "inter" ? "" : " and Inter"}.`} on={!fontOwn} onChange={(v) => (v ? set({ font: undefined }) : own({ font: theme.font === "inter" ? "space-grotesk" : "inter" }))} />
          {fontOwn && (
            <select aria-label="Font" value={look.font} onChange={(e) => set({ font: e.target.value as FontKey })} className="h-[42px] w-full rounded-xl border border-[#D5D7DA] bg-surface px-3 text-sm">
              {(Object.keys(FONTS) as FontKey[]).map((k) => <option key={k} value={k}>{FONTS[k].label}</option>)}
            </select>
          )}
        </Section>
        <Rule />
        <Section title="Thank-you message" sub="What people see after they send.">
          <textarea value={draft.thank_you} rows={3} maxLength={300} onChange={(e) => change("thank_you", e.target.value)} aria-label="Thank-you message"
            className="min-h-[84px] w-full resize-none rounded-xl border border-[#D5D7DA] bg-surface px-3.5 py-3 text-sm leading-[17px] focus:border-ink" />
          <button type="button" onClick={() => { setThanks((v) => !v); if (preview.current) preview.current.scrollTop = 0; if (window.matchMedia("(max-width: 767px)").matches) preview.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }} className="hit w-fit text-[13px] font-semibold text-accent">{thanks ? "Back to the form" : "See the thank-you screen"}</button>
        </Section>
        <Rule />
        {canHideCredit
          ? <Row title="Made with Rink" sub="Small note under your form." on={L.credit} onChange={(v) => set({ credit: v })} />
          : (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-[17px]">Made with Rink</span>
                <span className="mt-0.5 block text-[12.5px] leading-[15px] text-muted">Small note under your form. Hide it on the Starter plan and above.</span></span>
              <a href={billing ?? "#"} className="hit inline-flex h-8 items-center gap-1.5 rounded-full bg-subtle px-3 text-xs font-semibold text-muted hover:text-ink"><Lock size={12} aria-hidden /> Starter</a>
            </div>
          )}
        <span hidden>{form.id}</span>
      </aside>
    </div>
  );
}
