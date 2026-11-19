"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Download, Mail, Minus, Plus, X } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { CountUp, Reveal, Tween, spring } from "@/components/landing/motion";
import { AbsaMark, Eyebrow, MtnMark } from "@/components/landing/parts";
import { cx } from "@/lib/utils";

/**
 * Invoicing (Figma L1 "Invoicing", L2 "Invoicing"). The builder is live: pick a
 * client, change quantities, switch currency and payment methods, and the
 * invoice on the right updates. Send it opens the send sheet. Rink makes and
 * tracks invoices; clients pay the owner directly.
 */
type Cur = "GHS" | "NGN" | "USD";
const CUR: Record<Cur, { label: string; fmt: (n: number) => string; prices: number[] }> = {
  GHS: { label: "GH₵ cedis", fmt: (n) => `GH₵${Math.round(n).toLocaleString("en-US")}`, prices: [1500, 30, 200] },
  NGN: { label: "₦ naira", fmt: (n) => `₦${Math.round(n).toLocaleString("en-US")}`, prices: [150000, 3000, 20000] },
  USD: { label: "US$ dollars", fmt: (n) => `US$${(Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`, prices: [120, 2.5, 16] },
};
const CLIENTS = [
  { name: "Kwame Studios", email: "kwame@studios.gh", color: "#FF5A36" },
  { name: "Serwaa Events", email: "hello@serwaaevents.com", color: "#8B5CF6" },
];
const LINES = ["Brand shoot · two looks", "Retouched photos", "Extra edit"];
const METHODS = [
  { key: "mtn", name: "MTN Mobile Money", detail: "024 *** 4567 · Ayo Rivers", short: "024 *** 4567", mark: (s: number) => <MtnMark size={s} /> },
  { key: "absa", name: "Absa bank transfer", detail: "0123 **** 89 · Ayo Rivers", short: "0123 **** 89", mark: (s: number) => <AbsaMark size={s} /> },
];

export function Invoicing() {
  const [client, setClient] = useState(0);
  const [qty, setQty] = useState([1, 10]);
  const [cur, setCur] = useState<Cur>("GHS");
  const [on, setOn] = useState<Record<string, boolean>>({ mtn: true, absa: true });
  const [flash, setFlash] = useState<{ i: number; n: number } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const c = CUR[cur];
  const lines = qty.map((q, i) => ({ title: LINES[i], q, price: c.prices[i], amount: q * c.prices[i] }));
  const total = lines.reduce((s, l) => s + l.amount, 0);
  const bump = (i: number) => setFlash({ i, n: Date.now() });
  const setQ = (i: number, d: number) => { setQty((qs) => qs.map((q, j) => (j === i ? Math.max(1, Math.min(99, q + d)) : q))); bump(i); };
  const addLine = () => { if (qty.length < 3) { setQty((qs) => [...qs, 1]); bump(qty.length); } };
  const send = (how: string) => { setSent(how); };

  const paper = (
    <div className="w-full overflow-hidden rounded-[18px] bg-surface shadow-[0_14px_36px_rgba(20,19,15,0.12)] lg:w-[400px]">
      <div className="flex items-center gap-2.5 bg-accent px-[22px] py-[18px] text-white">
        <span className="grid h-[34px] w-[34px] place-items-center rounded-full bg-surface font-display text-[15px] font-bold text-accent">A</span>
        <span><span className="block font-display text-[15px] font-bold">Ayo Rivers</span><span className="block text-[10px]">Photographer · Accra</span></span>
        <span className="ml-auto text-right"><span className="block text-[9px] font-semibold tracking-[0.08em]">INVOICE</span><span className="block font-display text-sm font-bold">INV-0012</span></span>
      </div>
      <div className="flex flex-col gap-3 px-[22px] pb-5 pt-[18px]">
        <div className="flex items-start">
          <div><p className="text-[10px] font-semibold text-muted">Billed to</p><p key={client} className="rk-pop text-sm font-semibold">{CLIENTS[client].name}</p><p className="text-[10px] text-muted">{CLIENTS[client].email}</p></div>
          <div className="ml-auto text-right"><p className="text-[10px] text-muted">Sent 18 Nov 2026</p><p className="text-xs font-semibold">Due 2 Dec 2026</p>
            {sent && <span className="rk-pop mt-1 inline-block rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">Sent</span>}</div>
        </div>
        <div className="flex gap-2 pb-1.5 text-[10px] font-semibold text-muted"><span>What you did</span><span className="ml-auto">Qty</span><span className="w-[72px] text-right">Amount</span></div>
        {lines.map((l, i) => (
          <div key={`${i}${cur}${flash?.i === i ? flash.n : ""}`} className={cx("flex items-center gap-[18px] rounded-lg px-1.5 py-[7px] text-xs", flash?.i === i && "rk-flash")}>
            <span>{l.title}</span><span className="ml-auto">{l.q}</span><span className="w-[72px] text-right font-semibold">{c.fmt(l.amount)}</span>
          </div>
        ))}
        <div className="flex items-center justify-end gap-3.5 pt-2"><span className="text-[13px] font-semibold">Total to pay</span><span className="font-display text-[28px] font-bold tracking-[-0.01em]"><Tween value={total} format={c.fmt} /></span></div>
        <div className="flex flex-col gap-1.5 rounded-xl bg-app px-3.5 py-3">
          <p className="text-[10px] font-semibold text-muted">How to pay Ayo</p>
          {METHODS.filter((m) => on[m.key]).map((m) => <p key={m.key} className="rk-pop flex text-[11px]"><span className="text-muted">{m.name}</span><span className="ml-auto font-semibold">{m.detail}</span></p>)}
          {!METHODS.some((m) => on[m.key]) && <p className="text-[11px] text-muted">Switch on a payment method.</p>}
        </div>
      </div>
    </div>
  );

  const sendTiles = (cls?: string) => (
    <div className={cx("flex gap-2", cls)}>
      {([["WhatsApp", "bg-[#25D366] text-white", <BrandTile key="w" k="whatsapp" size={18} radius={9} />], ["Email", "border border-line bg-surface", <Mail key="e" size={16} />], ["PDF", "border border-line bg-surface", <Download key="p" size={16} />]] as const).map(([l, k, icon]) => (
        <button key={l} type="button" onClick={(e) => { send(l); spring(e.currentTarget); }}
          className={cx("flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-3 text-[11px] font-semibold", k)}>
          {sent === l ? <><Check size={16} strokeWidth={3} />Sent ✓</> : <>{icon}{l}</>}
        </button>
      ))}
    </div>
  );

  return (
    <section id="invoices" className="mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-6 py-14 lg:gap-14 lg:px-[120px] lg:py-28">
      <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end">
        <div className="flex flex-col gap-3 lg:w-[760px] lg:gap-4">
          <Eyebrow>02 / Invoicing</Eyebrow>
          <h2 className="font-display text-[34px] font-bold leading-[37px] tracking-[-0.02em] lg:text-[52px] lg:leading-[56px]">Less invoice admin.<br />More actual work.</h2>
          <p className="text-base leading-6 text-muted lg:w-[620px] lg:text-lg lg:leading-7">Build a branded invoice, send a link or PDF, and know where it stands.<span className="hidden lg:inline"> All without opening another tool.</span></p>
        </div>
        <Link href="/signup" className="hidden items-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white transition active:scale-[0.97] lg:ml-auto lg:inline-flex">Create your first invoice <ArrowRight size={15} /></Link>
      </Reveal>

      {/* builder: computer */}
      <Reveal>
        <div className="hidden overflow-hidden rounded-[28px] border border-line bg-surface lg:flex">
          <div className="flex w-[440px] shrink-0 flex-col gap-[18px] p-7">
            <span className="w-fit rounded-full bg-ink px-2.5 py-[5px] text-[11px] font-semibold text-white">Try it · change anything</span>
            <div className="flex gap-0.5 rounded-xl bg-subtle p-1">
              {["Who", "What", "Pay", "Look"].map((s, i) => (
                <span key={s} className={cx("flex flex-1 items-center justify-center gap-1.5 rounded-[9px] py-[7px] text-xs", i === 1 ? "bg-surface font-semibold" : "font-medium text-muted")}>
                  <span className={cx("grid h-4 w-4 place-items-center rounded-full text-[9px] font-bold", i === 0 ? "bg-ok text-white" : i === 1 ? "bg-ink text-white" : "bg-line text-muted")}>{i === 0 ? "✓" : i + 1}</span>{s}
                </span>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-muted">Who is it for?</p>
              <div className="flex gap-1.5">
                {CLIENTS.map((k, i) => (
                  <button key={k.name} type="button" onClick={(e) => { setClient(i); spring(e.currentTarget); }} aria-pressed={client === i}
                    className={cx("inline-flex items-center gap-1.5 rounded-full py-[5px] pl-[5px] pr-[11px] text-xs font-semibold", client === i ? "bg-ink text-white" : "border border-line bg-surface")}>
                    <span className="grid h-5 w-5 place-items-center rounded-full font-display text-[9px] font-bold text-white" style={{ background: k.color }}>{k.name[0]}</span>{k.name}
                  </button>
                ))}
                <span className="inline-flex items-center rounded-full border border-line px-[11px] py-[7px] text-xs font-semibold text-accent">+ New client</span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-muted">What you did</p>
              {lines.map((l, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="flex-1 truncate rounded-[10px] bg-app px-3 py-2.5 text-[13px] font-medium">{l.title}</span>
                  <span className="flex items-center gap-2 rounded-[10px] border border-line px-2.5 py-2 text-[13px]">
                    <button type="button" aria-label="Fewer" onClick={() => setQ(i, -1)} className="text-muted hover:text-ink"><Minus size={13} /></button>
                    <span className="w-5 text-center font-semibold">{l.q}</span>
                    <button type="button" aria-label="More" onClick={() => setQ(i, 1)} className="text-muted hover:text-ink"><Plus size={13} /></button>
                  </span>
                  <span className="rounded-[10px] border border-line px-3 py-2.5 text-[13px] font-semibold">{c.fmt(l.price)}</span>
                </div>
              ))}
              {qty.length < 3 && <button type="button" onClick={addLine} className="rounded-[10px] border border-dashed border-line py-[9px] text-xs font-semibold hover:bg-app">+ Add a line</button>}
            </div>
            <div className="flex items-center">
              <p className="text-xs font-semibold text-muted">Currency</p>
              <div className="ml-auto flex gap-0.5 rounded-[10px] bg-subtle p-[3px]">
                {(Object.keys(CUR) as Cur[]).map((k) => <button key={k} type="button" onClick={() => setCur(k)} className={cx("rounded-lg px-2.5 py-[5px] text-xs", cur === k ? "bg-surface font-semibold" : "font-medium text-muted")}>{CUR[k].label}</button>)}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold text-muted">Payment methods</p>
              {METHODS.map((m) => (
                <div key={m.key} className="flex items-center gap-2.5 rounded-[10px] bg-app px-2.5 py-2">
                  {m.mark(22)}<span className="text-xs font-semibold">{m.name}</span><span className="text-[11px] text-muted">{m.short}</span>
                  <button type="button" role="switch" aria-checked={on[m.key]} aria-label={`Show ${m.name}`} onClick={() => setOn((o) => ({ ...o, [m.key]: !o[m.key] }))}
                    className={cx("relative ml-auto h-5 w-[34px] rounded-full transition-colors", on[m.key] ? "bg-ok" : "bg-line")}>
                    <i className={cx("absolute top-0.5 block h-4 w-4 rounded-full bg-white shadow-sm transition-all", on[m.key] ? "left-4" : "left-0.5")} />
                  </button>
                </div>
              ))}
            </div>
            <button type="button" onClick={(e) => { setSheet(true); spring(e.currentTarget); }} className="mt-1 rounded-xl bg-accent py-[13px] text-sm font-semibold text-white hover:brightness-95">Send it</button>
          </div>
          <div className="relative flex-1 bg-[#ECEAE3] p-[46px_92px]">
            {paper}
            {sheet && (
              <div className="rk-up absolute bottom-6 right-6 w-[330px] rounded-[18px] bg-surface p-4 shadow-[0_14px_36px_rgba(20,19,15,0.16)]">
                <div className="flex items-center"><p className="font-display text-[15px] font-bold">Send invoice INV-0012</p><button type="button" aria-label="Close" onClick={() => { setSheet(false); setSent(null); }} className="ml-auto rounded-lg p-1 hover:bg-app"><X size={15} /></button></div>
                {sendTiles("mt-3")}
              </div>
            )}
          </div>
        </div>

        {/* builder: phone */}
        <div className="flex flex-col gap-3.5 rounded-[22px] border border-line bg-surface p-4 lg:hidden">
          <span className="w-fit rounded-full bg-ink px-2.5 py-[5px] text-[11px] font-semibold text-white">Try it · tap to change</span>
          <div className="flex gap-1.5">
            {CLIENTS.map((k, i) => (
              <button key={k.name} type="button" onClick={() => setClient(i)} className={cx("inline-flex items-center gap-1.5 rounded-full py-[5px] pl-[5px] pr-2.5 text-xs font-semibold", client === i ? "bg-ink text-white" : "border border-line bg-surface")}>
                <span className="grid h-5 w-5 place-items-center rounded-full font-display text-[9px] font-bold text-white" style={{ background: k.color }}>{k.name[0]}</span>{k.name}
              </button>
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl bg-app">
            <div className="flex items-center bg-accent px-3.5 py-3 text-white"><span className="font-display text-[13px] font-bold">Ayo Rivers</span><span className="ml-auto text-[11px] font-semibold">INV-0012</span></div>
            <div className="flex flex-col gap-2 bg-surface px-3.5 py-3">
              {lines.slice(0, 2).map((l, i) => (
                <div key={`${i}${flash?.i === i ? flash.n : ""}`} className={cx("flex items-center gap-2 rounded-lg p-1.5 text-xs", flash?.i === i && "rk-flash")}>
                  <span className="min-w-0 truncate">{l.title}</span>
                  <span className="ml-auto flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                    <button type="button" aria-label="Fewer" onClick={() => setQ(i, -1)}>−</button>{l.q}<button type="button" aria-label="More" onClick={() => setQ(i, 1)}>+</button>
                  </span>
                  <span className="font-semibold">{c.fmt(l.amount)}</span>
                </div>
              ))}
              <div className="flex items-center"><span className="text-xs font-semibold">Total to pay</span><span className="ml-auto font-display text-[22px] font-bold"><Tween value={total} format={c.fmt} /></span></div>
            </div>
          </div>
          {sendTiles()}
        </div>
      </Reveal>

      {/* three cards */}
      <Reveal className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        <div className="flex flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-[18px] lg:rounded-[22px] lg:p-6">
          <p className="text-base font-semibold lg:text-lg">Payment methods</p>
          <p className="text-[13px] leading-[19px] text-muted lg:text-sm lg:leading-[21px]">Your invoice lists how to pay you. Add your mobile money and bank details once, then switch them on per invoice.</p>
          {METHODS.map((m) => (
            <div key={m.key} className="flex items-center gap-2.5 rounded-xl bg-app px-3 py-2.5">
              {m.mark(26)}<span><span className="block text-[11px] text-muted">{m.name}</span><span className="block text-[13px] font-semibold">{m.detail}</span></span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-[18px] lg:rounded-[22px] lg:p-6">
          <p className="text-base font-semibold lg:text-lg">“I have paid this”</p>
          <p className="text-[13px] leading-[19px] text-muted lg:text-sm lg:leading-[21px]">Your client tells you they’ve paid with one tap. You check, then mark the invoice paid.</p>
          <div className="flex items-start gap-2.5 rounded-[14px] bg-ok-soft p-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ok text-white"><Check size={14} strokeWidth={3} /></span>
            <div className="flex flex-col gap-[3px]">
              <p className="text-[13px] font-semibold">Kwame Studios says they’ve paid</p>
              <p className="text-[11px] text-ok">INV-0012 · GH₵1,800</p>
              {paid
                ? <span className="rk-pop mt-1.5 w-fit rounded-full bg-surface px-2.5 py-[5px] text-[11px] font-semibold text-ok">Paid ✓</span>
                : <div className="mt-1.5 flex gap-1.5"><button type="button" onClick={(e) => { setPaid(true); spring(e.currentTarget); }} className="rounded-full bg-ok px-2.5 py-[5px] text-[11px] font-semibold text-white">Mark as paid</button><span className="rounded-full bg-surface px-2.5 py-[5px] text-[11px] font-semibold text-ok">Not yet</span></div>}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-[18px] lg:rounded-[22px] lg:p-6">
          <p className="text-base font-semibold lg:text-lg">Friendly reminders</p>
          <p className="text-[13px] leading-[19px] text-muted lg:text-sm lg:leading-[21px]">One tap writes a polite WhatsApp or email about a late invoice.<span className="hidden lg:inline"> No awkward chasing.</span></p>
          <div className="hidden flex-col gap-1.5 rounded-[14px] bg-[#DCF8C6] px-3.5 py-3 lg:flex">
            <p className="text-xs leading-[17px]">Hi Zenith Media, a friendly reminder about invoice INV-0011 for GH₵600. You can see it here: rinkbio.com/i/ayo-0011</p>
            <p className="text-right text-[10px] text-[#4F7A58]">10:24 ✓✓</p>
          </div>
        </div>
      </Reveal>

      {/* tracked totals */}
      <Reveal>
        <div className="grid grid-cols-2 gap-3 rounded-[20px] bg-ink p-[18px] lg:flex lg:items-center lg:gap-0 lg:rounded-3xl lg:px-8 lg:py-7">
          <div className="hidden w-[260px] shrink-0 flex-col gap-1.5 lg:flex">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF8A6B]">Every invoice, at a glance</p>
            <p className="w-[240px] text-[15px] leading-[22px] text-white">Rink keeps a running total of what you’ve invoiced and marked paid.</p>
          </div>
          {([["Paid this month", 4250, "+18% vs last month", "#7CE3A9", "+18%"], ["Waiting to be paid", 2100, "3 invoices out", "#A9A79E", "3 out"], ["Overdue", 600, "1 invoice · 4 days late", "#FF8A6B", "4 days late"], ["Paid all time", 38900, "since June 2026", "#A9A79E", "since June"]] as const).map(([l, v, note, col, short]) => (
            <div key={l} className="flex flex-col gap-0.5 lg:flex-1 lg:gap-1 lg:border-l lg:border-[#33312C] lg:pl-6">
              <span className="text-[11px] font-medium text-[#A9A79E] lg:text-xs">{l === "Waiting to be paid" ? <><span className="lg:hidden">Waiting</span><span className="hidden lg:inline">{l}</span></> : l === "Paid all time" ? <><span className="lg:hidden">All time</span><span className="hidden lg:inline">{l}</span></> : l}</span>
              <CountUp value={v} format={(n) => `GH₵${n.toLocaleString("en-US")}`} className={cx("font-display text-[22px] font-bold tracking-[-0.01em] lg:text-[30px]", l === "Overdue" ? "text-[#FF8A6B]" : "text-white")} />
              <span className="text-[11px]" style={{ color: col }}><span className="lg:hidden">{short}</span><span className="hidden lg:inline">{note}</span></span>
            </div>
          ))}
        </div>
      </Reveal>
      <Link href="/signup" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white lg:hidden">Create your first invoice <ArrowRight size={15} /></Link>
    </section>
  );
}
