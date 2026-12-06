"use client";

import { useRef, useState, type MouseEvent } from "react";
import { ArrowUp, Check, Eye } from "lucide-react";
import { PublicPage } from "@/components/public/PublicPage";
import { ClaimForm } from "@/components/landing/ClaimForm";
import { CountUp, spring } from "@/components/landing/motion";
import { cx } from "@/lib/utils";
import type { BlockRow, PageRow } from "@/lib/types";

/**
 * Hero (Figma L1 "Hero", L2 "Hero"). The headline words rise in on load; the
 * switch flips between the phone page and an invoice; cards on the phone spring
 * when tapped and show "+1 tap".
 */
const LINES: [string, boolean][] = [["One place for", false], ["all your work.", true]];

export function Hero({ sample }: { sample: { page: PageRow; blocks: BlockRow[]; greeting: string } }) {
  const [view, setView] = useState<"page" | "invoice">("page");
  const [taps, setTaps] = useState<{ id: number; x: number; y: number }[]>([]);
  const screen = useRef<HTMLDivElement>(null);
  let w = 0;

  const tap = (e: MouseEvent) => {
    e.preventDefault();
    const t = e.target as HTMLElement;
    let card: HTMLElement | null = t;
    while (card && card !== screen.current && !(card.offsetHeight >= 34 && card.offsetWidth >= 90 && /rounded/.test(card.className))) card = card.parentElement;
    if (!card || card === screen.current) return;
    spring(card);
    const box = screen.current!.getBoundingClientRect();
    const id = Date.now();
    setTaps((l) => [...l, { id, x: e.clientX - box.left, y: e.clientY - box.top + screen.current!.scrollTop }]);
    setTimeout(() => setTaps((l) => l.filter((x) => x.id !== id)), 900);
  };

  const inv = view === "invoice";
  return (
    <section className="mx-auto flex w-full max-w-[820px] xl:max-w-[1440px] flex-col gap-5 px-6 pb-12 pt-6 xl:flex-row xl:items-center xl:gap-14 xl:px-[120px] xl:pb-[104px] xl:pt-12">
      {/* words */}
      <div className="flex w-full flex-col items-start gap-5 xl:w-[600px] xl:shrink-0 xl:gap-6">
        <span className="rk-after inline-flex items-center gap-2 rounded-full border border-line bg-surface py-[5px] pl-[5px] pr-3 text-xs font-medium xl:pr-3.5 xl:text-[13px]" style={{ ["--d" as string]: "0ms" }}>
          <span className="rounded-full bg-accent px-2 py-[3px] text-[10px] font-semibold text-white xl:text-[11px]">New</span>
          <span className="xl:hidden">Invoices are here</span><span className="hidden xl:inline">Invoices are here. Make one in a minute.</span>
        </span>
        <h1 className="font-display text-[42px] font-bold leading-[44px] tracking-[-0.02em] md:text-[58px] md:leading-[60px] xl:text-[72px] xl:leading-[74px]">
          {LINES.map(([line, accent]) => (
            <span key={line} className={cx("block", accent && "text-accent")}>
              {/* each word animates on its own; the hidden space keeps the words apart for screen readers, search and copy */}
              {line.split(" ").map((word) => <span key={word + w}><span className="rk-word mr-[0.24em]" style={{ ["--i" as string]: w++ }}>{word}</span><span className="sr-only"> </span></span>)}
            </span>
          ))}
        </h1>
        <p className="rk-after text-base leading-6 text-muted md:text-lg md:leading-7 xl:max-w-[520px] xl:text-lg xl:leading-7" style={{ ["--d" as string]: "420ms" }}>
          A link-in-bio page that holds everything you do, and invoices you make and track in the same app.<span className="hidden xl:inline"> Built for creators, freelancers and small businesses.</span>
        </p>
        <div className="rk-after w-full xl:w-[560px]" style={{ ["--d" as string]: "500ms" }}><ClaimForm /></div>
        <div className="rk-after flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted" style={{ ["--d" as string]: "580ms" }}>
          {["Free to start", "No card needed"].map((t) => (
            <span key={t} className="flex items-center gap-1.5 font-medium"><span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={10} strokeWidth={3.5} /></span>{t}</span>
          ))}
        </div>
      </div>

      {/* the stage */}
      <div className="flex w-full flex-col items-center gap-[18px] xl:w-[604px]">
        <div role="tablist" aria-label="See your page or your invoices" className="flex w-full gap-0.5 rounded-xl bg-subtle p-1 xl:w-auto">
          {([["page", "Your page"], ["invoice", "Your invoices"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)}
              className={cx("min-h-11 flex-1 rounded-[9px] px-4 text-[13px] transition-colors xl:min-h-0 xl:flex-none xl:py-2", view === k ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>{l}</button>
          ))}
        </div>

        <div className="relative h-[540px] w-[312px] max-[339px]:[zoom:0.75] min-[390px]:h-[560px] min-[390px]:w-[342px] xl:h-[640px] xl:w-[604px]">
          {/* invoice */}
          <div className={cx("absolute w-[290px] rounded-[18px] border border-line bg-surface shadow-[0_14px_36px_rgba(20,19,15,0.12)] transition-all duration-[400ms] ease-in-out",
            inv ? "left-[11px] top-[40px] z-30 rotate-0 min-[390px]:left-[26px] xl:left-[157px] xl:top-[60px]" : "left-[11px] top-[60px] z-0 -rotate-[5deg] opacity-0 min-[390px]:left-[40px] xl:left-[318px] xl:top-[70px] xl:opacity-100")}>
            <div className="flex items-center gap-2 rounded-t-[18px] bg-accent px-4 py-3.5 text-white">
              <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-surface font-display text-xs font-bold text-accent">Z</span>
              <span className="font-display text-[13px] font-bold">Zuri Bloom</span><span className="ml-auto text-[11px] font-semibold">INV-0012</span>
            </div>
            <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3.5">
              <div className="flex items-start">
                <div><p className="text-[9px] font-semibold text-muted">Billed to</p><p className="text-[13px] font-semibold">Kwame Studios</p></div>
                <div className="ml-auto text-right"><p className="text-[9px] text-muted">Sent 18 Nov</p><p className="text-[10px] font-semibold">Due 2 Dec</p></div>
              </div>
              {[["Brand shoot · two looks", "GH₵1,500"], ["Retouched photos × 10", "GH₵300"]].map(([a, b]) => (
                <div key={a} className="flex py-1.5 text-[11px]"><span>{a}</span><span className="ml-auto font-semibold">{b}</span></div>
              ))}
              <div className="flex items-center pt-2"><span className="text-[11px] font-semibold">Total to pay</span><span className="ml-auto font-display text-xl font-bold tracking-[-0.01em]">GH₵1,800</span></div>
              <div className="flex rounded-[10px] bg-app px-2.5 py-2 text-[10px]"><span className="text-muted">MTN Mobile Money</span><span className="ml-auto font-semibold">024 *** 4567</span></div>
            </div>
          </div>

          {/* phone */}
          <div className={cx("absolute left-[33px] top-0 z-10 origin-top transition-all duration-[400ms] ease-in-out min-[390px]:left-[48px] xl:left-[40px]", inv && "scale-[0.92] opacity-40")}>
            <div className="w-[246px] rounded-[40px] bg-ink p-[7px] xl:w-[302px] xl:rounded-[47px] xl:p-[9px]">
              <div ref={screen} onClickCapture={tap} data-phone-screen className="relative h-[522px] cursor-pointer overflow-y-auto overscroll-contain rounded-[33px] [scrollbar-width:none] xl:h-[612px] xl:rounded-[38px] [&::-webkit-scrollbar]:hidden" style={{ background: sample.page.theme.bg }}>
                <div className="w-[390px] [zoom:0.5949] xl:[zoom:0.7282]">
                  <PublicPage page={sample.page} blocks={sample.blocks} greeting={sample.greeting} preview />
                </div>
                {taps.map((t) => (
                  <span key={t.id} className="rk-pop pointer-events-none absolute z-10 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white" style={{ left: t.x - 22, top: t.y - 30 }}>+1 tap</span>
                ))}
              </div>
            </div>
          </div>

          {/* floating cards */}
          <div className="rk-drift absolute left-0 top-[470px] z-20 hidden items-center gap-3 rounded-[18px] bg-surface p-3.5 shadow-[0_12px_32px_rgba(20,19,15,0.12)] xl:flex" style={{ ["--d" as string]: "600ms" }}>
            <span className="grid h-[42px] w-[42px] place-items-center rounded-xl bg-accent-soft text-accent"><ArrowUp size={20} /></span>
            <div><p className="text-[15px] font-bold">1,284 taps this week</p><p className="text-xs text-muted">Up 32% · most from Accra and Lagos</p></div>
          </div>
          <div className="rk-drift absolute left-0 top-[330px] z-20 flex items-center gap-2.5 rounded-2xl bg-surface px-3 py-2.5 shadow-[0_12px_32px_rgba(20,19,15,0.12)] xl:left-[330px] xl:top-[408px] xl:px-3.5 xl:py-3" style={{ ["--d" as string]: "750ms" }}>
            <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-ok-soft text-ok-ink xl:h-[34px] xl:w-[34px]"><Eye size={15} /></span>
            <div className="whitespace-nowrap"><p className="text-xs font-semibold xl:text-[13px]">INV-0012 · seen by Kwame Studios</p><p className="hidden text-[11px] text-muted xl:block">2 min ago · GH₵1,800 · due in 6 days</p></div>
          </div>
          <div className="rk-drift absolute left-[162px] top-[400px] z-20 min-[390px]:left-[192px] flex flex-col gap-1 rounded-2xl bg-ink px-3.5 py-3 shadow-[0_14px_36px_rgba(20,19,15,0.18)] xl:left-[400px] xl:top-[520px] xl:px-4 xl:py-3.5" style={{ ["--d" as string]: "900ms" }}>
            <span className="text-[10px] font-medium text-[#A4A7AE] xl:text-[11px]">Paid this month</span>
            <span className="flex items-center gap-2">
              <CountUp value={4250} format={(n) => `GH₵${n.toLocaleString("en-US")}`} className="font-display text-[21px] font-bold tracking-[-0.01em] text-white xl:text-[26px]" />
              <span className="hidden rounded-full bg-[#1F3B2E] px-2 py-[3px] text-[11px] font-semibold text-[#7CE3A9] xl:inline">+18%</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
