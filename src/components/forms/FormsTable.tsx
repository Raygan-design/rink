"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Lock, Search, Trash2 } from "lucide-react";
import { deleteForms, setFormsStatus } from "@/app/dashboard/forms/actions";
import { useModal } from "@/components/useModal";
import { FormRowMenu } from "@/components/forms/FormRowMenu";
import { templateIcon } from "@/components/forms/icons";
import { BRAND } from "@/lib/brand";
import type { FormStatus } from "@/lib/forms";
import { plural, cx } from "@/lib/utils";

/** One form as the list shows it: the numbers, and the dates already written out in the owner's time zone. */
export interface FormRowView {
  id: string; slug: string; title: string; status: FormStatus; template: string; templateName: string;
  answers: number; unread: number; onPage: boolean; made: string; last: string;
  /** when it was made (ISO), for sorting */
  createdAt?: string;
  /** open, but no longer taking answers: it reached its most answers, or its close day has passed */
  state?: "full" | "ended";
}
type Sort = "new" | "name" | "answers";
const SORTS: [Sort, string][] = [["new", "Newest first"], ["name", "Name (A to Z)"], ["answers", "Most answers"]];

type Filter = "all" | FormStatus;
const FILTERS: [Filter, string][] = [["all", "All"], ["open", "Open"], ["draft", "Draft"], ["closed", "Closed"]];
/** Form, Status, Answers, Last answer, On your page, Link, buttons (Figma G4). */
const COLS = "min-[1320px]:grid-cols-[minmax(0,1fr)_92px_132px_120px_150px_176px_28px]";

export function StatusPill({ status, state }: { status: FormStatus; state?: "full" | "ended" }) {
  // an open form that is full or past its close day takes no answers, so it does not say "Open"
  const stopped = status === "open" && state;
  const tone = stopped ? "bg-subtle text-muted" : status === "open" ? "bg-ok-soft text-ok-ink" : status === "draft" ? "bg-[#FFFAEB] text-[#B54708]" : "bg-subtle text-muted";
  const text = stopped ? (state === "full" ? "Full" : "Ended") : status === "open" ? "Open" : status === "draft" ? "Draft" : "Closed";
  return <span className={cx("inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-[15px]", tone)}>{text}</span>;
}

const NewPill = ({ n }: { n: number }) => <span className="inline-flex shrink-0 items-center rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold leading-[15px] text-accent">{n} new</span>;

/** The list of forms: one card with its title, search, filters and a table (Figma G4; rows stack on a phone). */
export function FormsTable({ rows, demo, fab }: { rows: FormRowView[]; demo?: boolean; fab?: React.ReactNode }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const base = demo ? "/demo/dash/forms" : "/dashboard/forms";
  const count = (f: Filter) => (f === "all" ? rows.length : rows.filter((r) => r.status === f).length);
  const shown = useMemo(() => {
    const out = rows.filter((r) => (filter === "all" || r.status === filter) && (!q.trim() || `${r.title} ${r.slug}`.toLowerCase().includes(q.trim().toLowerCase())));
    if (sort === "name") out.sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }));
    else if (sort === "answers") out.sort((a, b) => b.answers - a.answers);
    else out.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    return out;
  }, [rows, filter, q, sort]);
  // picks only ever hold forms that are on screen
  useEffect(() => { setPicked((s) => new Set([...s].filter((id) => shown.some((r) => r.id === id)))); }, [shown]);
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const stopPicking = () => { setPicking(false); setPicked(new Set()); };
  const closeSome = () => {
    const ids = [...picked];
    if (demo) { stopPicking(); return; }
    start(async () => {
      try { const r = await setFormsStatus(ids, "closed"); if (r.ok) { setErr(""); stopPicking(); router.refresh(); } else setErr(r.error); }
      catch { setErr("Couldn’t close those. Check your connection and try again."); }
    });
  };
  const deleteSome = () => {
    const ids = [...picked];
    setAsk(false);
    if (demo) { stopPicking(); return; }
    start(async () => {
      try { const r = await deleteForms(ids); if (r.ok) { setErr(""); stopPicking(); router.refresh(); } else setErr(r.error); }
      catch { setErr("Couldn’t delete those. Check your connection and try again."); }
    });
  };
  const total = rows.reduce((s, r) => s + r.answers, 0);

  const search = (
    <label className="relative block w-full md:w-[240px]">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your forms" aria-label="Search your forms"
        className="h-[42px] w-full rounded-full border border-line bg-surface pl-9 pr-3.5 text-sm placeholder:text-muted focus:border-ink md:h-[34px] md:text-[13px]" />
    </label>
  );
  const sorter = (
    <label className="inline-flex shrink-0 items-center gap-1.5 text-[13px] text-muted">
      <span className="sr-only md:not-sr-only">Sort</span>
      <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort your forms"
        className="h-[34px] rounded-full border border-line bg-surface px-3 text-[13px] font-semibold text-ink pointer-coarse:h-11">
        {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
  const selectBtn = (
    <button type="button" aria-pressed={picking} onClick={() => (picking ? stopPicking() : setPicking(true))}
      className={cx("hit inline-flex h-[34px] shrink-0 items-center rounded-full border px-3.5 text-[13px] font-semibold", picking ? "border-ink bg-ink text-white" : "border-line bg-surface hover:bg-app")}>{picking ? "Cancel" : "Select"}</button>
  );
  const bulk = picking && (
    <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Picked forms">
      <span className="mr-auto text-[13px] font-semibold" aria-live="polite">{picked.size} picked</span>
      <button type="button" onClick={() => setPicked(picked.size === shown.length ? new Set() : new Set(shown.map((r) => r.id)))} className="hit inline-flex h-[34px] items-center rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app">{picked.size === shown.length && shown.length ? "Clear" : `Select all ${shown.length}`}</button>
      {!demo && <button type="button" disabled={!picked.size || busy} onClick={closeSome} className="hit inline-flex h-[34px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app disabled:opacity-50"><Lock size={14} /> Close</button>}
      <button type="button" disabled={!picked.size || busy} onClick={() => setAsk(true)} className="hit inline-flex h-[34px] items-center gap-1.5 rounded-full bg-danger px-3.5 text-[13px] font-semibold text-white disabled:opacity-50"><Trash2 size={14} /> Delete</button>
    </div>
  );
  const chips = (
    <div className="swipe-row gap-2">
      {FILTERS.map(([f, label]) => (
        <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
          className={cx("hit inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px]", filter === f ? "border-ink bg-ink text-white" : "border-line bg-surface text-ink hover:bg-app")}>
          <span className="font-semibold">{label}</span><span className={filter === f ? "text-white" : "text-muted"}>{count(f)}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      {/* a phone: search and the filters sit above the list (Figma Phone · Forms · your forms) */}
      <div className="mb-3 flex flex-col gap-3 md:hidden">{search}{chips}<div className="flex items-center gap-2">{sorter}<span className="flex-1" />{selectBtn}</div>{bulk}</div>
      <section className="flex min-w-0 flex-col rounded-[20px] border border-line bg-surface">
        <div className="hidden items-center gap-2.5 px-[18px] pb-3 pt-4 md:flex">
          <h2 className="text-[15px] font-semibold">Forms</h2>
          <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold">{rows.length}</span>
          <span className="flex-1" />
          {search}
        </div>
        <div className="hidden items-center gap-2 px-[18px] pb-3.5 md:flex"><div className="min-w-0 flex-1">{chips}</div>{sorter}{selectBtn}</div>
        {bulk && <div className="hidden px-[18px] pb-3.5 md:block">{bulk}</div>}
        {err && <p role="alert" className="mx-4 mb-3 rounded-xl bg-[#FEF3F2] p-3 text-sm font-medium text-danger md:mx-[18px]">{err}</p>}
        <div className="overflow-hidden rounded-[19px] md:border-t md:border-[#D5D7DA]">
          <div className={cx("hidden h-[38px] items-center gap-3 bg-app px-[18px] text-xs font-medium text-muted min-[1320px]:grid", COLS)}>
            <span>Form</span><span>Status</span><span>Answers</span><span>Last answer</span><span>On your page</span><span>Link</span><span />
          </div>
          {shown.length === 0 && <p className="border-t border-line px-5 py-10 text-center text-sm text-muted">No forms match.</p>}
          <ul>
            {shown.map((r, i) => {
              const url = `${BRAND.siteUrl}/f/${r.slug}`;
              const Icon = templateIcon(r.template);
              const open = `${base}/${r.id}`;
              return (
                <li key={r.id} className={cx("group relative has-[[aria-expanded=true]]:z-30 hover:bg-app/60 min-[1320px]:h-[72px]", i > 0 && "border-t border-line")}>
                  {picking
                    ? <button type="button" aria-pressed={picked.has(r.id)} aria-label={`Pick ${r.title}`} onClick={() => toggle(r.id)} className={cx("absolute inset-0", picked.has(r.id) && "bg-accent-soft/70")} />
                    : <Link href={r.status === "draft" || r.answers === 0 ? open : `${open}/responses`} aria-label={`Open ${r.title}`} className="absolute inset-0" />}
                  <div className={cx("pointer-events-none grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3.5 min-[1320px]:h-full min-[1320px]:px-[18px] min-[1320px]:py-0", COLS)}>
                    <div className="flex min-w-0 items-center gap-3">
                      {picking && <span aria-hidden className={cx("grid h-5 w-5 shrink-0 place-items-center rounded-md border-2", picked.has(r.id) ? "border-accent bg-accent text-white" : "border-[#D5D7DA] bg-surface")}>{picked.has(r.id) && <Check size={13} strokeWidth={3} />}</span>}
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Icon size={18} strokeWidth={1.5} /></span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold leading-[17px]">{r.title}</span>
                        <span className="mt-0.5 block truncate text-[12.5px] leading-[15px] text-muted">{r.templateName} · made {r.made}</span>
                      </span>
                    </div>
                    <span className="hidden min-[1320px]:block"><StatusPill status={r.status} state={r.state} /></span>
                    <span className="hidden items-center gap-1.5 min-[1320px]:flex">
                      <span className="text-sm font-semibold">{r.answers}</span>
                      {r.unread > 0 && <NewPill n={r.unread} />}
                    </span>
                    <span className="hidden text-[13px] text-muted min-[1320px]:block">{r.last}</span>
                    <span className="hidden min-[1320px]:block">
                      {r.onPage
                        ? <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ok-ink"><Check size={14} strokeWidth={2} /> On your page</span>
                        : <span className="text-[13px] text-[#666C77]">Not on your page</span>}
                    </span>
                    <span className="hidden items-center gap-1.5 text-[13px] text-muted min-[1320px]:flex"><span className="truncate">rinkbio.com/f/{r.slug}</span></span>
                    <span className={cx("pointer-events-auto relative z-10 row-span-1 justify-self-end min-[1320px]:col-auto", picking && "invisible")}>
                      <FormRowMenu id={r.id} title={r.title} url={url} status={r.status} demo={demo} />
                    </span>
                    {/* a phone: the numbers sit under the name (Figma phone row) */}
                    <div className="col-span-2 flex items-center gap-2 min-[1320px]:hidden">
                      <StatusPill status={r.status} state={r.state} />
                      <span className="text-[13px] text-muted">{plural(r.answers, "answer")}</span>
                      {r.unread > 0 && <NewPill n={r.unread} />}
                      <span className="flex-1" />
                      <span className="text-xs text-[#666C77]">{r.last}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="hidden border-t border-line bg-app px-[18px] py-3 text-xs leading-[15px] text-muted md:block">{plural(rows.length, "form")} · {total} {total === 1 ? "answer" : "answers"} in all</p>
        </div>
      </section>
      {ask && <DeleteSome n={picked.size} onCancel={() => setAsk(false)} onDelete={deleteSome} />}
      {fab && (
        <>
          <div aria-hidden className="h-[72px] md:hidden" />
          <div className="fixed inset-x-4 z-30 md:hidden" style={{ bottom: "calc(var(--tabbar-h, 82px) + 14px)" }}>{fab}</div>
        </>
      )}
    </>
  );
}


/** Deleting several forms asks first, with the number. */
function DeleteSome({ n, onCancel, onDelete }: { n: number; onCancel: () => void; onDelete: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useModal(true, box, onCancel);
  useEffect(() => { const t = setTimeout(() => box.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true }), 40); return () => clearTimeout(t); }, []);
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onCancel} className="absolute inset-0 bg-ink/35" />
      <div ref={box} role="dialog" aria-modal="true" aria-label={`Delete ${n} forms`} className="relative flex w-full max-w-[480px] flex-col gap-[18px] rounded-3xl bg-surface p-7 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3F2] text-danger"><Trash2 size={20} /></span>
        <div className="flex flex-col gap-1.5">
          <h2 tabIndex={-1} className="font-display text-[22px] font-bold outline-none">Delete {n === 1 ? "this form" : `${n} forms`}?</h2>
          <p className="text-sm text-muted">This removes {n === 1 ? "the form" : "the forms"} and every answer, for good. Their links stop working and any cards for them come off your page. It can’t be undone.</p>
        </div>
        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={onCancel} className="inline-flex h-11 items-center rounded-[11px] border border-line px-5 text-sm font-semibold hover:bg-app">Keep them</button>
          <button type="button" onClick={onDelete} className="inline-flex h-11 items-center rounded-[11px] bg-danger px-5 text-sm font-semibold text-white hover:brightness-95">Delete {n === 1 ? "form" : `${n} forms`}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
