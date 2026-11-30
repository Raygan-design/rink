"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Download, FileText, Inbox, Lock, Mail, MailOpen, Sheet, Trash2, X } from "lucide-react";
import { deleteResponses, markResponses } from "@/app/dashboard/forms/actions";
import { headline, shownAnswer, type Answer, type FileAnswer, type FormRow, type ResponseRow, type Summary } from "@/lib/forms";
import { agoWords, cx, plural, shortAgo } from "@/lib/utils";

const card = "rounded-[20px] border border-line bg-surface";
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

export interface ResponsesProps {
  form: FormRow;
  rows: ResponseRow[];
  summary: Summary[];
  days: { day: string; count: number }[];
  view: "inbox" | "summary";
  base: string;
  /** the plan includes the CSV download */
  csv: boolean;
  demo?: boolean;
}

/** The answers (Figma G11 inbox, G11b picking several, G12 summary): an inbox with one answer open, or charts. */
export function ResponsesView(p: ResponsesProps) {
  const { form, view, base } = p;
  const here = `${base}/${form.id}/responses`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex gap-0.5 rounded-xl bg-subtle p-1">
          {([["inbox", "Inbox"], ["summary", "Summary"]] as const).map(([k, label]) => (
            <Link key={k} href={k === "inbox" ? here : `${here}?view=summary`} replace
              className={cx("flex items-center rounded-[9px] px-4 py-2.5 text-[13px] md:py-2", view === k ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>{label}</Link>
          ))}
        </div>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" disabled title="Coming soon" className="inline-flex h-10 items-center gap-2 rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-muted opacity-70"><Sheet size={15} /> Google Sheets <span className="rounded-full bg-subtle px-2 py-0.5 text-xs">Soon</span></button>
          {p.rows.length > 0 && (p.csv
            ? <a href={p.demo ? "#" : `${here}/export`} className="inline-flex h-10 items-center gap-2 rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app"><Download size={15} /> Download CSV</a>
            : <Link href={p.demo ? "/demo/dash/settings?tab=billing" : "/dashboard/settings?tab=billing"} className="inline-flex h-10 items-center gap-2 rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-muted hover:bg-app"><Lock size={14} /> Download CSV · Starter</Link>)}
        </span>
      </div>
      {view === "summary" ? <SummaryView {...p} /> : <Inbox_ {...p} />}
    </div>
  );
}

// ───────────────────────── inbox
function Inbox_({ form, rows: initial, demo, base }: ResponsesProps) {
  const [rows, setRows] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const [, start] = useTransition();
  const picking = picked.size > 0;
  const q = form.questions;

  const open = useMemo(() => rows.find((r) => r.id === openId) ?? null, [rows, openId]);
  const shownOnDesktop = open ?? rows[0] ?? null;

  const setRead = (ids: string[], read: boolean) => {
    setRows((rs) => rs.map((r) => (ids.includes(r.id) ? { ...r, read_at: read ? r.read_at ?? new Date().toISOString() : null } : r)));
    if (!demo) start(async () => { const r = await markResponses(ids, read); if (!r.ok) setErr(r.error); });
  };
  const show = (id: string) => {
    setOpenId(id);
    const r = rows.find((x) => x.id === id);
    if (r && !r.read_at) setRead([id], true);
  };
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const remove = () => {
    const ids = [...picked];
    setRows((rs) => rs.filter((r) => !picked.has(r.id)));
    if (openId && picked.has(openId)) setOpenId(null);
    setPicked(new Set());
    setAsk(false);
    if (!demo) start(async () => { const r = await deleteResponses(ids); if (!r.ok) setErr(r.error); });
  };

  if (rows.length === 0) {
    return (
      <section className={cx(card, "flex flex-col items-center gap-3 px-6 py-14 text-center")}>
        <span className="grid h-14 w-14 place-items-center rounded-full bg-subtle text-muted"><Inbox size={26} /></span>
        <h2 className="font-display text-xl font-bold">No answers yet</h2>
        <p className="max-w-sm text-sm leading-[22px] text-muted">When someone sends your form, their answers show up here. Share the link or add it to your page to get started.</p>
        <Link href={`${base}/${form.id}?tab=share`} className="mt-1 inline-flex h-10 items-center rounded-[11px] bg-accent px-[18px] text-[13px] font-semibold text-white hover:brightness-95">Share your form</Link>
      </section>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      {err && <p role="alert" className="rounded-xl bg-[#FEF3F2] p-3 text-sm font-medium text-danger lg:col-span-2">{err}</p>}
      <div className={cx("min-w-0", openId ? "hidden lg:block" : "block")}>
        <div className={cx(card, "overflow-hidden")}>
          {picking && (
            <div className="sticky top-14 z-10 flex flex-wrap items-center gap-2 border-b border-line bg-ink px-4 py-2.5 text-white md:top-16">
              <button type="button" onClick={() => setPicked(new Set())} aria-label="Stop picking" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10"><X size={16} /></button>
              <span className="mr-auto text-sm font-semibold">{picked.size} picked</span>
              <button type="button" onClick={() => { setRead([...picked], true); setPicked(new Set()); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold hover:bg-white/10"><MailOpen size={15} /> Read</button>
              <button type="button" onClick={() => { setRead([...picked], false); setPicked(new Set()); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold hover:bg-white/10"><Mail size={15} /> Unread</button>
              <button type="button" onClick={() => setAsk(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-[#FDA29B] hover:bg-white/10"><Trash2 size={15} /> Delete</button>
            </div>
          )}
          <ul>
            {rows.map((r, i) => {
              const h = headline(q, r);
              const on = (open ?? shownOnDesktop)?.id === r.id;
              const isPicked = picked.has(r.id);
              return (
                <li key={r.id} className={cx("flex items-stretch", i > 0 && "border-t border-line", on && "lg:bg-app", isPicked && "bg-accent-soft")}>
                  <button type="button" role="checkbox" aria-checked={isPicked} aria-label={`Pick the answer from ${h.title}`} onClick={() => toggle(r.id)}
                    className="grid w-12 shrink-0 place-items-center">
                    <span className={cx("grid h-5 w-5 place-items-center rounded-md border-2", isPicked ? "border-accent bg-accent text-white" : "border-[#D5D7DA]")}>{isPicked && <Check size={13} strokeWidth={3} />}</span>
                  </button>
                  <button type="button" onClick={() => (picking ? toggle(r.id) : show(r.id))} className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pr-4 text-left">
                    {!r.read_at ? <i aria-label="New" className="block h-2.5 w-2.5 shrink-0 rounded-full bg-accent" /> : <i className="block h-2.5 w-2.5 shrink-0" />}
                    <span className="min-w-0 flex-1">
                      <span className={cx("block truncate text-sm", r.read_at ? "font-medium" : "font-bold")}>{h.title}</span>
                      <span className="block truncate text-xs text-muted">{h.sub || "No other answers"}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{agoWords(r.created_at).replace(" ago", "")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="mt-3 text-xs text-muted">{plural(rows.length, "answer")}{rows.length >= 2000 ? " (the newest 2,000 show here)" : ""}</p>
      </div>

      <div className={cx("min-w-0", openId ? "block" : "hidden lg:block")}>
        {(open ?? shownOnDesktop) && (
          <Detail form={form} r={(open ?? shownOnDesktop)!} demo={demo} onBack={() => setOpenId(null)}
            onUnread={() => { setRead([(open ?? shownOnDesktop)!.id], false); setOpenId(null); }}
            onDelete={() => { setPicked(new Set([(open ?? shownOnDesktop)!.id])); setAsk(true); }} />
        )}
      </div>

      {ask && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Delete answers">
          <button type="button" aria-label="Close" onClick={() => setAsk(false)} className="absolute inset-0 bg-ink/35" />
          <div className="relative flex w-full max-w-[440px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3F2] text-danger"><Trash2 size={20} /></span>
            <div><h2 className="font-display text-[22px] font-bold">Delete {picked.size === 1 ? "this answer" : `${picked.size} answers`}?</h2>
              <p className="mt-1.5 text-sm text-muted">They are removed for good, with any files people attached. It can’t be undone.</p></div>
            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => { setAsk(false); if (picked.size === 1) setPicked(new Set()); }} className="inline-flex h-11 items-center rounded-[11px] border border-line px-5 text-sm font-semibold hover:bg-app">Keep</button>
              <button type="button" onClick={remove} className="inline-flex h-11 items-center rounded-[11px] bg-danger px-5 text-sm font-semibold text-white hover:brightness-95">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const isFile = (a: Answer | undefined): a is FileAnswer => Boolean(a) && typeof a === "object" && !Array.isArray(a);

function Detail({ form, r, demo, onBack, onUnread, onDelete }: { form: FormRow; r: ResponseRow; demo?: boolean; onBack: () => void; onUnread: () => void; onDelete: () => void }) {
  const base = demo ? "/demo/dash/forms" : "/dashboard/forms";
  return (
    <section className={cx(card, "overflow-hidden")}>
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <button type="button" onClick={onBack} aria-label="Back to the answers" className="grid h-11 w-11 place-items-center rounded-[10px] hover:bg-subtle lg:hidden"><ArrowLeft size={18} /></button>
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">Answer from {when(r.created_at)}</p><p className="text-xs text-muted">{agoWords(r.created_at)}</p></div>
        <button type="button" onClick={onUnread} aria-label="Mark as unread" title="Mark as unread" className="grid h-11 w-11 place-items-center rounded-[10px] text-muted hover:bg-subtle hover:text-ink md:h-9 md:w-9"><Mail size={17} /></button>
        <button type="button" onClick={onDelete} aria-label="Delete this answer" title="Delete" className="grid h-11 w-11 place-items-center rounded-[10px] text-danger hover:bg-subtle md:h-9 md:w-9"><Trash2 size={17} /></button>
      </div>
      <dl className="flex flex-col divide-y divide-line">
        {form.questions.map((q) => {
          const a = r.answers[q.id];
          return (
            <div key={q.id} className="px-5 py-4">
              <dt className="text-xs font-semibold text-muted">{q.label || "Untitled question"}</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-6">
                {a === undefined || a === "" || (Array.isArray(a) && !a.length) ? <span className="text-muted">No answer</span>
                  : isFile(a)
                    ? <a href={demo ? "#" : `${base}/${form.id}/file?r=${r.id}&q=${q.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-[11px] border border-line px-3 text-sm font-semibold hover:bg-app"><FileText size={16} /> <span className="truncate">{a.name}</span></a>
                    : q.type === "email" ? <a href={`mailto:${a}`} className="font-medium text-accent hover:underline">{String(a)}</a>
                    : q.type === "phone" ? <a href={`tel:${String(a).replace(/[^\d+]/g, "")}`} className="font-medium text-accent hover:underline">{String(a)}</a>
                    : shownAnswer(q, a)}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

// ───────────────────────── summary
function SummaryView({ form, rows, summary, days }: ResponsesProps) {
  const week = days.slice(-7).reduce((s, d) => s + d.count, 0);
  const unread = rows.filter((r) => !r.read_at).length;
  const max = Math.max(1, ...days.map((d) => d.count));
  const tile = (label: string, value: string, note: string) => (
    <div className="flex min-h-[112px] flex-col justify-between rounded-2xl border border-line bg-surface p-3.5 md:min-h-[128px] md:rounded-[20px] md:px-5 md:py-[18px]">
      <p className="text-xs font-medium text-muted md:text-[13px]">{label}</p>
      <div><p className="font-display text-[24px] font-bold leading-[1.286] tracking-[-0.03em] md:text-[28px]">{value}</p><p className="text-xs text-muted">{note}</p></div>
    </div>
  );
  if (rows.length === 0) return <p className={cx(card, "px-6 py-12 text-center text-sm text-muted")}>The summary fills in when the first answer arrives.</p>;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {tile("All answers", String(rows.length), "since you opened the form")}
        {tile("This week", String(week), "in the last 7 days")}
        {tile("Not read yet", String(unread), unread ? "in your inbox" : "all caught up")}
        {tile("Last answer", `${shortAgo(rows[0].created_at)} ago`, when(rows[0].created_at))}
      </div>
      <section className={cx(card, "p-5")}>
        <h3 className="mb-4 text-[15px] font-semibold">Answers in the last 14 days</h3>
        <div className="flex h-[120px] items-end gap-1.5" role="img" aria-label={`${days.reduce((s, d) => s + d.count, 0)} answers in the last 14 days`}>
          {days.map((d) => (
            <div key={d.day} title={`${d.day}: ${d.count}`} className="flex h-full flex-1 flex-col justify-end">
              <i className="block min-h-[3px] rounded-t-md" style={{ height: `${Math.max(3, (d.count / max) * 100)}%`, background: d.count ? "#FF5A36" : "#F2F4F7" }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted"><span>{days[0].day.slice(5).replace("-", "/")}</span><span>Today</span></div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {summary.map((s) => (
          <section key={s.id} className={cx(card, "flex flex-col gap-3 p-5")}>
            <div><h3 className="text-[15px] font-semibold">{s.label}</h3><p className="text-xs text-muted">{plural(s.total, "answer")}</p></div>
            {(s.kind === "bars" || s.kind === "rating") && (
              <>
                {s.kind === "rating" && <p className="font-display text-[28px] font-bold leading-none">{s.average ? s.average.toFixed(1) : "–"}<span className="ml-1 text-sm font-medium text-muted">out of 5</span></p>}
                <ul className="flex flex-col gap-2.5">
                  {s.bars.map((b) => {
                    const pct = s.total ? Math.round((b.count / s.total) * 100) : 0;
                    return (
                      <li key={b.label}>
                        <div className="flex items-baseline gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate font-medium">{b.label}</span><span className="text-muted">{b.count}</span><span className="w-10 text-right font-semibold">{pct}%</span></div>
                        <div className="mt-1 h-2 rounded-full bg-subtle"><i className="block h-2 rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            {s.kind === "number" && (
              <div className="grid grid-cols-3 gap-2 text-center">
                {[["Average", s.average], ["Lowest", s.min], ["Highest", s.max]].map(([k, v]) => (
                  <div key={k as string} className="rounded-xl bg-app px-2 py-3"><p className="font-display text-xl font-bold">{Number(v).toLocaleString("en-GB", { maximumFractionDigits: 1 })}</p><p className="text-xs text-muted">{k}</p></div>
                ))}
              </div>
            )}
            {s.kind === "text" && (
              s.latest.length
                ? <ul className="flex flex-col gap-2">{s.latest.map((t, i) => <li key={i} className="line-clamp-2 rounded-xl bg-app px-3.5 py-2.5 text-[13px] leading-[18px]">{t}</li>)}</ul>
                : <p className="text-sm text-muted">Nobody answered this one yet.</p>
            )}
          </section>
        ))}
      </div>
      <p className="text-xs text-muted">Only counts answers that were filled in. {plural(form.questions.length, "question")} on this form.</p>
    </div>
  );
}
