"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Calendar, Check, ChevronDown, ChevronUp, Copy, Download, ImageIcon, Inbox, List, Lock, Mail, MailOpen, Search, Star, Trash2 } from "lucide-react";
import { bulkResponses, countResponses, deleteResponses, markResponses } from "@/app/dashboard/forms/actions";
import { TYPE_ICON } from "@/components/forms/ui";
import { lastAnswerLabel, sentLabel } from "@/lib/form-labels";
import { dayIn, isEmpty, QTYPE_LABEL, webLink, shownAnswer, SUMMARY_PERIODS, summaryFor, type Answer, type FileAnswer, type FormRow, type Question, type ResponseRow, type SummaryPeriod } from "@/lib/forms";
import { linkify } from "@/lib/linkify";
import { cx, plural, revealOnOpen } from "@/lib/utils";
import { copyOrThrow } from "@/lib/copy";
import { useModal } from "@/components/useModal";

const card = "rounded-2xl border border-line bg-surface";
const AVATARS = ["#8A5CF6", "#FF5A36", "#1F9D6B", "#2563EB", "#C9261A", "#D97F14"];
const colourFor = (s: string) => AVATARS[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATARS.length];
const isFile = (a: Answer | undefined): a is FileAnswer => Boolean(a) && typeof a === "object" && !Array.isArray(a);
const bytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export interface ResponsesProps {
  form: FormRow;
  rows: ResponseRow[];
  view: "inbox" | "summary";
  base: string;
  /** the plan includes the CSV download */
  csv: boolean;
  /** the owner's time zone, for the dates */
  tz?: string;
  demo?: boolean;
}

/** Who sent an answer: the first filled-in short answer (a name), or "Someone". */
function who(form: FormRow, r: ResponseRow) {
  const q = form.questions.find((x) => x.type === "short" && !isEmpty(r.answers[x.id])) ?? form.questions.find((x) => !isEmpty(r.answers[x.id]) && x.type !== "file");
  return q ? shownAnswer(q, r.answers[q.id]) || "Someone" : "Someone";
}
/** The line under a name in the list: the first two things they chose or wrote (not their contact details). */
function gist(form: FormRow, r: ResponseRow) {
  const named = form.questions.find((x) => x.type === "short" && !isEmpty(r.answers[x.id]));
  return form.questions
    .filter((x) => x !== named && !isEmpty(r.answers[x.id]) && ["choice", "dropdown", "yesno", "date", "time", "number"].includes(x.type))
    .slice(0, 2).map((x) => shownAnswer(x, r.answers[x.id]).replace(/^(\w{3}) \d{1,2} /, "$1 "))
    .concat(!named ? [] : [])
    .join(" · ") || contact(form, r);
}
/** A waitlist answer has only a name and a way to reach them: show the email or phone instead of "No other answers". */
function contact(form: FormRow, r: ResponseRow) {
  const q = form.questions.find((x) => x.type === "email" && !isEmpty(r.answers[x.id])) ?? form.questions.find((x) => x.type === "phone" && !isEmpty(r.answers[x.id]));
  return q ? String(r.answers[q.id]) : "";
}
/** sends ids to the server 500 at a time (what one call takes) */
async function inChunks(ids: string[], run: (part: string[]) => Promise<{ ok: boolean; error?: string }>) {
  for (let i = 0; i < ids.length; i += 500) {
    const r = await run(ids.slice(i, i + 500));
    if (!r.ok) return r;
  }
  return { ok: true };
}

const dateLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A small button in the style of the whole app (Figma: white, thin line, 11px corners). */
const line = "hit inline-flex h-9 items-center whitespace-nowrap justify-center gap-[7px] rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app";

export function CsvButton({ csv, href, demo, billing, className }: { csv: boolean; href: string; demo?: boolean; billing: string; className?: string }) {
  return csv
    ? <a href={demo ? "#" : href} aria-label="Download CSV" className={cx(line, className)}><Download size={16} /> <span><span className="max-[339px]:hidden">Download </span>CSV</span></a>
    : <Link href={billing} aria-label="Download CSV (on Starter)" className={cx(line, className)}><span><span className="max-[339px]:hidden">Download </span>CSV</span> <Lock size={14} /></Link>;
}

/** The answers (Figma G11 inbox, G11b picking several, G11c none yet, G12 summary): an inbox with one answer open, or charts. */
export function ResponsesView(p: ResponsesProps) {
  return p.view === "summary" ? <SummaryView {...p} /> : <InboxView {...p} />;
}

/** One strip above both views, so the Answers / Summary switch never moves when you change tabs. */
const tabBand = (here: string, view: "inbox" | "summary", hideOnPhone?: boolean) => (
  <div className={cx("border-b border-line bg-surface px-4 py-3 md:px-7", hideOnPhone ? "hidden lg:block" : "block")}>
    <div className="max-w-[360px]">{subTabs(here, view, true)}</div>
  </div>
);
const subTabs = (here: string, view: "inbox" | "summary", full?: boolean) => (
  <div role="tablist" className={cx("flex gap-0.5 rounded-xl bg-subtle p-1", full ? "w-full" : "w-fit")}>
    {([["inbox", "Answers"], ["summary", "Summary"]] as const).map(([k, label]) => (
      <Link key={k} role="tab" aria-selected={view === k} href={k === "inbox" ? here : `${here}?view=summary`}
        className={cx("flex h-8 items-center justify-center rounded-[9px] px-4 text-[13px]", full && "flex-1", view === k ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>{label}</Link>
    ))}
  </div>
);

// ───────────────────────── inbox
function InboxView({ form, rows: initial, demo, base, csv, view, tz = "UTC" }: ResponsesProps) {
  const here = `${base}/${form.id}/responses`;
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  // new answers from the server (after a refresh) replace the list, so it never goes stale on a busy day
  useEffect(() => { setRows(initial); }, [initial]);
  // coming back to this window: look for answers that arrived while it was in the background
  useEffect(() => {
    if (demo) return;
    const back = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [demo, router]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const askBox = useRef<HTMLDivElement>(null);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "new" | "done">("all");
  const [shown, setShown] = useState(8);
  const [copied, setCopied] = useState(false);
  // the open answer, the filter and the search live in the address, so a refresh or Back keeps them
  const [fromUrl, setFromUrl] = useState(false);
  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    const f = u.get("f");
    if (f === "new" || f === "done") setFilter(f);
    if (u.get("q")) setQ(u.get("q") ?? "");
    if (u.get("a")) { setOpenId(u.get("a")); if (!window.matchMedia("(min-width: 1024px)").matches) setMobileOpen(true); }
    setFromUrl(true);
  }, []);
  useEffect(() => {
    if (!fromUrl) return;
    const u = new URLSearchParams(window.location.search);
    const put = (k: string, v: string | null) => { if (v) u.set(k, v); else u.delete(k); };
    put("f", filter === "all" ? null : filter);
    put("q", q.trim() ? q : null);
    put("a", openId && (mobileOpen || window.matchMedia("(min-width: 1024px)").matches) ? openId : null);
    const qs = u.toString();
    const next = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", next);
  }, [fromUrl, filter, q, openId, mobileOpen]);
  // the inbox holds the newest 2,000; past that, the real totals come from the server
  const [totals, setTotals] = useState<{ total: number; unread: number } | null>(null);
  useEffect(() => {
    if (demo || initial.length < 2000) { setTotals(null); return; }
    let live = true;
    countResponses(form.id).then((r) => { if (live && r.ok) setTotals({ total: r.total, unread: r.unread }); }).catch(() => {});
    return () => { live = false; };
  }, [demo, form.id, initial.length]);
  const [, start] = useTransition();
  const billing = demo ? "/demo/dash/settings?tab=billing" : "/dashboard/settings?tab=billing";

  const isNew = (r: ResponseRow) => !r.read_at;
  const count = { all: rows.length, new: rows.filter(isNew).length, done: rows.filter((r) => !isNew(r)).length };
  // search looks at what the owner SEES (dates, "3 out of 5", phones written any way) as well as what was stored
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    const plain = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[,;]+/g, " ").replace(/\s+/g, " ");
    const hay = (r: ResponseRow) => form.questions.map((x) => {
      const a = r.answers[x.id];
      if (a === undefined) return "";
      if (isFile(a)) return a.name;
      const raw = Array.isArray(a) ? a.join(" ") : String(a);
      let seen = "";
      try { seen = shownAnswer(x, a as Answer); } catch { /* show raw only */ }
      return `${raw} ${seen}`;
    }).join(" ");
    return rows.filter((r) => {
      if (!(filter === "all" || (filter === "new") === isNew(r))) return false;
      if (!needle) return true;
      const text = hay(r);
      if (plain(text).includes(plain(needle))) return true;
      // a phone typed as 0241234567 finds "+233 24 123 4567": compare the last digits only
      return digits.length >= 5 && text.replace(/\D/g, "").includes(digits.replace(/^0+/, ""));
    });
  }, [rows, filter, q, form.questions]);
  // the open answer is always one in the list as filtered, so the pane never shows "Answer 0 of N"
  useModal(ask, askBox, () => { setAsk(false); if (!picking) setPicked(new Set()); });
  useEffect(() => { if (!ask) return; const t = setTimeout(() => askBox.current?.querySelector<HTMLElement>("[data-dialog-title]")?.focus({ preventScroll: true }), 40); return () => clearTimeout(t); }, [ask]);
  const open = list.find((r) => r.id === openId) ?? list[0] ?? null;
  const at = open ? list.findIndex((r) => r.id === open.id) : -1;

  // every answer under this filter is picked, and there are more than the 2,000 loaded: the change goes to all of them on the server
  const beyond = totals && !q.trim() ? (filter === "all" ? totals.total : filter === "new" ? totals.unread : totals.total - totals.unread) : 0;
  const everyOne = beyond > list.length && list.length > 0 && picked.size === list.length;
  const setRead = (ids: string[], read: boolean, all = false) => {
    // the open answer is leaving the list (handled under New, or new under Handled): open the next one
    if (open && ids.includes(open.id) && filter !== "all") {
      const rest = list.filter((r) => !ids.includes(r.id));
      setOpenId((rest[at] ?? rest[at - 1] ?? null)?.id ?? null);
      if (!rest.length) setMobileOpen(false);
    } else if (open && read && ids.length === 1 && ids[0] === open.id && list[at + 1]) {
      // handled one answer under All: on to the next, like an inbox
      setOpenId(list[at + 1].id);
    }
    const set = new Set(ids);
    setRows((rs) => rs.map((r) => (set.has(r.id) ? { ...r, read_at: read ? r.read_at ?? new Date().toISOString() : null } : r)));
    // refresh after saving, so the "Answers" count in the top bar and the sidebar goes down too
    if (!demo) start(async () => {
      const r = all ? await bulkResponses(form.id, read ? "done" : "new", filter) : await inChunks(ids, (part) => markResponses(part, read));
      if (!r.ok) setErr(r.error ?? "Couldn’t save that. Check your connection and try again."); else { setErr(""); router.refresh(); }
    });
  };
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const remove = () => {
    const ids = [...picked];
    setRows((rs) => rs.filter((r) => !picked.has(r.id)));
    if (openId && picked.has(openId)) setOpenId(null);
    const all = everyOne;
    setPicked(new Set()); setPicking(false); setAsk(false); setMobileOpen(false);
    if (!demo) start(async () => {
      const r = all ? await bulkResponses(form.id, "delete", filter) : await inChunks(ids, (part) => deleteResponses(part));
      if (!r.ok) setErr(r.error ?? "Couldn’t delete those. Check your connection and try again."); else { setErr(""); router.refresh(); }
    });
  };
  const go = (by: number) => { const n = list[at + by]; if (n) setOpenId(n.id); };

  if (initial.length === 0) {
    return (
      <div className="grid min-h-[calc(100dvh-64px)] place-items-center bg-subtle px-4 py-10">
        <section className="flex w-full max-w-[520px] flex-col items-center gap-3 rounded-[20px] border border-line bg-surface px-6 py-10 text-center md:px-12">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-accent-soft text-accent"><Inbox size={26} strokeWidth={1.8} /></span>
          <h2 className="font-display text-[22px] font-bold leading-7">No answers yet</h2>
          <p className="max-w-[400px] text-sm leading-[17px] text-muted">When someone sends your form, their answers show up here. Share the link or add the form to your page to get started.</p>
          <Link href={`${base}/${form.id}?tab=share`} className="hit mt-1 inline-flex h-[42px] items-center gap-[7px] rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95">Share your form</Link>
        </section>
      </div>
    );
  }

  const head = (
    <div className={cx("flex flex-col bg-surface lg:w-[380px] lg:shrink-0 lg:border-r lg:border-line xl:w-[500px]", mobileOpen ? "hidden lg:flex" : "flex")}>
      {picking && picked.size > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 px-4 pb-3 pt-4 md:px-[18px]">
          <span className="mr-auto text-[15px] font-semibold" aria-live="polite">{(everyOne ? beyond : picked.size).toLocaleString("en-GB")} picked</span>
          <button type="button" onClick={() => { setRead([...picked], true, everyOne); setPicked(new Set()); setPicking(false); }} className={line}><Check size={15} /> Mark handled</button>
          <button type="button" onClick={() => { setRead([...picked], false, everyOne); setPicked(new Set()); setPicking(false); }} className={line}><Mail size={15} /> Mark new</button>
          <button type="button" onClick={() => setAsk(true)} className="hit inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-danger px-3 text-[13px] font-semibold text-white"><Trash2 size={15} /> Delete</button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 px-4 pb-3 pt-[18px] md:px-[18px]">
          <h2 className="text-[15px] font-semibold">Answers</h2>
          <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold">{(totals?.total ?? rows.length).toLocaleString("en-GB")}</span>
          <span className="flex-1" />
          <CsvButton csv={csv} href={`${base}/${form.id}/export`} demo={demo} billing={billing} />
        </div>
      )}
      <div className="flex items-center gap-2 px-4 pb-3 md:px-[18px]">
        <label className="relative block min-w-0 flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPicked(new Set()); }} placeholder="Search answers" aria-label="Search answers" className="h-[34px] w-full rounded-full border border-line bg-surface pl-9 pr-3.5 text-[13px] placeholder:text-muted focus:border-ink" />
        </label>
        <button type="button" aria-pressed={picking} onClick={() => { setPicking((v) => !v); setPicked(new Set()); }} className={cx(line, picking && "border-ink bg-ink text-white hover:bg-ink")}>{picking ? "Cancel" : "Select"}</button>
      </div>
      {picking && (
        <div className="flex items-center gap-2 px-4 pb-3 md:px-[18px]">
          <button type="button" onClick={() => setPicked(new Set(list.map((r) => r.id)))} className={line}>Select all {(beyond > list.length ? beyond : list.length).toLocaleString("en-GB")}</button>
          {picked.size > 0 && <button type="button" onClick={() => setPicked(new Set())} className={line}>Clear</button>}
        </div>
      )}
      <div className="swipe-row gap-2 px-4 pb-3.5 md:px-[18px]">
        {([["all", "All"], ["new", "New"], ["done", "Handled"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => { setFilter(k); setShown(8); setPicked(new Set()); }}
            className={cx("hit inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px]", filter === k ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>
            <span className="font-semibold">{label}</span><span className={filter === k ? "text-white" : "text-muted"}>{count[k]}</span>
          </button>
        ))}
      </div>
      {totals && totals.total > rows.length && (
        <p role="status" className="border-t border-line bg-[#FFFAEB] px-4 py-2.5 text-[12.5px] leading-[17px] text-[#93370D] md:px-[18px]">
          Showing the newest {rows.length.toLocaleString("en-GB")} of {totals.total.toLocaleString("en-GB")}. Search and filters look at these; the CSV has every answer.
        </p>
      )}
      <ul className="border-t border-[#D5D7DA]">
        {list.slice(0, shown).map((r, i) => {
          const name = who(form, r);
          // on a phone nothing is "open" until a row is tapped, so the first row is not tinted as if it were picked
          const on = open?.id === r.id && (mobileOpen || (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches));
          const isPicked = picked.has(r.id);
          return (
            <li key={r.id} className={cx(i > 0 && "border-t border-line", (on || isPicked) && "bg-accent-soft md:bg-accent-soft")}>
              <button type="button" onClick={() => { if (picking) toggle(r.id); else { setOpenId(r.id); setMobileOpen(true); } }} aria-current={on ? "true" : undefined} aria-pressed={picking ? isPicked : undefined}
                className="flex h-[68px] w-full items-center gap-3 px-4 text-left md:px-[18px]">
                {picking
                  ? <span className={cx("grid h-5 w-5 shrink-0 place-items-center rounded-md border-2", isPicked ? "border-accent bg-accent text-white" : "border-[#D5D7DA] bg-surface")}>{isPicked && <Check size={13} strokeWidth={3} />}</span>
                  : <><i aria-hidden className={cx("block h-2 w-2 shrink-0 rounded-full", isNew(r) ? "bg-accent" : "bg-transparent")} />{isNew(r) && <span className="sr-only">New. </span>}</>}
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] font-bold text-white" style={{ background: colourFor(name) }}>{name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold leading-[17px]">{name}</span>
                  <span className="mt-0.5 block truncate text-[12.5px] leading-[15px] text-muted">{gist(form, r) || "No other answers"}</span>
                </span>
                <span className={cx("shrink-0 text-xs leading-[15px]", isNew(r) ? "font-medium" : "text-[#666C77]")}>{lastAnswerLabel(r.created_at, tz)}</span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="border-t border-line px-5 py-10 text-center text-sm text-muted">No answers match.</li>}
      </ul>
      <p className="bg-app px-4 py-3 text-xs leading-[15px] text-muted md:px-[18px]">
        Showing {Math.min(shown, list.length).toLocaleString("en-GB")} of {list.length.toLocaleString("en-GB")}
        {shown < list.length && <> · <button type="button" onClick={() => setShown((n) => n + 50)} className="hit font-medium text-ink underline-offset-2 hover:underline">Show 50 more</button>
          {" · "}<button type="button" onClick={() => setShown(list.length)} className="hit font-medium text-ink underline-offset-2 hover:underline">Show all</button></>}
      </p>
    </div>
  );

  const pane = open && (
    <div className={cx("min-w-0 flex-1 flex-col gap-3.5 bg-subtle px-4 pb-24 pt-3.5 lg:flex lg:px-7 lg:pb-7 lg:pt-[22px]", mobileOpen ? "flex" : "hidden")}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setMobileOpen(false)} aria-label="Back to the answers" className="hit grid h-9 w-9 place-items-center rounded-[10px] border border-line bg-surface lg:hidden"><ArrowLeft size={16} /></button>
        <span className="text-[13px] font-medium text-muted">Answer {at + 1} of {list.length}</span>
        <span className="flex-1" />
        <button type="button" aria-label="Previous answer" disabled={at <= 0} onClick={() => go(-1)} className="hit grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-line bg-surface hover:bg-app disabled:opacity-40"><ChevronUp size={16} /></button>
        <button type="button" aria-label="Next answer" disabled={at >= list.length - 1} onClick={() => go(1)} className="hit grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-line bg-surface hover:bg-app disabled:opacity-40"><ChevronDown size={16} /></button>
        <button type="button" disabled={!!open.read_at} onClick={() => setRead([open.id], true)} className="hit hidden h-[34px] items-center gap-[7px] rounded-[11px] bg-ink px-3.5 text-[13px] font-semibold text-white hover:brightness-110 whitespace-nowrap disabled:opacity-60 disabled:hover:brightness-100 lg:inline-flex"><Check size={16} /> {open.read_at ? "Handled ✓" : "Mark as handled"}</button>
        <button type="button" onClick={() => setRead([open.id], false)} className={cx(line.replace("inline-flex", "hidden"), "whitespace-nowrap lg:inline-flex")}><MailOpen size={16} /> Mark as new</button>
        <button type="button" aria-label="Delete this answer" onClick={() => { setPicked(new Set([open.id])); setAsk(true); }} className="hit grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-line bg-surface text-danger hover:bg-[#FEF3F2]"><Trash2 size={16} /></button>
      </div>
      <Detail form={form} r={open} demo={demo} tz={tz} copied={copied} onCopy={() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }} />
      {/* a phone: the two buttons that do not fit above sit in a bar at the bottom */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line bg-surface px-4 pb-[max(env(safe-area-inset-bottom),24px)] pt-3 md:left-[232px] lg:hidden">
        <button type="button" disabled={!!open.read_at} onClick={() => setRead([open.id], true)} className="hit inline-flex h-10 flex-1 items-center justify-center gap-[7px] rounded-[11px] bg-ink text-[13px] font-semibold text-white disabled:opacity-60"><Check size={16} /> {open.read_at ? "Handled ✓" : "Mark as handled"}</button>
        <button type="button" onClick={() => setRead([open.id], false)} className="hit inline-flex h-10 flex-1 items-center justify-center gap-[7px] rounded-[11px] border border-line bg-surface text-[13px] font-semibold"><MailOpen size={16} /> Mark as new</button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100dvh-112px)] flex-col md:min-h-[calc(100dvh-120px)] xl:min-h-[calc(100dvh-64px)]">
     {tabBand(here, view, mobileOpen)}
     <div className="flex flex-1 flex-col lg:flex-row">
      {err && <p role="alert" className="m-4 rounded-xl bg-[#FEF3F2] p-3 text-sm font-medium text-danger">{err}</p>}
      {head}
      {pane}
      {ask && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Delete answers">
          <button type="button" aria-label="Close" onClick={() => setAsk(false)} className="absolute inset-0 bg-ink/35" />
          <div ref={askBox} className="relative flex w-full max-w-[440px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3F2] text-danger"><Trash2 size={20} /></span>
            <div><h2 tabIndex={-1} data-dialog-title className="outline-none font-display text-[22px] font-bold">Delete {picked.size === 1 && !everyOne ? "this answer" : `${(everyOne ? beyond : picked.size).toLocaleString("en-GB")} answers`}?</h2>
              <p className="mt-1.5 text-sm text-muted">They are removed for good, with any files people attached. It can’t be undone.</p></div>
            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => { setAsk(false); if (!picking) setPicked(new Set()); }} className="inline-flex h-11 items-center rounded-[11px] border border-line px-5 text-sm font-semibold hover:bg-app">Keep</button>
              <button type="button" onClick={remove} className="inline-flex h-11 items-center rounded-[11px] bg-danger px-5 text-sm font-semibold text-white hover:brightness-95">Delete</button>
            </div>
          </div>
        </div>
      )}
     </div>
    </div>
  );
}

function Detail({ form, r, demo, tz, copied, onCopy }: { form: FormRow; r: ResponseRow; demo?: boolean; tz: string; copied: boolean; onCopy: () => void }) {
  const base = demo ? "/demo/dash/forms" : "/dashboard/forms";
  const name = who(form, r);
  const email = form.questions.find((x) => x.type === "email" && !isEmpty(r.answers[x.id]));
  const copy = async () => {
    const text = form.questions.filter((x) => !isEmpty(r.answers[x.id])).map((x) => `${x.label}: ${isFile(r.answers[x.id]) ? (r.answers[x.id] as FileAnswer).name : shownAnswer(x, r.answers[x.id])}`).join("\n");
    try { await copyOrThrow(text); onCopy(); } catch { /* blocked */ }
  };
  const copyOne = async (t: string) => { try { await copyOrThrow(t); } catch { /* blocked */ } };
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-3 border-b border-line px-6 pb-4 pt-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg font-bold text-white" style={{ background: colourFor(name) }}>{name.slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0">
          <p className="flex items-center gap-2"><span className="truncate font-display text-lg font-bold leading-[22px]">{name}</span>{!r.read_at && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">New</span>}</p>
          <p className="mt-0.5 text-[13px] leading-4 text-muted">Sent {sentLabel(r.created_at, tz)}</p>
        </div>
      </div>
      <dl className="px-6 py-1">
        {form.questions.map((q, i) => {
          const a = r.answers[q.id];
          const empty = isEmpty(a);
          return (
            <div key={q.id} className={cx("flex flex-col gap-1 py-3", i > 0 && "border-t border-line")}>
              <dt className="text-[13px] leading-4 text-muted">{q.label || "Untitled question"}</dt>
              <dd className="whitespace-pre-wrap break-words text-base leading-[18px] text-ink">
                {empty ? <span className="text-muted">No answer</span>
                  : isFile(a) ? (
                    <span className="mt-1 flex items-center gap-3 rounded-xl bg-app px-3 py-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent"><ImageIcon size={17} /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium leading-4">{a.name}</span><span className="block text-xs leading-[15px] text-muted">{bytes(a.size)}</span></span>
                      <a href={demo ? "#" : `${base}/${form.id}/file?r=${r.id}&q=${q.id}`} target="_blank" rel="noopener noreferrer" className={line}><Download size={16} /> Download</a>
                    </span>
                  ) : q.type === "email" ? (
                    <span className="flex items-center gap-2"><a href={`mailto:${encodeURIComponent(String(a))}`} className="hit font-medium text-accent hover:underline">{String(a)}</a>
                      <button type="button" aria-label="Copy the email" onClick={() => copyOne(String(a))} className="hit -m-2 p-2 text-[#666C77] hover:text-ink"><Copy size={14} /></button></span>
                  ) : q.type === "url" && webLink(String(a)) ? <a href={webLink(String(a)) as string} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all font-medium text-accent hover:underline">{String(a)}</a>
                  : q.type === "phone" ? <a href={`tel:${String(a).replace(/[^\d+]/g, "")}`} className="hit font-medium text-accent hover:underline">{String(a)}</a>
                  : q.type === "rating" ? (
                    <span className="flex items-center gap-2">
                      <span className="flex gap-0.5">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={18} strokeWidth={1.8} fill={Number(a) >= n ? "#D97F14" : "none"} color={Number(a) >= n ? "#D97F14" : "#D5D7DA"} />)}</span>
                      <span className="text-sm text-muted">{Number(a)} out of 5</span>
                    </span>
                  ) : shownAnswer(q, a)}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="flex items-center gap-2 border-t border-line px-6 pb-[18px] pt-4">
        {email && <a href={`mailto:${encodeURIComponent(String(r.answers[email.id]))}`} className="hit inline-flex h-[34px] items-center gap-[7px] rounded-[11px] bg-accent px-3.5 text-[13px] font-semibold text-white hover:brightness-95"><Mail size={16} /> Reply by email</a>}
        <button type="button" onClick={copy} className={line}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy answers"}</button>
      </div>
    </section>
  );
}

// ───────────────────────── summary
const BAR = ["#FF5A36", "#FF8E70", "#D97F14", "#FFC9B8"];

function Donut({ parts, total }: { parts: { label: string; count: number }[]; total: number }) {
  const R = 44, C = 2 * Math.PI * R;
  let off = 0;
  return (
    <svg viewBox="0 0 112 112" className="h-[104px] w-[104px] shrink-0 -rotate-90" role="img" aria-label="Share of each answer">
      <circle cx="56" cy="56" r={R} fill="none" stroke="#F2F4F7" strokeWidth="14" />
      {parts.map((p, i) => {
        const len = total ? (p.count / total) * C : 0;
        const el = <circle key={p.label} cx="56" cy="56" r={R} fill="none" stroke={BAR[i % BAR.length]} strokeWidth="14" strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-off} />;
        off += len;
        return el;
      })}
    </svg>
  );
}

function QCard({ q, title, sub, children, wide }: { q: Question; title: string; sub: string; children: React.ReactNode; wide?: boolean }) {
  const Icon = TYPE_ICON[q.type];
  return (
    <section className={cx(card, "mb-4 flex break-inside-avoid flex-col gap-3 px-[18px] pb-[18px] pt-4", wide && "")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1"><h3 className="text-[15px] font-semibold leading-[18px]">{title}</h3><p className="mt-0.5 text-[12.5px] leading-[15px] text-muted">{sub}</p></div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-subtle py-1 pl-2 pr-2.5 text-xs font-medium leading-[15px] text-muted"><Icon size={13} strokeWidth={1.8} />{QTYPE_LABEL[q.type]}</span>
      </div>
      {children}
    </section>
  );
}

/** The period button and its menu (Figma G12 "Button · Period dropdown", G12a open). */
function PeriodMenu({ period, onPick }: { period: SummaryPeriod; onPick: (p: SummaryPeriod) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const short = period === "all" ? "All time" : `${period} days`;
  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Period: ${short}`}
        className="hit inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface pl-3.5 pr-3 text-[13px] font-semibold hover:bg-app">
        <Calendar size={16} /> {short} <ChevronDown size={16} className={cx("transition", open && "rotate-180")} />
      </button>
      {open && (
        <div role="menu" ref={revealOnOpen} className="scroll-mb-5 absolute right-0 top-12 z-40 w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(20,19,15,0.14)]">
          {SUMMARY_PERIODS.map(([k, label]) => (
            <button key={k} type="button" role="menuitemradio" aria-checked={period === k} onClick={() => { onPick(k); setOpen(false); }}
              className={cx("flex min-h-11 w-full items-center gap-2 rounded-[10px] px-3 text-left text-[13px] hover:bg-app md:min-h-10", period === k ? "bg-app font-semibold" : "font-medium")}>
              <span className="flex-1">{label}</span>{period === k && <Check size={15} className="text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryView({ form, rows: allRows, view, base, csv, demo, tz = "UTC" }: ResponsesProps) {
  const here = `${base}/${form.id}/responses`;
  const billing = demo ? "/demo/dash/settings?tab=billing" : "/dashboard/settings?tab=billing";
  const [more, setMore] = useState<Record<string, boolean>>({});
  const [period, setPeriod] = useState<SummaryPeriod>("30");
  const today = dayIn(new Date().toISOString(), tz);
  // everything below follows the period, except "Waiting for you" and "Last answer"
  const sum = useMemo(() => summaryFor(allRows, period, today, tz), [allRows, period, today, tz]);
  const rows = sum.rows;
  const total = rows.length;
  const unread = allRows.filter((r) => !r.read_at).length;
  const days = sum.bars;
  const max = Math.max(1, ...days.map((d) => d.count));
  const periodWords = period === "all" ? "all time" : `last ${period} days`;
  const change = sum.before === null ? `since ${dateLabel(sum.from)}`
    : sum.before === 0 ? (total ? `No answers in the ${period} days before` : "None before either")
    : total > sum.before ? `${total - sum.before} more than the ${period} days before`
    : total < sum.before ? `${sum.before - total} fewer than the ${period} days before`
    : `same as the ${period} days before`;
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  // the weekday in the owner's time zone, like the other charts (not the browser's)
  const weekdayOf = (ts: string) => new Date(`${dayIn(ts, tz)}T12:00:00Z`).getUTCDay();
  const byDay = weekdays.map((n, i) => ({ n, c: rows.filter((r) => weekdayOf(r.created_at) === i).length }));
  const busiest = byDay.reduce((a, b) => (b.c > a.c ? b : a), byDay[0]);
  const rate = form.questions.find((x) => x.type === "rating");
  const rated = rate ? rows.map((r) => Number(r.answers[rate.id])).filter((n) => n >= 1 && n <= 5) : [];
  const avg = rated.length ? rated.reduce((s, n) => s + n, 0) / rated.length : 0;
  // how many answers have every question done (a question that does not apply counts as done)
  const full = rows.filter((r) => form.questions.every((x) => !isEmpty(r.answers[x.id]))).length;
  // the answer picked most often in the first pick-one question
  const pickQ = form.questions.find((x) => x.type === "choice" || x.type === "dropdown" || x.type === "yesno");
  const picks = pickQ ? rows.map((r) => shownAnswer(pickQ, r.answers[pickQ.id])).filter(Boolean) : [];
  const tally = new Map<string, number>();
  for (const x of picks) tally.set(x, (tally.get(x) ?? 0) + 1);
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n }))[0];
  const perDay = total / Math.max(1, days.length);
  const tile = (label: string, value: string, note: string, tone?: "ok") => (
    <div className="flex h-[112px] flex-col justify-between rounded-2xl border border-line bg-surface px-[18px] py-4 md:h-[128px] md:rounded-[20px] md:px-5 md:py-[18px]">
      <p className="text-[13px] text-muted">{label}</p>
      <div className="min-w-0"><p className={cx("truncate font-display font-bold leading-9 tracking-[-0.03em]", value.length > 9 ? "text-[20px]" : "text-[28px]")}>{value}</p><p className={cx("mt-0.5 line-clamp-2 text-xs", tone === "ok" ? "font-medium text-ok-ink" : "text-muted")}>{note}</p></div>
    </div>
  );
  const nameOf = (r: ResponseRow) => who(form, r);

  return (
    <div className="bg-subtle">
      {tabBand(here, view)}
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-10 pt-3.5 md:px-7 md:pt-[22px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
          <div className="min-w-0 flex-1"><h2 className="font-display text-xl font-bold leading-[26px]">Summary</h2><p className="text-[13px] leading-4 text-muted">{plural(total, "answer")} · {periodWords}{period !== "all" && allRows.length > total ? ` (${allRows.length.toLocaleString("en-GB")} in all, pick All time to see every one)` : ""}</p></div>
          {allRows.length > 0 && <PeriodMenu period={period} onPick={setPeriod} />}
          <span className="flex items-center gap-2">
            <span className="hidden md:contents"><button type="button" disabled title="Coming soon" className={cx(line, "h-[36px] opacity-100")}><List size={16} /> Google Sheets <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">Soon</span></button></span>
            <CsvButton csv={csv} href={`${base}/${form.id}/export`} demo={demo} billing={billing} className="h-[36px]" />
          </span>
        </div>
        {allRows.length === 0 ? <p className={cx(card, "px-6 py-12 text-center text-sm text-muted")}>The summary fills in when the first answer arrives.</p>
          : total === 0 ? <p className={cx(card, "px-6 py-12 text-center text-sm text-muted")}>No answers in the {periodWords}. Pick a longer period to see older ones.</p> : (
          <>
            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              {tile("Answers", String(total), change, sum.before !== null && total > sum.before ? "ok" : undefined)}
              {tile("Waiting for you", String(unread), unread ? "new, not handled yet" : "all caught up")}
              {rate ? tile("Average rating", avg ? avg.toFixed(1) : "–", `out of 5 stars · ${plural(rated.length, "rating")}`) : tile("Filled in fully", `${Math.round((full / total) * 100)}%`, `${plural(full, "answer")} with every question done`)}
              {pickQ ? tile("Most picked", top ? top.name : "–", top ? `${top.n} of ${picks.length} · ${pickQ.label}` : pickQ.label) : tile("Per day", perDay < 10 ? perDay.toFixed(1) : String(Math.round(perDay)), `answers a day · ${periodWords}`)}
            </div>
            <section className={cx(card, "rounded-[20px] px-[18px] pb-4 pt-[18px]")}>
              <h3 className="text-[15px] font-semibold leading-[18px]">Answers over time</h3>
              <p className="mt-0.5 text-[12.5px] leading-[15px] text-muted">Each bar is one {sum.step === 7 ? "week" : "day"}.{busiest.c ? ` ${busiest.n}s are busiest.` : ""}</p>
              <div className={cx("mt-4 flex h-[130px] items-end", days.length > 45 ? "gap-[2px]" : "gap-1.5")} role="img" aria-label={`${plural(total, "answer")} in the ${periodWords}`}>
                {days.map((d, i) => {
                  // a month or more: the last 7 days stand out; a week or weeks: every bar with answers does
                  const hot = sum.step === 1 && days.length > 7 ? i >= days.length - 7 : d.count > 0;
                  return (
                    <div key={d.end} title={`${sum.step === 7 ? `${dateLabel(d.start)} – ${dateLabel(d.end)}` : dateLabel(d.end)}: ${d.count}`} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                      <i className="block min-h-[3px] rounded-[3px]" style={{ height: `${Math.max(3, (d.count / max) * 100)}%`, background: hot ? "#FF5A36" : d.count ? "#FFB9A5" : "#F2F4F7" }} />
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between text-xs text-[#666C77]">{[...new Set([0, 1, 2, 3, 4].map((k) => Math.round((k * (days.length - 1)) / 4)))].map((i) => <span key={i}>{dateLabel(sum.step === 7 ? days[i].start : days[i].end)}</span>)}</div>
            </section>
            <div className="md:columns-2 md:gap-4">
              {form.questions.map((q) => {
                const given = rows.filter((r) => !isEmpty(r.answers[q.id]));
                const n = given.length;
                if (q.type === "choice" || q.type === "ticks" || q.type === "yesno" || q.type === "dropdown") {
                  const labels = q.type === "yesno" ? ["Yes", "No"] : q.options;
                  const bars = labels.map((l) => ({ label: l, count: given.filter((r) => { const a = r.answers[q.id]; return Array.isArray(a) ? a.includes(l) : a === l; }).length }));
                  const ordered = q.type === "yesno" ? [...bars].sort((a, b) => b.count - a.count) : q.type === "dropdown" ? [...bars].sort((a, b) => b.count - a.count) : bars;
                  const base100 = q.type === "ticks" ? Math.max(1, n) : Math.max(1, n);
                  if (q.type === "dropdown") {
                    return (
                      <QCard key={q.id} q={q} title={q.label} sub={plural(n, "answer")}>
                        <div className="flex items-center gap-6">
                          <span className="relative grid shrink-0 place-items-center"><Donut parts={ordered} total={n} /><span className="absolute text-center"><span className="block font-display text-[22px] font-bold leading-6">{n}</span><span className="block text-xs text-muted">answers</span></span></span>
                          <ul className="flex min-w-0 flex-1 flex-col gap-2.5">{ordered.map((b, i) => (
                            <li key={b.label} className="flex items-center gap-2 text-[13px]"><i className="block h-2 w-2 shrink-0 rounded-full" style={{ background: BAR[i % BAR.length] }} /><span className="min-w-0 flex-1 truncate">{b.label}</span><span className="font-semibold">{b.count}</span><span className="w-9 text-right text-muted">{Math.round((b.count / base100) * 100)}%</span></li>
                          ))}</ul>
                        </div>
                      </QCard>
                    );
                  }
                  return (
                    <QCard key={q.id} q={q} title={q.label} sub={q.type === "ticks" ? `Picked by ${plural(n, "person", "people")}. They could tick more than one.` : plural(n, "answer")}>
                      <ul className="flex flex-col gap-3.5">
                        {ordered.map((b, i) => {
                          const pct = Math.round((b.count / base100) * 100);
                          return (
                            <li key={b.label}>
                              <div className="flex items-baseline gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate">{b.label}</span><span className="font-semibold">{b.count}</span><span className="w-9 text-right text-muted">{pct}%</span></div>
                              <div className="mt-1.5 h-2 rounded-full bg-subtle"><i className="block h-2 rounded-full" style={{ width: `${pct}%`, background: BAR[Math.min(i, 2)] }} /></div>
                            </li>
                          );
                        })}
                      </ul>
                    </QCard>
                  );
                }
                if (q.type === "rating") {
                  const nums = given.map((r) => Number(r.answers[q.id])).filter((x) => x >= 1 && x <= 5);
                  const a = nums.length ? nums.reduce((s, x) => s + x, 0) / nums.length : 0;
                  return (
                    <QCard key={q.id} q={q} title={q.label} sub={plural(nums.length, "rating")}>
                      <div className="flex items-end gap-3"><span className="font-display text-[40px] font-bold leading-[44px] tracking-[-0.03em]">{a ? a.toFixed(1) : "–"}</span>
                        <span className="pb-1"><span className="flex gap-0.5">{[1, 2, 3, 4, 5].map((x) => <Star key={x} size={16} fill={a >= x - 0.25 ? "#D97F14" : "none"} color={a >= x - 0.25 ? "#D97F14" : "#D5D7DA"} />)}</span><span className="block text-xs text-muted">average out of 5</span></span></div>
                      <ul className="flex flex-col gap-2.5">{[5, 4, 3, 2, 1].map((s) => {
                        const c = nums.filter((x) => x === s).length;
                        return <li key={s} className="flex items-center gap-3 text-xs"><span className="w-7 shrink-0">{s} ★</span><span className="h-2 flex-1 rounded-full bg-subtle"><i className="block h-2 rounded-full bg-[#D97F14]" style={{ width: `${nums.length ? (c / nums.length) * 100 : 0}%` }} /></span><span className="w-5 text-right font-semibold">{c}</span></li>;
                      })}</ul>
                    </QCard>
                  );
                }
                if (q.type === "number") {
                  const nums = given.map((r) => Number(r.answers[q.id])).filter((x) => Number.isFinite(x));
                  const f = (v: number) => v.toLocaleString("en-GB", { maximumFractionDigits: 1 });
                  return (
                    <QCard key={q.id} q={q} title={q.label} sub={plural(nums.length, "answer")}>
                      <div className="grid grid-cols-3 gap-2.5">{([["Average", nums.length ? nums.reduce((s, x) => s + x, 0) / nums.length : 0], ["Smallest", nums.length ? Math.min(...nums) : 0], ["Biggest", nums.length ? Math.max(...nums) : 0]] as [string, number][]).map(([k, v]) => (
                        <div key={k} className="rounded-xl bg-app px-3 py-3"><p className="text-xs text-muted">{k}</p><p className="mt-1 font-display text-lg font-bold leading-[22px]">{f(v)}</p></div>
                      ))}</div>
                    </QCard>
                  );
                }
                if (q.type === "file") {
                  const files = given.map((r) => ({ r, f: r.answers[q.id] as FileAnswer })).filter((x) => isFile(x.f));
                  const list = more[q.id] ? files : files.slice(0, 3);
                  return (
                    <QCard key={q.id} q={q} title={q.label} sub={plural(files.length, "file")}>
                      <ul className="flex flex-col">{list.map(({ r, f }, i) => (
                        <li key={r.id} className={cx("flex items-center gap-3 py-2.5", i > 0 && "border-t border-line")}>
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent"><ImageIcon size={17} /></span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium leading-4">{f.name}</span><span className="block text-xs leading-[15px] text-muted">{nameOf(r)} · {bytes(f.size)}</span></span>
                          <a href={demo ? "#" : `${base}/${form.id}/file?r=${r.id}&q=${q.id}`} aria-label={`Download ${f.name}`} className="text-[#535862] hover:text-ink"><Download size={16} /></a>
                        </li>
                      ))}</ul>
                      {files.length > 3 && !more[q.id] && <button type="button" onClick={() => setMore((m) => ({ ...m, [q.id]: true }))} className="w-fit text-[13px] font-semibold text-accent">Show all {files.length} files</button>}
                    </QCard>
                  );
                }
                const list = more[q.id] ? given : given.slice(0, 3);
                return (
                  <QCard key={q.id} q={q} title={q.label} sub={`${plural(n, "answer")} · newest first`}>
                    <ul className="flex flex-col">{list.map((r, i) => (
                      <li key={r.id} className={cx("py-3", i > 0 && "border-t border-line")}>
                        <p className="line-clamp-2 break-words text-[13px] leading-[18px]">{(() => {
                          const text = shownAnswer(q, r.answers[q.id]);
                          const href = q.type === "url" ? webLink(text) : null;
                          // a web link answer is a link people can open; web addresses inside typed answers are too
                          return href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all font-medium text-accent-ink hover:underline">{text}</a> : <>“{linkify(text, "font-medium text-accent-ink underline underline-offset-2")}”</>;
                        })()}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[#666C77]">
                          <span>{nameOf(r)} · {lastAnswerLabel(r.created_at, tz)}</span>
                          {/* opens this person's whole answer in the Answers tab */}
                          <Link href={`${here}?a=${r.id}`} aria-label={`See ${nameOf(r)}’s full answer`} className="hit inline-flex items-center gap-0.5 font-semibold text-accent-ink hover:underline">See full answer <ArrowRight size={12} /></Link>
                        </p>
                      </li>
                    ))}</ul>
                    {n > 3 && !more[q.id] && <button type="button" onClick={() => setMore((m) => ({ ...m, [q.id]: true }))} className="w-fit text-[13px] font-semibold text-accent">Show all {n} answers</button>}
                  </QCard>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
