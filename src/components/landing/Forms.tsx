"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, ChevronDown, ClipboardList, Clock, Copy, Plus, Star, X } from "lucide-react";
import { TYPE_ICON } from "@/components/forms/ui";
import { Reveal, spring } from "@/components/landing/motion";
import { Eyebrow } from "@/components/landing/parts";
import type { QType } from "@/lib/forms";
import { cx } from "@/lib/utils";

/**
 * Forms (Figma L1 "Forms", L2 "Forms", and the yellow note beside it). Forms for gathering anything (contact me,
 * pre-orders, booking requests, sign-ups, feedback), not only bookings. The builder is live: pick a start,
 * switch "must answer", remove or add questions, and the form on the right follows. "Send a test answer"
 * drops a new answer into the Answers card. Nothing here is saved.
 */
type Q = { id: number; type: QType; label: string; req: boolean; options?: string[] };
type Answer = { id: number; name: string; color: string; line: string; at: string };
type Start = { key: string; chip: string; title: string; line: string; total: number; qs: Omit<Q, "id">[]; answers: Omit<Answer, "id">[]; more: { name: string; line: string }[] };

const STARTS: Start[] = [
  {
    key: "contact", chip: "Contact me", title: "Contact me", line: "Tell me what you need and I’ll reply within a day.", total: 4,
    qs: [
      { type: "short", label: "Your name", req: true }, { type: "email", label: "Your email", req: true }, { type: "phone", label: "Phone number", req: false },
      { type: "choice", label: "What is it about?", req: true, options: ["A project", "A collab", "Something else"] }, { type: "long", label: "Your message", req: true },
    ],
    answers: [
      { name: "Ama Boateng", color: "#1F9D6B", line: "A project · “Can you shoot our launch?”", at: "Just now" },
      { name: "Kofi Mensah", color: "#2563EB", line: "A collab · “Let’s make a video”", at: "1 h ago" },
      { name: "Esi Owusu", color: "#DB2777", line: "Something else · “Do you sell prints?”", at: "Yesterday" },
    ],
    more: [{ name: "Yaw Darko", line: "A project · “Wedding in March”" }, { name: "Chidi Okafor", line: "A collab · “Podcast guest?”" }, { name: "Fatima Bello", line: "Something else · “Price list, please”" }],
  },
  {
    key: "preorder", chip: "Pre-order", title: "Pre-order", line: "Order now and I’ll confirm on WhatsApp.", total: 6,
    qs: [
      { type: "short", label: "Your name", req: true }, { type: "phone", label: "Phone number", req: true },
      { type: "dropdown", label: "What would you like?", req: true }, { type: "number", label: "How many?", req: true },
      { type: "date", label: "When do you need it?", req: false },
    ],
    answers: [
      { name: "Adwoa Mensah", color: "#C2410C", line: "2 × Chocolate cake · Sat 21 Dec", at: "Just now" },
      { name: "Tunde Bakare", color: "#2563EB", line: "1 × Jollof tray · Fri 20 Dec", at: "3 h ago" },
      { name: "Serwaa Events", color: "#8B5CF6", line: "50 × Small chops · 28 Dec", at: "Yesterday" },
    ],
    more: [{ name: "Kojo Asante", line: "3 × Meat pies · Sun 22 Dec" }, { name: "Ngozi Eze", line: "1 × Birthday cake · 23 Dec" }, { name: "Abena Owusu", line: "2 × Jollof tray · 24 Dec" }],
  },
  {
    key: "booking", chip: "Booking request", title: "Request a booking", line: "Ask for a day and I’ll confirm on WhatsApp.", total: 9,
    qs: [
      { type: "short", label: "Your name", req: true }, { type: "phone", label: "Phone number", req: true },
      { type: "choice", label: "What do you need?", req: true, options: ["A call", "A session", "A quote"] },
      { type: "date", label: "Day you prefer", req: true }, { type: "time", label: "Time you prefer", req: false },
    ],
    answers: [
      { name: "Efua Quaye", color: "#0891B2", line: "A session · Sat 14 Dec · 10:00", at: "Just now" },
      { name: "Kemi Adebayo", color: "#DB2777", line: "A call · Fri 13 Dec", at: "20 min ago" },
      { name: "Nii Armah", color: "#0F766E", line: "A quote · Mon 16 Dec", at: "2 h ago" },
    ],
    more: [{ name: "Zainab Musa", line: "A session · Tue 17 Dec · 14:00" }, { name: "Kwesi Appiah", line: "A call · Wed 18 Dec" }, { name: "Ada Obi", line: "A quote · Thu 19 Dec" }],
  },
  {
    key: "feedback", chip: "Feedback", title: "Tell us what you think", line: "It takes a minute. Thank you!", total: 9,
    qs: [
      { type: "rating", label: "How was it?", req: true }, { type: "yesno", label: "Would you recommend it to a friend?", req: false },
      { type: "ticks", label: "What did you like?", req: false, options: ["The price", "The quality", "The speed"] }, { type: "long", label: "Anything we can do better?", req: false },
    ],
    answers: [
      { name: "Tobi Adeyemi", color: "#C2410C", line: "★★★★★ · “Loved it”", at: "Just now" },
      { name: "Akosua Frimpong", color: "#1F9D6B", line: "★★★★☆ · “Quick and friendly”", at: "1 h ago" },
      { name: "Emeka Nwosu", color: "#2563EB", line: "★★★★★ · “Will come back”", at: "Yesterday" },
    ],
    more: [{ name: "Mariam Sule", line: "★★★★★ · “The best in town”" }, { name: "Kofi Boakye", line: "★★★★☆ · “Great prices”" }, { name: "Ifeoma Uche", line: "★★★★★ · “So easy”" }],
  },
];
const DOTS = ["#2563EB", "#1F9D6B", "#DB2777", "#C2410C", "#0891B2", "#8B5CF6"];
const ADDABLE: { type: QType; label: string; q: string; options?: string[] }[] = [
  { type: "short", label: "Short answer", q: "New question" }, { type: "email", label: "Email", q: "Your email" },
  { type: "phone", label: "Phone number", q: "Phone number" }, { type: "choice", label: "Multiple choice", q: "Pick one", options: ["Option one", "Option two"] },
  { type: "date", label: "Date", q: "Pick a day" }, { type: "rating", label: "Rating", q: "How was it?" },
];
const MAX_Q = 8;
let uid = 100;
const withIds = <T,>(xs: T[]) => xs.map((x) => ({ ...x, id: ++uid }));

export function Forms() {
  const [startKey, setStartKey] = useState("contact");
  const start = STARTS.find((s) => s.key === startKey)!;
  const [qs, setQs] = useState<Q[]>(() => withIds(STARTS[0].qs));
  const [answers, setAnswers] = useState<Answer[]>(() => withIds(STARTS[0].answers));
  const [total, setTotal] = useState(STARTS[0].total);
  const [fresh, setFresh] = useState(1);
  const [sent, setSent] = useState(0);
  const [picking, setPicking] = useState(false);
  const [flash, setFlash] = useState<number | null>(null);

  // what was changed under each start, so going to another start and back never loses the questions someone added
  const kept = useRef<Record<string, { qs: Q[]; answers: Answer[]; total: number; fresh: number; sent: number }>>({});
  const pick = (s: Start) => {
    if (s.key === startKey) { setPicking(false); return; }
    kept.current[startKey] = { qs, answers, total, fresh, sent };
    const back = kept.current[s.key];
    setStartKey(s.key);
    setQs(back ? back.qs : withIds(s.qs)); setAnswers(back ? back.answers : withIds(s.answers)); setTotal(back ? back.total : s.total);
    setFresh(back ? back.fresh : 1); setSent(back ? back.sent : 0); setPicking(false); setFlash(null);
  };
  const toggle = (id: number) => setQs((xs) => xs.map((x) => (x.id === id ? { ...x, req: !x.req } : x)));
  const remove = (id: number) => setQs((xs) => (xs.length > 1 ? xs.filter((x) => x.id !== id) : xs));
  const addQ = (a: (typeof ADDABLE)[number]) => {
    const id = ++uid;
    setQs((xs) => [...xs, { id, type: a.type, label: a.q, req: false, options: a.options }]);
    setFlash(id); setPicking(false);
  };
  const sendTest = () => {
    const m = start.more[sent % start.more.length];
    const a: Answer = { id: ++uid, name: m.name, color: DOTS[(sent + 1) % DOTS.length], line: m.line, at: "Just now" };
    setAnswers((xs) => [a, ...xs.map((x) => (x.at === "Just now" ? { ...x, at: "1 min ago" } : x))].slice(0, 3));
    setTotal((n) => n + 1); setFresh((n) => n + 1); setSent((n) => n + 1);
  };

  const label = "text-xs font-semibold leading-[15px] text-muted";
  const box = "flex items-center gap-1.5 rounded-[9px] border border-line px-2.5 text-[11px] text-[#A4A7AE]";

  const field = (q: Q) => {
    const opts = q.options ?? [];
    switch (q.type) {
      case "choice": case "ticks":
        return <div className="flex gap-1.5">{opts.map((o) => <span key={o} className="flex-1 truncate rounded-[9px] border border-line px-1 py-2 text-center text-[11px] font-medium text-ink">{o}</span>)}</div>;
      case "yesno":
        return <div className="flex gap-1.5">{["Yes", "No"].map((o) => <span key={o} className="flex-1 rounded-[9px] border border-line py-2 text-center text-[11px] font-medium text-ink">{o}</span>)}</div>;
      case "rating":
        return <div className="flex gap-1.5 text-[#D5D7DA]">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={20} strokeWidth={1.6} />)}</div>;
      case "long":
        return <div className={cx(box, "h-[52px] items-start pt-[9px]")}>Your answer</div>;
      case "date":
        return <div className={cx(box, "h-8")}><Calendar size={13} className="text-muted" />Pick a day</div>;
      case "time":
        return <div className={cx(box, "h-8")}><Clock size={13} className="text-muted" />Pick a time</div>;
      case "dropdown":
        return <div className={cx(box, "h-8")}>Choose one<ChevronDown size={13} className="ml-auto text-muted" /></div>;
      default:
        return <div className={cx(box, "h-8")}>{q.type === "phone" ? "+233  24 123 4567" : q.type === "email" ? "name@example.com" : q.type === "number" ? "0" : "Your answer"}</div>;
    }
  };

  const paper = (
    <div className="relative flex h-[420px] flex-col overflow-hidden rounded-[18px] bg-surface shadow-[0_14px_36px_rgba(20,19,15,0.12)] xl:absolute xl:bottom-8 xl:top-8 xl:h-auto xl:w-[340px] xl:left-14">
      <div className="h-11 shrink-0 bg-gradient-to-r from-[#FF8A6B] to-[#FFD3C4]" />
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex flex-col gap-3 px-5 pb-5 pt-[18px]">
          <div className="flex items-center gap-1.5">
            <span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-accent font-display text-[9px] font-bold text-white">Z</span>
            <span className="text-[11px] font-semibold">Zuri Bloom</span>
          </div>
          <div key={startKey} className="rk-pop flex flex-col gap-1">
            <p className="font-display text-[22px] font-bold leading-[26px]">{start.title}</p>
            <p className="text-xs leading-[17px] text-muted">{start.line}</p>
          </div>
          {qs.map((q) => (
            <div key={q.id} className={cx("-mx-1.5 flex flex-col gap-[5px] rounded-lg px-1.5", flash === q.id && "rk-flash")}>
              <p className="text-xs font-semibold">{q.label}{q.req && <span className="text-accent"> *</span>}</p>
              {field(q)}
            </div>
          ))}
          <span className="rounded-[10px] bg-accent py-2.5 text-center text-[13px] font-semibold text-white">Send</span>
        </div>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-b from-white/0 to-white" />
    </div>
  );

  const inbox = (
    <div className="flex flex-col gap-2.5 rounded-[18px] border border-line bg-surface p-4 xl:absolute xl:bottom-6 xl:right-6 xl:w-[314px] xl:border-0 xl:shadow-[0_14px_36px_rgba(20,19,15,0.16)]">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-display text-[15px] font-bold leading-[19px]">Answers</p>
          <p className="mt-0.5 truncate text-[11px] leading-[13px] text-muted">{start.title} · {total} answers</p>
        </div>
        <span key={fresh} className="rk-pop rounded-full bg-accent-soft px-[9px] py-1 text-[11px] font-semibold text-accent">{fresh} new</span>
      </div>
      <div aria-live="polite" className="flex flex-col gap-2.5">
        {answers.map((a) => {
          const isNew = a.at === "Just now";
          return (
            <div key={a.id} className={cx("flex items-center gap-2.5 rounded-[10px] px-2.5 py-[9px]", isNew && "rk-down bg-accent-soft")}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full font-display text-xs font-bold text-white" style={{ background: a.color }}>{a.name[0]}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold leading-[15px]">{a.name}</span>
                <span className="mt-px block truncate text-[11px] leading-[13px] text-muted">{a.line}</span>
              </span>
              <span className={cx("shrink-0 text-[10px]", isNew ? "font-semibold text-ink" : "font-medium text-muted")}>{a.at}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <section id="forms" className="mx-auto flex w-full max-w-[820px] xl:max-w-[1440px] flex-col gap-7 px-6 py-14 xl:gap-14 xl:px-[120px] xl:py-28">
      <Reveal className="flex flex-col gap-6 xl:flex-row xl:items-end">
        <div className="flex flex-col gap-3 xl:w-[760px] xl:gap-4">
          <Eyebrow>03 / Forms</Eyebrow>
          <h2 className="font-display text-[34px] font-bold leading-[37px] tracking-[-0.02em] xl:text-[52px] xl:leading-[56px]">Ask anything.<br />Get every answer.</h2>
          <p className="text-base leading-6 text-muted xl:w-[620px] xl:text-lg xl:leading-7">
            Make any form in minutes: contact me, pre-orders, booking requests, sign-ups, feedback.<span className="hidden xl:inline"> Share it anywhere and</span><span className="xl:hidden"> Every</span><span className="hidden xl:inline"> every</span> answer lands in one place.
          </p>
        </div>
        <Link href="/signup" className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white transition active:scale-[0.97] xl:ml-auto xl:inline-flex">Make your first form <ArrowRight size={15} /></Link>
      </Reveal>

      {/* the builder: side by side on a computer, stacked on a phone */}
      <Reveal>
        <div className="flex flex-col overflow-hidden rounded-[22px] border border-line bg-surface xl:flex-row xl:rounded-[28px]">
          <div className="flex w-full flex-col gap-4 p-4 xl:min-h-[552px] xl:w-[440px] xl:shrink-0 xl:gap-[18px] xl:p-7">
            <span className="w-fit rounded-full bg-ink px-2.5 py-[5px] text-[11px] font-semibold leading-[13px] text-white"><span className="xl:hidden">Try it · tap to change</span><span className="hidden xl:inline">Try it · change anything</span></span>
            <div className="flex flex-col gap-2">
              <p className={label}>Start from</p>
              <div className="flex flex-wrap gap-1.5">
                {STARTS.map((s) => (
                  <button key={s.key} type="button" aria-pressed={startKey === s.key} onClick={(e) => { pick(s); spring(e.currentTarget); }}
                    className={cx("rounded-full px-3 py-[11px] text-xs font-semibold leading-[15px] xl:py-2", startKey === s.key ? "bg-ink text-white" : "border border-line bg-surface hover:bg-app")}>{s.chip}</button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center"><p className={label}>Questions</p><span className="ml-auto text-[11px] font-medium leading-[13px] text-muted">Must answer</span></div>
              {qs.map((q) => {
                const Icon = TYPE_ICON[q.type];
                return (
                  <div key={q.id} className={cx("flex items-center gap-2.5 rounded-[10px] bg-app px-2 py-2.5 xl:py-2", flash === q.id && "rk-pop")}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-surface text-muted"><Icon size={14} /></span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{q.label}</span>
                    <button type="button" role="switch" aria-checked={q.req} aria-label={`${q.label}: must answer`} onClick={() => toggle(q.id)}
                      className={cx("relative h-5 w-[34px] shrink-0 rounded-full transition-colors before:absolute before:-inset-3 before:content-['']", q.req ? "bg-ok" : "bg-line")}>
                      <i className={cx("absolute top-0.5 block h-4 w-4 rounded-full bg-white shadow-sm transition-all", q.req ? "left-4" : "left-0.5")} />
                    </button>
                    <button type="button" aria-label={`Remove ${q.label}`} onClick={() => remove(q.id)} disabled={qs.length < 2}
                      className="relative grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted before:absolute before:-inset-2.5 before:content-[''] hover:text-danger disabled:opacity-30"><X size={14} /></button>
                  </div>
                );
              })}
            </div>
            {picking ? (
              <div className="rk-down flex flex-col gap-2 rounded-xl border border-line p-2.5">
                <div className="flex items-center"><p className={label}>Pick a type</p>
                  <button type="button" aria-label="Close" onClick={() => setPicking(false)} className="relative ml-auto grid h-6 w-6 place-items-center rounded-md text-muted before:absolute before:-inset-2.5 before:content-[''] hover:text-ink"><X size={14} /></button></div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {ADDABLE.map((a) => {
                    const Icon = TYPE_ICON[a.type];
                    return <button key={a.type} type="button" onClick={() => addQ(a)} className="flex min-h-11 items-center gap-1.5 rounded-lg bg-app px-2.5 text-xs font-medium hover:bg-subtle xl:min-h-9"><Icon size={13} className="shrink-0 text-muted" />{a.label}</button>;
                  })}
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setPicking(true)} disabled={qs.length >= MAX_Q}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-line text-xs font-semibold leading-[15px] hover:bg-app disabled:opacity-40 xl:min-h-0 xl:py-2.5">
                <Plus size={14} />{qs.length >= MAX_Q ? "That’s plenty for a demo" : "Add a question"}
              </button>
            )}
            <button type="button" onClick={(e) => { sendTest(); spring(e.currentTarget); }} className="hidden rounded-xl bg-accent py-[13px] text-sm font-semibold leading-[17px] text-white hover:brightness-95 xl:mt-auto xl:block">Send a test answer</button>
          </div>
          <div className="relative flex flex-1 flex-col gap-3 bg-[#F2F4F7] p-4 xl:block xl:p-0">
            {paper}
            <button type="button" onClick={(e) => { sendTest(); spring(e.currentTarget); }} className="min-h-12 w-full rounded-xl bg-accent text-sm font-semibold text-white xl:hidden">Send a test answer</button>
            {inbox}
          </div>
        </div>
      </Reveal>

      {/* three cards */}
      <Reveal className="grid grid-cols-1 gap-7 xl:grid-cols-3 xl:items-start xl:gap-6">
        <div className="flex flex-col gap-3.5 rounded-[18px] bg-app p-[18px] xl:rounded-[22px] xl:p-6">
          <p className="text-base font-semibold leading-[19px] xl:text-lg xl:leading-[22px]">13 kinds of question</p>
          <p className="text-[13px] leading-[19px] text-muted xl:text-sm xl:leading-[21px]">From a short answer to stars, dates and file uploads. Mark the ones people must answer.</p>
          <div className="flex flex-wrap gap-1.5">
            {([["short", "Short answer"], ["email", "Email"], ["phone", "Phone number"], ["choice", "Multiple choice"], ["ticks", "Tick boxes"], ["rating", "Rating"], ["date", "Date"], ["file", "File upload"]] as [QType, string][]).map(([t, l]) => {
              const Icon = TYPE_ICON[t];
              return <span key={t} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-1.5 pl-2 pr-2.5 text-xs font-medium leading-[15px]"><Icon size={13} className="text-muted" />{l}</span>;
            })}
            <span className="inline-flex items-center rounded-full bg-subtle px-2.5 py-[7px] text-xs font-medium leading-[15px] text-muted">+5 more</span>
          </div>
        </div>
        <div className="flex flex-col gap-3.5 rounded-[18px] bg-app p-[18px] xl:rounded-[22px] xl:p-6">
          <p className="text-base font-semibold leading-[19px] xl:text-lg xl:leading-[22px]">Answers, added up</p>
          <p className="text-[13px] leading-[19px] text-muted xl:text-sm xl:leading-[21px]">Read them one by one, or see every answer counted for you.</p>
          <div className="flex flex-col gap-2.5 rounded-[14px] bg-surface px-4 pb-4 pt-3.5">
            <div className="flex items-center leading-[15px]"><p className="text-xs font-semibold leading-[15px]">What is it about?</p><span className="ml-auto text-[11px] leading-[13px] text-muted">23 answers</span></div>
            {([["A project", 12], ["A collab", 7], ["Something else", 4]] as const).map(([l, n], i) => (
              <div key={l} className="flex flex-col gap-[5px]">
                <div className="flex text-xs leading-[15px]"><span className="font-medium">{l}</span><span className="ml-auto font-semibold">{n}</span></div>
                <div className="h-2 rounded-full bg-subtle"><div className={cx("h-2 rounded-full", i === 0 ? "bg-accent" : "bg-[#FFC7B8]")} style={{ width: `${(n / 12) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3.5 rounded-[18px] bg-app p-[18px] xl:rounded-[22px] xl:p-6">
          <p className="text-base font-semibold leading-[19px] xl:text-lg xl:leading-[22px]">On your page, or anywhere</p>
          <p className="text-[13px] leading-[19px] text-muted xl:text-sm xl:leading-[21px]">Add it to your page as a card, or send the link on WhatsApp or as a QR code.</p>
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3.5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><ClipboardList size={18} /></span>
              <span><span className="block font-display text-[15px] font-bold">Contact me</span><span className="block text-xs text-muted">I reply within a day</span></span>
            </div>
            <span className="rounded-[10px] bg-ink py-2.5 text-center text-xs font-semibold text-white">Open the form</span>
          </div>
          <div className="flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-[9px] text-xs font-medium leading-[15px]">
            <span className="flex-1 truncate">rinkbio.com/f/contact-zuri</span><Copy size={14} aria-hidden className="text-muted" />
          </div>
        </div>
      </Reveal>
      <Link href="/signup" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white xl:hidden">Make your first form <ArrowRight size={15} /></Link>
    </section>
  );
}
