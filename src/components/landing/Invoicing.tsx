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
const CUR: Record<Cur, { label: string; fmt: (n: number) => string }> = {
  GHS: { label: "GH₵ cedis", fmt: (n) => `GH₵${Math.round(n).toLocaleString("en-US")}` },
  NGN: { label: "₦ naira", fmt: (n) => `₦${Math.round(n).toLocaleString("en-US")}` },
  USD: { label: "US$ dollars", fmt: (n) => `US$${(Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}` },
};
const CLIENTS = [
  { name: "Kwame Studios", email: "kwame@studios.gh", color: "#FF5A36" },
  { name: "Serwaa Events", email: "hello@serwaaevents.com", color: "#8B5CF6" },
];
const METHODS = [
  { key: "mtn", name: "MTN Mobile Money", detail: "024 *** 4567 · Zuri Bloom", short: "024 *** 4567", mark: (s: number) => <MtnMark size={s} /> },
  { key: "absa", name: "Absa bank transfer", detail: "0123 **** 89 · Zuri Bloom", short: "0123 **** 89", mark: (s: number) => <AbsaMark size={s} /> },
];

type Line = { id: number; title: string; q: number; base: number };
type Client = { name: string; email: string; color: string };
const RATE: Record<Cur, number> = { GHS: 1, NGN: 100, USD: 0.08 };
const DOT_COLORS = ["#2563EB", "#1F9D6B", "#DB2777", "#C2410C", "#0891B2", "#0F766E"];
const LOOK_COLOURS = ["#FF5A36", "#14130F", "#1F9D6B", "#2563EB", "#8B5CF6", "#DB2777"];
type Template = "Bold" | "Clean" | "Classic";
const STEPS = ["Who", "What", "Pay", "Look"] as const;
let nextId = 10;

export function Invoicing() {
  const [step, setStep] = useState(1);
  const [clients, setClients] = useState<Client[]>(CLIENTS);
  const [client, setClient] = useState(0);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [items, setItems] = useState<Line[]>([
    { id: 1, title: "Brand shoot · two looks", q: 1, base: 1500 },
    { id: 2, title: "Retouched photos", q: 10, base: 30 },
  ]);
  const [cur, setCur] = useState<Cur>("GHS");
  const [on, setOn] = useState<Record<string, boolean>>({ mtn: true, absa: true });
  const [colour, setColour] = useState("#FF5A36");
  const [template, setTemplate] = useState<Template>("Bold");
  const [flash, setFlash] = useState<{ i: number; n: number } | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const c = CUR[cur];
  const toCur = (base: number) => (cur === "USD" ? Math.round(base * RATE.USD * 100) / 100 : Math.round(base * RATE[cur]));
  const lines = items.map((l) => { const price = toCur(l.base); return { ...l, price, amount: l.q * price }; });
  const total = lines.reduce((s, l) => s + l.amount, 0);
  const bump = (i: number) => setFlash({ i, n: Date.now() });
  const edit = (i: number, p: Partial<Line>) => { setItems((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l))); bump(i); };
  const setQ = (i: number, d: number) => edit(i, { q: Math.max(1, Math.min(999, items[i].q + d)) });
  const addLine = () => { const id = ++nextId; setItems((ls) => [...ls, { id, title: "", q: 1, base: 0 }]); setFresh(id); bump(items.length); };
  const removeLine = (i: number) => { if (items.length > 1) setItems((ls) => ls.filter((_, j) => j !== i)); };
  const addClient = () => {
    const name = newName.trim().slice(0, 40);
    if (!name) return;
    const color = DOT_COLORS[clients.length % DOT_COLORS.length];
    setClients((cs) => [...cs, { name, email: "", color }]);
    setClient(clients.length); setNewName(""); setAdding(false);
  };
  const send = (how: string) => { setSent(how); };
  const who = clients[client];

  // the look: Bold = coloured band, Clean = white with a coloured line, Classic = dark band
  const band = template === "Bold" ? { background: colour, color: "#FFFFFF" } : template === "Classic" ? { background: "#14130F", color: "#FFFFFF" } : { background: "#FFFFFF", color: "#14130F", borderTop: `5px solid ${colour}` };
  const numColour = template === "Bold" ? "#FFFFFF" : colour;

  const paper = (
    <div className="w-full overflow-hidden rounded-[18px] bg-surface shadow-[0_14px_36px_rgba(20,19,15,0.12)] xl:w-[400px]">
      <div className="flex items-center gap-2.5 px-[22px] py-[18px] transition-colors duration-300" style={band}>
        <span className="grid h-[34px] w-[34px] place-items-center rounded-full font-display text-[15px] font-bold" style={{ background: template === "Clean" ? colour : "#FFFFFF", color: template === "Clean" ? "#FFFFFF" : template === "Classic" ? "#14130F" : colour }}>Z</span>
        <span><span className="block font-display text-[15px] font-bold">Zuri Bloom</span><span className="block text-[10px] opacity-85">Photographer · Accra</span></span>
        <span className="ml-auto text-right"><span className="block text-[9px] font-semibold tracking-[0.08em] opacity-85">INVOICE</span><span className="block font-display text-sm font-bold" style={{ color: numColour }}>INV-0012</span></span>
      </div>
      <div className="flex flex-col gap-3 px-[22px] pb-5 pt-[18px]">
        <div className="flex items-start">
          <div><p className="text-[10px] font-semibold text-muted">Billed to</p><p key={who.name} className="rk-pop text-sm font-semibold">{who.name}</p>{who.email && <p className="text-[10px] text-muted">{who.email}</p>}</div>
          <div className="ml-auto text-right"><p className="text-[10px] text-muted">Sent 18 Nov 2026</p><p className="text-xs font-semibold">Due 2 Dec 2026</p>
            {sent && <span className="rk-pop mt-1 inline-block rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-ink">Sent</span>}</div>
        </div>
        <div className="flex gap-[18px] px-1.5 pb-1.5 text-[10px] font-semibold text-muted"><span>Description</span><span className="ml-auto">Qty</span><span className="w-[72px] text-right">Amount</span></div>
        {lines.map((l, i) => (
          <div key={`${l.id}${cur}${flash?.i === i ? flash.n : ""}`} className={cx("flex items-center gap-[18px] rounded-lg px-1.5 py-[7px] text-xs", flash?.i === i && "rk-flash")}>
            <span className={cx("min-w-0 truncate", !l.title && "text-muted")}>{l.title || "New line"}</span><span className="ml-auto">{l.q}</span><span className="w-[72px] text-right font-semibold">{c.fmt(l.amount)}</span>
          </div>
        ))}
        <div className="flex items-center justify-end gap-3.5 pt-2"><span className="text-[13px] font-semibold">Total to pay</span><span className="font-display text-[28px] font-bold tracking-[-0.01em]"><Tween value={total} format={c.fmt} /></span></div>
        <div className="flex flex-col gap-1.5 rounded-xl bg-app px-3.5 py-3">
          <p className="text-[10px] font-semibold text-muted">How to pay Zuri</p>
          {METHODS.filter((m) => on[m.key]).map((m) => <p key={m.key} className="rk-pop flex flex-col text-[11px] min-[400px]:flex-row"><span className="text-muted">{m.name}</span><span className="font-semibold min-[400px]:ml-auto">{m.detail}</span></p>)}
          {!METHODS.some((m) => on[m.key]) && <p className="text-[11px] text-muted">Switch on a payment method.</p>}
        </div>
      </div>
    </div>
  );

  const sendTiles = (cls?: string) => (
    <div className={cx("flex gap-2", cls)}>
      {([["WhatsApp", "bg-[#25D366] text-white", <BrandTile key="w" k="whatsapp" size={18} radius={9} />], ["Email", "border border-line bg-surface", <Mail key="e" size={16} />], ["PDF", "border border-line bg-surface", <Download key="p" size={16} />]] as const).map(([l, k, icon]) => (
        <button key={l} type="button" onClick={(e) => { send(l); spring(e.currentTarget); }}
          className={cx("flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-3 text-[11px] font-semibold", k)}>
          {sent === l ? <><Check size={16} strokeWidth={3} />Sent ✓</> : <>{icon}{l}</>}
        </button>
      ))}
    </div>
  );

  const clientChips = (small?: boolean) => (
    <div className="flex flex-wrap gap-1.5">
      {clients.map((k, i) => (
        <button key={k.name + i} type="button" onClick={(e) => { setClient(i); spring(e.currentTarget); }} aria-pressed={client === i}
          className={cx("inline-flex min-h-11 items-center gap-1.5 rounded-full py-[5px] pl-[5px] text-xs font-semibold xl:min-h-0", small ? "pr-2.5" : "pr-[11px]", client === i ? "bg-ink text-white" : "border border-line bg-surface")}>
          <span className="grid h-5 w-5 place-items-center rounded-full font-display text-[9px] font-bold text-white" style={{ background: k.color }}>{k.name[0].toUpperCase()}</span>{k.name}
        </button>
      ))}
    </div>
  );

  const label = "text-xs font-semibold text-muted";
  const panels = [
    // Who
    <div key="who" className="flex flex-col gap-2.5">
      <p className={label}>Who is it for?</p>
      {clientChips()}
      {adding ? (
        <form onSubmit={(e) => { e.preventDefault(); addClient(); }} className="rk-down flex items-center gap-2">
          <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Client’s name" aria-label="New client’s name" maxLength={40}
            className="min-h-11 min-w-0 flex-1 rounded-[10px] border border-ink bg-surface px-3 text-base outline-none xl:min-h-0 xl:py-2.5 xl:text-[13px]" />
          <button type="submit" disabled={!newName.trim()} className="min-h-11 rounded-[10px] bg-ink px-4 text-xs font-semibold text-white disabled:opacity-40 xl:min-h-0 xl:px-3.5 xl:py-2.5">Add</button>
          <button type="button" onClick={() => { setAdding(false); setNewName(""); }} className="min-h-11 px-1 text-xs font-semibold text-muted hover:text-ink xl:min-h-0">Cancel</button>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="min-h-11 w-fit rounded-full border border-line px-3.5 text-xs font-semibold text-accent hover:bg-app xl:min-h-0 xl:px-[11px] xl:py-[7px]">+ New client</button>
      )}
    </div>,
    // What
    <div key="what" className="flex flex-col gap-2">
      <p className={label}>What you did</p>
      {lines.map((l, i) => (
        <div key={l.id} className="flex flex-wrap items-center gap-1.5 rounded-xl bg-app p-1.5 xl:flex-nowrap xl:bg-transparent xl:p-0">
          <input value={l.title} onChange={(e) => edit(i, { title: e.target.value.slice(0, 60) })} placeholder="What you did" aria-label={`Line ${i + 1}`} autoFocus={l.id === fresh}
            className="min-h-11 min-w-0 basis-full rounded-[10px] border border-transparent bg-surface px-3 text-base font-medium outline-none focus:border-ink xl:min-h-0 xl:flex-1 xl:basis-auto xl:bg-app xl:py-2.5 xl:text-[13px] xl:focus:bg-surface" />
          <span className="flex items-center rounded-[10px] border border-line bg-surface text-[13px] xl:gap-1.5 xl:px-2 xl:py-2">
            <button type="button" aria-label="Fewer" onClick={() => setQ(i, -1)} className="grid h-11 w-11 place-items-center text-muted hover:text-ink xl:h-auto xl:w-auto"><Minus size={13} /></button>
            <span className="w-6 text-center font-semibold xl:w-5">{l.q}</span>
            <button type="button" aria-label="More" onClick={() => setQ(i, 1)} className="grid h-11 w-11 place-items-center text-muted hover:text-ink xl:h-auto xl:w-auto"><Plus size={13} /></button>
          </span>
          <label className="flex min-h-11 min-w-[120px] flex-1 items-center rounded-[10px] border border-line bg-surface px-2 focus-within:border-ink xl:min-h-0 xl:min-w-0 xl:w-[92px] xl:flex-none">
            <span className="text-[11px] text-muted">{c.fmt(0).replace(/[\d.,]+$/, "")}</span>
            <input inputMode="decimal" value={l.price || ""} placeholder="0" aria-label={`Price for line ${i + 1}`}
              onChange={(e) => { const v = Number(e.target.value.replace(/[^\d.]/g, "")) || 0; edit(i, { base: v / RATE[cur] }); }}
              className="min-w-0 flex-1 bg-transparent py-2.5 pl-1 text-base font-semibold outline-none xl:text-[13px]" />
          </label>
          <button type="button" aria-label={`Remove line ${i + 1}`} onClick={() => removeLine(i)} disabled={items.length < 2} className="grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-app hover:text-danger disabled:opacity-30 xl:h-7 xl:w-7"><X size={14} /></button>
        </div>
      ))}
      <button type="button" onClick={addLine} className="min-h-11 rounded-[10px] border border-dashed border-line text-xs font-semibold hover:bg-app xl:min-h-0 xl:py-[9px]">+ Add a line</button>
    </div>,
    // Pay
    <div key="pay" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
        <p className={label}>Currency</p>
        <div className="flex gap-0.5 rounded-[10px] bg-subtle p-[3px] xl:ml-auto">
          {(Object.keys(CUR) as Cur[]).map((k) => <button key={k} type="button" onClick={() => setCur(k)} className={cx("min-h-10 flex-1 rounded-lg px-2.5 text-xs xl:min-h-0 xl:flex-none xl:py-[5px]", cur === k ? "bg-surface font-semibold" : "font-medium text-muted")}>{CUR[k].label}</button>)}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className={label}>Payment methods</p>
        {METHODS.map((m) => (
          <div key={m.key} className="flex min-h-12 items-center gap-2.5 rounded-[10px] bg-app px-2.5 py-2 xl:min-h-0">
            {m.mark(22)}<span className="min-w-0"><span className="block text-xs font-semibold xl:inline">{m.name}</span><span className="block text-[11px] text-muted xl:ml-2.5 xl:inline">{m.short}</span></span>
            <button type="button" role="switch" aria-checked={on[m.key]} aria-label={`Show ${m.name}`} onClick={() => setOn((o) => ({ ...o, [m.key]: !o[m.key] }))}
              className={cx("relative ml-auto h-5 w-[34px] shrink-0 rounded-full transition-colors before:absolute before:-inset-3 before:content-['']", on[m.key] ? "bg-ok" : "bg-line")}>
              <i className={cx("absolute top-0.5 block h-4 w-4 rounded-full bg-white shadow-sm transition-all", on[m.key] ? "left-4" : "left-0.5")} />
            </button>
          </div>
        ))}
      </div>
    </div>,
    // Look
    <div key="look" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className={label}>Template</p>
        <div className="grid grid-cols-3 gap-2">
          {(["Bold", "Clean", "Classic"] as Template[]).map((t) => (
            <button key={t} type="button" onClick={(e) => { setTemplate(t); spring(e.currentTarget); }} aria-pressed={template === t}
              className={cx("flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[11px] font-semibold", template === t ? "border-ink ring-1 ring-ink" : "border-line")}>
              <span className="block h-10 w-full overflow-hidden rounded-md border border-line bg-white">
                <span className="block h-3" style={t === "Bold" ? { background: colour } : t === "Classic" ? { background: "#14130F" } : { borderTop: `3px solid ${colour}` }} />
              </span>{t}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p className={label}>Colour</p>
        <div className="grid grid-cols-6 gap-2 xl:flex xl:gap-2">
          {LOOK_COLOURS.map((k) => (
            <button key={k} type="button" aria-label={`Colour ${k}`} aria-pressed={colour === k} onClick={(e) => { setColour(k); spring(e.currentTarget); }}
              className={cx("grid aspect-square w-full max-w-11 place-items-center rounded-full xl:h-8 xl:w-8", colour === k && "ring-2 ring-ink ring-offset-2")} style={{ background: k }}>
              {colour === k && <Check size={14} className="text-white" strokeWidth={3} />}
            </button>
          ))}
        </div>
      </div>
    </div>,
  ];

  return (
    <section id="invoices" className="mx-auto flex w-full max-w-[820px] xl:max-w-[1440px] flex-col gap-7 px-6 py-14 xl:gap-14 xl:px-[120px] xl:py-28">
      <Reveal className="flex flex-col gap-6 xl:flex-row xl:items-end">
        <div className="flex flex-col gap-3 xl:w-[760px] xl:gap-4">
          <Eyebrow>02 / Invoicing</Eyebrow>
          <h2 className="font-display text-[34px] font-bold leading-[37px] tracking-[-0.02em] xl:text-[52px] xl:leading-[56px]">Less invoice admin.<br />More actual work.</h2>
          <p className="text-base leading-6 text-muted xl:w-[620px] xl:text-lg xl:leading-7">Build a branded invoice, send a link or PDF, and know where it stands.<span className="hidden xl:inline"> All without opening another tool.</span></p>
          <Link href="/i/example" className="-my-3 w-fit py-3 text-sm font-semibold text-accent hover:underline">See an example invoice →</Link>
        </div>
        <Link href="/signup" className="hidden items-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white transition active:scale-[0.97] xl:ml-auto xl:inline-flex">Create your first invoice <ArrowRight size={15} /></Link>
      </Reveal>

      {/* the builder: side by side on a computer, stacked on a phone */}
      <Reveal>
        <div className="flex flex-col overflow-hidden rounded-[22px] border border-line bg-surface xl:flex-row xl:rounded-[28px]">
          <div className="flex w-full flex-col gap-4 p-4 sm:p-5 xl:w-[440px] xl:shrink-0 xl:gap-[18px] xl:p-7">
            <span className="w-fit rounded-full bg-ink px-2.5 py-[5px] text-[11px] font-semibold text-white"><span className="xl:hidden">Try it · tap to change</span><span className="hidden xl:inline">Try it · change anything</span></span>
            <div role="tablist" aria-label="Invoice steps" className="flex gap-0.5 rounded-xl bg-subtle p-1">
              {STEPS.map((s, i) => (
                <button key={s} type="button" role="tab" aria-selected={step === i} onClick={() => setStep(i)}
                  className={cx("flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[9px] px-1 text-xs transition-colors max-[379px]:flex-col max-[379px]:gap-0.5 max-[379px]:py-1.5 xl:min-h-0 xl:py-[7px]", step === i ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>
                  <span className={cx("grid h-4 w-4 place-items-center rounded-full text-[9px] font-bold transition-colors", i < step ? "bg-ok text-white" : i === step ? "bg-ink text-white" : "bg-line text-muted")}>{i < step ? "✓" : i + 1}</span>{s}
                </button>
              ))}
            </div>
            <div key={step} className="rk-up xl:min-h-[300px] xl:flex-1">{panels[step]}</div>
            <button type="button" onClick={(e) => { setSheet(true); spring(e.currentTarget); }} className="hidden rounded-xl bg-accent py-[13px] text-sm font-semibold text-white hover:brightness-95 xl:mt-auto xl:block">Send it</button>
          </div>
          <div className="relative flex flex-1 flex-col items-center justify-center gap-4 bg-[#F2F4F7] p-4 sm:p-6 xl:p-10">
            {paper}
            <button type="button" onClick={(e) => { setSheet(true); spring(e.currentTarget); }} className={cx("min-h-12 w-full rounded-xl bg-accent text-sm font-semibold text-white xl:hidden", sheet && "hidden")}>Send it</button>
            {sheet && (
              <div className="rk-up w-full rounded-[18px] bg-surface p-4 shadow-[0_14px_36px_rgba(20,19,15,0.16)] xl:absolute xl:bottom-6 xl:right-6 xl:w-[330px]">
                <div className="flex items-center"><p className="font-display text-[15px] font-bold">Send invoice INV-0012</p><button type="button" aria-label="Close" onClick={() => { setSheet(false); setSent(null); }} className="ml-auto grid h-11 w-11 place-items-center rounded-lg hover:bg-app xl:h-auto xl:w-auto xl:p-1"><X size={15} /></button></div>
                {sendTiles("mt-3")}
              </div>
            )}
          </div>
        </div>
      </Reveal>

      {/* three cards */}
      <Reveal className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
        <div className="flex flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-[18px] xl:rounded-[22px] xl:p-6">
          <p className="text-base font-semibold xl:text-lg">Payment methods</p>
          <p className="text-[13px] leading-[19px] text-muted xl:text-sm xl:leading-[21px]">Your invoice lists how to pay you. Add your mobile money and bank details once, then switch them on per invoice.</p>
          {METHODS.map((m) => (
            <div key={m.key} className="flex items-center gap-2.5 rounded-xl bg-app px-3 py-2.5">
              {m.mark(26)}<span><span className="block text-[11px] text-muted">{m.name}</span><span className="block text-[13px] font-semibold">{m.detail}</span></span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-[18px] xl:rounded-[22px] xl:p-6">
          <p className="text-base font-semibold xl:text-lg">“I have paid this”</p>
          <p className="text-[13px] leading-[19px] text-muted xl:text-sm xl:leading-[21px]">Your client tells you they’ve paid with one tap. You check, then mark the invoice paid.</p>
          <div className="flex items-start gap-2.5 rounded-[14px] bg-ok-soft p-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ok text-white"><Check size={14} strokeWidth={3} /></span>
            <div className="flex flex-col gap-[3px]">
              <p className="text-[13px] font-semibold">Kwame Studios says they’ve paid</p>
              <p className="text-[11px] text-ok-ink">INV-0012 · GH₵1,800</p>
              {paid
                ? <span className="rk-pop mt-1.5 inline-flex h-11 w-fit items-center rounded-full bg-surface px-3 text-[11px] font-semibold leading-none text-ok-ink xl:h-[26px] xl:px-2.5">Paid ✓</span>
                : waiting
                ? <button type="button" onClick={() => setWaiting(false)} className="rk-pop hit mt-1.5 inline-flex h-11 w-fit items-center rounded-full bg-surface px-3 text-[11px] font-semibold leading-none text-ok-ink xl:h-[26px] xl:px-2.5">Waiting for the money · Undo</button>
                : <div className="mt-1.5 flex items-center gap-1.5"><button type="button" onClick={(e) => { setPaid(true); spring(e.currentTarget); }} className="hit inline-flex h-11 items-center justify-center rounded-full bg-ok px-3.5 text-[11px] font-semibold leading-none text-white xl:h-[26px] xl:px-2.5">Mark as paid</button><button type="button" onClick={() => setWaiting(true)} className="hit inline-flex h-11 items-center justify-center rounded-full bg-surface px-3 text-[11px] font-semibold leading-none text-ok-ink xl:h-[26px] xl:px-2.5">Not yet</button></div>}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-[18px] xl:rounded-[22px] xl:p-6">
          <p className="text-base font-semibold xl:text-lg">Friendly reminders</p>
          <p className="text-[13px] leading-[19px] text-muted xl:text-sm xl:leading-[21px]">One tap writes a polite WhatsApp or email about a late invoice.<span className="hidden xl:inline"> No awkward chasing.</span></p>
          <div className="hidden flex-col gap-1.5 rounded-[14px] bg-[#DCF8C6] px-3.5 py-3 xl:flex">
            <p className="text-xs leading-[17px]">Hi Zenith Media, a friendly reminder about invoice INV-0011 for GH₵600. You can see it here: rinkbio.com/i/zuribloom-0011</p>
            <p className="text-right text-[10px] text-[#4F7A58]">10:24 ✓✓</p>
          </div>
        </div>
      </Reveal>

      {/* tracked totals */}
      <Reveal>
        <div className="grid grid-cols-2 gap-3 rounded-[20px] bg-ink p-[18px] xl:flex xl:items-center xl:gap-0 xl:rounded-3xl xl:px-8 xl:py-7">
          <div className="hidden w-[260px] shrink-0 flex-col gap-1.5 xl:flex">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF8A6B]">Every invoice, at a glance</p>
            <p className="w-[240px] text-[15px] leading-[22px] text-white">Rink keeps a running total of what you’ve invoiced and marked paid.</p>
          </div>
          {([["Paid this month", 4250, "+18% vs last month", "#7CE3A9", "+18%"], ["Waiting to be paid", 2100, "3 invoices out", "#A4A7AE", "3 out"], ["Overdue", 600, "1 invoice · 4 days late", "#FF8A6B", "4 days late"], ["Paid all time", 38900, "since June 2026", "#A4A7AE", "since June"]] as const).map(([l, v, note, col, short]) => (
            <div key={l} className="flex flex-col gap-0.5 xl:flex-1 xl:gap-1 xl:border-l xl:border-[#33312C] xl:pl-6">
              <span className="text-[11px] font-medium text-[#A4A7AE] xl:text-xs">{l === "Waiting to be paid" ? <><span className="xl:hidden">Waiting</span><span className="hidden xl:inline">{l}</span></> : l === "Paid all time" ? <><span className="xl:hidden">All time</span><span className="hidden xl:inline">{l}</span></> : l}</span>
              <CountUp value={v} format={(n) => `GH₵${n.toLocaleString("en-US")}`} className={cx("font-display text-[22px] font-bold tracking-[-0.01em] xl:text-[30px]", l === "Overdue" ? "text-[#FF8A6B]" : "text-white")} />
              <span className="text-[11px]" style={{ color: col }}><span className="xl:hidden">{short}</span><span className="hidden xl:inline">{note}</span></span>
            </div>
          ))}
        </div>
      </Reveal>
      <Link href="/signup" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white xl:hidden">Create your first invoice <ArrowRight size={15} /></Link>
    </section>
  );
}
