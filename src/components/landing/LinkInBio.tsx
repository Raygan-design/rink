"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock, Globe, Image as ImageIcon, Plus } from "lucide-react";
import QRCode from "qrcode";
import { BrandTile } from "@/components/BrandIcon";
import { PublicPage } from "@/components/public/PublicPage";
import { CountUp, Reveal, reducedMotion, spring } from "@/components/landing/motion";
import { Eyebrow } from "@/components/landing/parts";
import { FIRST_LOOKS } from "@/lib/presets";
import type { BlockRow, PageRow } from "@/lib/types";
import { cx } from "@/lib/utils";

/**
 * Link in bio (Figma L1 "Link in bio", L2 "Link in bio"). The four features are
 * tabs that drive the mini editor: add cards, pick a look, greet each visitor,
 * share the link. Tapped cards spring; the one just added is outlined in orange.
 */

type Chip = { key: string; label: string; icon: React.ReactNode; make: () => BlockRow };
let n = 100;
const block = (kind: BlockRow["kind"], size: BlockRow["size"], data: Record<string, string>): BlockRow => ({
  id: `try-${++n}`, page_id: "try", kind, size, position: n, data, link_id: null, visible: true, starts_at: null, ends_at: null, link: null,
});
const tile = (bg: string, icon: React.ReactNode) => <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md text-white" style={{ background: bg }}>{icon}</span>;
const CHIPS: Chip[] = [
  { key: "youtube", label: "YouTube video", icon: <BrandTile k="youtube" size={22} radius={6} />, make: () => block("video", "s", { title: "Watch the video", url: "https://youtube.com" }) },
  { key: "spotify", label: "Spotify", icon: <BrandTile k="spotify" size={22} radius={6} />, make: () => block("music", "s", { title: "Listen on Spotify", url: "https://open.spotify.com" }) },
  { key: "whatsapp", label: "WhatsApp", icon: <BrandTile k="whatsapp" size={22} radius={6} />, make: () => block("whatsapp", "w", { title: "Book me for shows", phone: "2348000000000" }) },
  { key: "countdown", label: "Countdown", icon: tile("#181D27", <Clock size={12} />), make: () => block("countdown", "w", { title: "Album launch", label: "Coming soon", at: new Date(Date.now() + 9 * 86_400_000).toISOString() }) },
  { key: "photo", label: "Photo", icon: tile("#8B5CF6", <ImageIcon size={12} />), make: () => block("photo", "s", { title: "Studio, Surulere" }) },
  { key: "tip", label: "Tip jar", icon: tile("#FF5A36", <span className="text-[11px] font-bold">₵</span>), make: () => block("tip", "s", { title: "Send a tip", url: "https://example.com" }) },
  { key: "instagram", label: "Instagram", icon: <BrandTile k="instagram" size={22} radius={6} />, make: () => block("link", "w", { title: "Follow me on Instagram", url: "https://instagram.com/zuribloom" }) },
  { key: "website", label: "Website", icon: tile("#2563EB", <Globe size={12} />), make: () => block("link", "w", { title: "My website", url: "https://zuribloom.com" }) },
];
const GREET: Record<string, string> = { TikTok: "Hey TikTok fam, the new single is out", Instagram: "Hi Instagram! Your link to the new single is right here", WhatsApp: "Thanks for coming over from WhatsApp. Book a show below" };
const FEATURES: [string, string][] = [
  ["Put your best work first", "Links, video and music in one place. Drag to reorder."],
  ["Make it feel like you", "Pick a look, then change colours, fonts and buttons."],
  ["Greet each visitor", "Smart links say hello to people from TikTok, Instagram or WhatsApp."],
  ["Share it everywhere", "One link for every bio and message. Print the QR on flyers."],
];

export function LinkInBio({ sample }: { sample: { page: PageRow; blocks: BlockRow[] } }) {
  const [tab, setTab] = useState(0);
  const [blocks, setBlocks] = useState<BlockRow[]>(sample.blocks);
  const [added, setAdded] = useState<{ key: string; id: string }[]>(() => [{ key: "whatsapp", id: sample.blocks[sample.blocks.length - 1].id }]);
  const [flash, setFlash] = useState<string | null>(sample.blocks[sample.blocks.length - 1].id);
  const [toast, setToast] = useState<{ label: string; id: string } | null>({ label: "WhatsApp", id: sample.blocks[sample.blocks.length - 1].id });
  const [look, setLook] = useState("soft");
  const [visitor, setVisitor] = useState("TikTok");
  const [qr, setQr] = useState("");
  const page = useMemo<PageRow>(() => ({ ...sample.page, theme: { ...(FIRST_LOOKS.find((l) => l.key === look)?.theme ?? sample.page.theme) } }), [sample.page, look]);
  const url = "https://rinkbio.com/zuribloom";
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 280, color: { dark: "#181D27", light: "#FFFFFF" } }).then(setQr).catch(() => {}); }, []);

  const toggle = (c: Chip) => {
    const has = added.find((a) => a.key === c.key);
    if (has) { setBlocks((b) => b.filter((x) => x.id !== has.id)); setAdded((a) => a.filter((x) => x.key !== c.key)); setToast(null); setFlash(null); return; }
    const b = c.make();
    setBlocks((l) => [...l, b]); setAdded((a) => [...a, { key: c.key, id: b.id }]); setFlash(b.id); setToast({ label: c.label, id: b.id });
    // spring the new card and scroll it into view inside each phone screen
    setTimeout(() => document.querySelectorAll<HTMLElement>(`[data-card="${b.id}"]`).forEach((el) => {
      spring(el);
      const box = el.closest<HTMLElement>("[data-phone-screen]");
      if (!box) return;
      const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 24;
      box.scrollTo({ top: Math.max(0, top), behavior: reducedMotion() ? "auto" : "smooth" });
    }), 60);
  };
  const undo = () => { if (!toast) return; setBlocks((b) => b.filter((x) => x.id !== toast.id)); setAdded((a) => a.filter((x) => x.id !== toast.id)); setToast(null); setFlash(null); };
  const edit = { selected: flash, onSelect: (id: string) => document.querySelectorAll(`[data-card="${id}"]`).forEach(spring) };

  const swatches = (big?: boolean) => (
    <div className={cx("flex flex-wrap", big ? "gap-3" : "gap-2")}>
      {FIRST_LOOKS.map((l) => (
        <button key={l.key} type="button" onClick={(e) => { setLook(l.key); spring(e.currentTarget); }} aria-label={`Look: ${l.name}`} aria-pressed={look === l.key}
          className={cx("flex flex-col items-center gap-1.5")}>
          <span className={cx("grid place-items-center rounded-full", big ? "h-12 w-12" : "h-[38px] w-[38px]", look === l.key ? "ring-[2.5px] ring-ink" : "ring-1 ring-line")} style={{ background: l.theme.bg }}>
            <i className="block h-3 w-3 rounded-full" style={{ background: l.theme.accent }} />
          </span>
          {big && <span className="text-[11px] font-medium text-muted">{l.name}</span>}
        </button>
      ))}
    </div>
  );

  const palette = [
    <div key="0" className="flex flex-col gap-[18px]">
      <p className="font-display text-2xl font-bold leading-7 tracking-[-0.01em]">What do you want <br />on your page?</p>
      <div className="flex flex-wrap gap-2">
        {CHIPS.map((c) => {
          const on = added.some((a) => a.key === c.key);
          return (
            <button key={c.key} type="button" onClick={(e) => { toggle(c); spring(e.currentTarget); }} aria-pressed={on}
              className={cx("inline-flex items-center gap-[7px] rounded-full py-[7px] pl-[7px] pr-[11px] text-xs font-semibold transition-colors", on ? "bg-ink text-white" : "border border-line bg-surface hover:bg-app")}>
              {c.icon}{c.label}{on ? <Check size={13} className="text-[#7CE3A9]" strokeWidth={3} /> : <Plus size={13} className="text-muted" strokeWidth={2.5} />}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-2.5"><p className="text-[13px] font-semibold">Pick a look</p>{swatches()}</div>
    </div>,
    <div key="1" className="flex flex-col gap-[18px]"><p className="font-display text-2xl font-bold leading-7 tracking-[-0.01em]">Pick a look</p><p className="text-sm text-muted">Tap one. The whole page changes with it.</p>{swatches(true)}</div>,
    <div key="2" className="flex flex-col gap-[18px]">
      <p className="font-display text-2xl font-bold leading-7 tracking-[-0.01em]">Who is visiting?</p>
      <p className="text-sm text-muted">Your page says the right thing to people from each app.</p>
      <div className="flex w-fit gap-0.5 rounded-[10px] bg-subtle p-[3px]">{Object.keys(GREET).map((v) => <button key={v} type="button" aria-pressed={visitor === v} onClick={() => setVisitor(v)} className={cx("hit rounded-lg px-3 py-1.5 text-xs", visitor === v ? "bg-surface font-semibold" : "font-medium text-muted")}>{v}</button>)}</div>
    </div>,
    <div key="3" className="flex flex-col gap-[18px]">
      <p className="font-display text-2xl font-bold leading-7 tracking-[-0.01em]">Share it everywhere</p>
      <p className="font-display text-lg font-bold text-accent">rinkbio.com/zuribloom</p>
      {qr &&   <img src={qr} alt="QR code for rinkbio.com/zuribloom" className="h-36 w-36 rounded-xl border border-line bg-white p-2" />}
      <p className="text-sm text-muted">Put it in every bio. Print the QR on flyers and posters.</p>
    </div>,
  ];

  const phone = (zoomCls: string, w: string, h: string) => (
    <div className={cx("rounded-[40px] bg-ink p-2 shadow-xl transition-transform duration-500", tab === 3 && "[transform:rotateY(8deg)]")} style={{ width: w }}>
      <div data-phone-screen className="relative overflow-y-auto overscroll-contain rounded-[32px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ height: h, background: page.theme.bg }}>
        <div className={cx("w-[390px]", zoomCls)}>
          <PublicPage page={page} blocks={blocks} greeting={tab === 2 ? GREET[visitor] : GREET.TikTok} preview edit={edit} />
        </div>
      </div>
    </div>
  );

  return (
    <section id="link-in-bio" className="scroll-mt-0 bg-surface">
      <div className="mx-auto flex w-full max-w-[820px] xl:max-w-[1440px] flex-col gap-7 px-6 py-14 xl:gap-14 xl:px-[120px] xl:py-28">
        <Reveal className="flex flex-col gap-3 xl:w-[760px] xl:gap-4">
          <Eyebrow>01 / Link in bio</Eyebrow>
          <h2 className="font-display text-[34px] font-bold leading-[37px] tracking-[-0.02em] xl:text-[52px] xl:leading-[56px]">One link.<br />All of your world.</h2>
          <p className="text-base leading-6 text-muted xl:w-[620px] xl:text-lg xl:leading-7">Give people a clear next step. Bring your work, socials, content and bookings together on a page that looks like you.</p>
        </Reveal>

        <div className="flex flex-col gap-7 xl:flex-row xl:items-start xl:gap-10">
          {/* features: tabs that drive the demo */}
          <Reveal className="flex flex-col gap-2 xl:w-[400px] xl:shrink-0 xl:gap-2.5">
            {FEATURES.map(([t, d], i) => (
              <button key={t} type="button" onClick={() => setTab(i)} aria-pressed={tab === i}
                className={cx("flex items-start gap-2.5 rounded-[14px] px-4 py-3.5 text-left transition-colors xl:gap-3.5 xl:rounded-[18px] xl:px-5 xl:py-[18px]", tab === i ? "bg-accent-soft" : "bg-app hover:bg-subtle xl:border xl:border-line xl:bg-surface")}>
                <span className={cx("grid h-6 w-6 shrink-0 place-items-center rounded-full font-display text-[11px] font-bold xl:h-7 xl:w-7 xl:text-xs", tab === i ? "bg-accent text-white" : "bg-subtle text-muted")}>{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold xl:text-[17px]">{t}</span>
                  <span className={cx("mt-1 text-[13px] leading-5 xl:text-sm xl:leading-[21px]", tab === i ? "block text-[#5A4A45]" : "hidden text-muted xl:block")}>{d}</span>
                </span>
                <span className="text-base text-muted xl:hidden">{tab === i ? "−" : "+"}</span>
              </button>
            ))}
            <Link href="/signup" className="mt-1 hidden w-fit items-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white transition active:scale-[0.97] xl:inline-flex">Create your page <ArrowRight size={15} /></Link>
          </Reveal>

          {/* the demo */}
          <Reveal className="w-full">
            <div className="flex flex-col overflow-hidden rounded-[22px] border border-line bg-app xl:h-[640px] xl:w-[760px] xl:flex-row xl:rounded-[28px]">
              <div className="flex flex-col gap-4 p-4 xl:w-[330px] xl:shrink-0 xl:gap-[18px] xl:p-7">
                <span className="w-fit rounded-full bg-ink px-2.5 py-[5px] text-[11px] font-semibold text-white">Try it · tap a card</span>
                <div key={tab} className="rk-up hidden xl:block">{palette[tab]}</div>
                {/* phone: chips scroll sideways */}
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] xl:hidden [&::-webkit-scrollbar]:hidden">
                  {CHIPS.slice(0, 6).map((c) => {
                    const on = added.some((a) => a.key === c.key);
                    return (
                      <button key={c.key} type="button" onClick={(e) => { toggle(c); spring(e.currentTarget); }} aria-pressed={on}
                        className={cx("inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full pl-2 pr-3 text-xs font-semibold", on ? "bg-ink text-white" : "border border-line bg-surface")}>
                        {c.icon}{c.label}{on ? <Check size={12} className="text-[#7CE3A9]" strokeWidth={3} /> : <Plus size={12} className="text-muted" strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
                {toast && (
                  <div key={toast.id} className="rk-pop mt-auto hidden items-center gap-2.5 rounded-[14px] bg-ink py-[11px] pl-3.5 pr-3 text-xs font-medium text-white xl:flex">
                    <Check size={14} className="text-[#7CE3A9]" strokeWidth={3} />{toast.label} added to your page
                    <button type="button" onClick={undo} className="ml-auto font-semibold text-[#FFB4A3] hover:underline">Undo</button>
                  </div>
                )}
              </div>
              <div className="flex justify-center bg-[#F2F4F7] px-4 pb-4 pt-3 [perspective:1200px] xl:flex-1 xl:items-start xl:pt-8">
                <span className="hidden xl:block">{phone("[zoom:0.6646]", "275px", "568px")}</span>
                <span className="xl:hidden">{phone("[zoom:0.5179]", "218px", "430px")}</span>
              </div>
            </div>
          </Reveal>
          <Link href="/signup" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white xl:hidden">Create your page <ArrowRight size={15} /></Link>
        </div>

        {/* three small cards */}
        <Reveal className="hidden gap-6 xl:grid xl:grid-cols-3">
          <div className="flex flex-col gap-3.5 rounded-[22px] bg-app p-6">
            <p className="text-lg font-semibold">Smart greetings</p>
            <p className="text-sm leading-[21px] text-muted">Your page knows where people came from and says the right thing.</p>
            <div className="flex w-fit gap-0.5 rounded-[10px] bg-subtle p-[3px]">{Object.keys(GREET).map((v) => <button key={v} type="button" aria-pressed={visitor === v} onClick={() => setVisitor(v)} className={cx("hit rounded-lg px-3 py-1.5 text-xs", visitor === v ? "bg-surface font-semibold" : "font-medium text-muted")}>{v}</button>)}</div>
            <p key={visitor} className="rk-pop rounded-xl bg-accent-soft px-3.5 py-3 text-[13px] font-semibold">{GREET[visitor]}</p>
          </div>
          <div className="flex flex-col gap-3.5 rounded-[22px] bg-app p-6">
            <p className="text-lg font-semibold">A link for each place</p>
            <p className="text-sm leading-[21px] text-muted">Put a different link in each bio. See which place brings people in.</p>
            {[["instagram", "Instagram bio", 742], ["tiktok", "TikTok bio", 318], ["youtube", "YouTube description", 96]].map(([k, l, v]) => (
              <div key={k as string} className="flex items-center gap-2.5 py-2"><BrandTile k={k as string} size={24} radius={7} /><span className="text-[13px] font-medium">{l}</span><span className="ml-auto text-xs font-semibold"><CountUp value={v as number} /> visits</span></div>
            ))}
          </div>
          <div className="flex flex-col gap-3.5 rounded-[22px] bg-app p-6">
            <p className="text-lg font-semibold">See what works</p>
            <p className="text-sm leading-[21px] text-muted">Visits, taps and where people are, in plain words.</p>
            <div className="rounded-xl bg-surface p-3.5">
              <p className="text-[13px] font-semibold leading-[18px]">This week <CountUp value={1284} /> people opened your page and <CountUp value={312} /> tapped a link.</p>
              <Bars />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Bars() {
  return (
    <div className="mt-3 flex h-[46px] items-end gap-1.5">
      {[18, 26, 22, 34, 30, 40, 46].map((h, i) => <i key={i} className={cx("block w-[30px] origin-bottom rounded-[4px] transition-transform duration-700", i === 6 ? "bg-accent" : "bg-[#FFC7B8]")} style={{ height: h }} />)}
    </div>
  );
}
