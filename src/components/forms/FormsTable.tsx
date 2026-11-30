"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy, Search } from "lucide-react";
import { FormRowMenu } from "@/components/forms/FormRowMenu";
import { templateIcon } from "@/components/forms/icons";
import { BRAND } from "@/lib/brand";
import type { FormStatus } from "@/lib/forms";
import { plural, cx } from "@/lib/utils";

/** One form as the list shows it: the numbers, and the dates already written out in the owner's time zone. */
export interface FormRowView {
  id: string; slug: string; title: string; status: FormStatus; template: string; templateName: string;
  answers: number; unread: number; onPage: boolean; made: string; last: string;
}

type Filter = "all" | FormStatus;
const FILTERS: [Filter, string][] = [["all", "All"], ["open", "Open"], ["draft", "Draft"], ["closed", "Closed"]];
/** Form, Status, Answers, Last answer, On your page, Link, buttons (Figma G4). */
const COLS = "lg:grid-cols-[minmax(0,1fr)_92px_132px_120px_150px_176px_28px]";

export function StatusPill({ status }: { status: FormStatus }) {
  const tone = status === "open" ? "bg-ok-soft text-ok-ink" : status === "draft" ? "bg-[#FFFAEB] text-[#B54708]" : "bg-subtle text-muted";
  return <span className={cx("inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-[15px]", tone)}>{status === "open" ? "Open" : status === "draft" ? "Draft" : "Closed"}</span>;
}

const NewPill = ({ n }: { n: number }) => <span className="inline-flex shrink-0 items-center rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold leading-[15px] text-accent">{n} new</span>;

function CopyLink({ url, className }: { url: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label="Copy the link" title="Copy the link" className={cx("grid h-[14px] w-[14px] place-items-center text-[#717680] hover:text-ink", className)}
      onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1200); } catch { /* blocked */ } }}>
      {done ? <Check size={14} className="text-ok-ink" /> : <Copy size={14} />}
    </button>
  );
}

/** The list of forms: one card with its title, search, filters and a table (Figma G4; rows stack on a phone). */
export function FormsTable({ rows, demo, fab }: { rows: FormRowView[]; demo?: boolean; fab?: React.ReactNode }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const base = demo ? "/demo/dash/forms" : "/dashboard/forms";
  const count = (f: Filter) => (f === "all" ? rows.length : rows.filter((r) => r.status === f).length);
  const shown = useMemo(() => rows.filter((r) => (filter === "all" || r.status === filter) && (!q.trim() || `${r.title} ${r.slug}`.toLowerCase().includes(q.trim().toLowerCase()))), [rows, filter, q]);
  const total = rows.reduce((s, r) => s + r.answers, 0);

  const search = (
    <label className="relative block w-full md:w-[240px]">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your forms" aria-label="Search your forms"
        className="h-[42px] w-full rounded-full border border-line bg-surface pl-9 pr-3.5 text-sm placeholder:text-muted focus:border-ink md:h-[34px] md:text-[13px]" />
    </label>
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
      <div className="mb-3 flex flex-col gap-3 md:hidden">{search}{chips}</div>
      <section className="flex min-w-0 flex-col rounded-[20px] border border-line bg-surface">
        <div className="hidden items-center gap-2.5 px-[18px] pb-3 pt-4 md:flex">
          <h2 className="text-[15px] font-semibold">Forms</h2>
          <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold">{rows.length}</span>
          <span className="flex-1" />
          {search}
        </div>
        <div className="hidden px-[18px] pb-3.5 md:block">{chips}</div>
        <div className="overflow-hidden rounded-[19px] md:border-t md:border-[#D5D7DA]">
          <div className={cx("hidden h-[38px] items-center gap-3 bg-app px-[18px] text-xs font-medium text-muted lg:grid", COLS)}>
            <span>Form</span><span>Status</span><span>Answers</span><span>Last answer</span><span>On your page</span><span>Link</span><span />
          </div>
          {shown.length === 0 && <p className="border-t border-line px-5 py-10 text-center text-sm text-muted">No forms match.</p>}
          <ul>
            {shown.map((r, i) => {
              const url = `${BRAND.siteUrl}/f/${r.slug}`;
              const Icon = templateIcon(r.template);
              const open = `${base}/${r.id}`;
              return (
                <li key={r.id} className={cx("group relative has-[[aria-expanded=true]]:z-30 hover:bg-app/60 lg:h-[72px]", i > 0 && "border-t border-line")}>
                  <Link href={r.status === "draft" || r.answers === 0 ? open : `${open}/responses`} aria-label={`Open ${r.title}`} className="absolute inset-0" />
                  <div className={cx("pointer-events-none grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3.5 lg:h-full lg:px-[18px] lg:py-0", COLS)}>
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Icon size={18} strokeWidth={1.5} /></span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold leading-[17px]">{r.title}</span>
                        <span className="mt-0.5 block truncate text-[12.5px] leading-[15px] text-muted">{r.templateName} · made {r.made}</span>
                      </span>
                    </div>
                    <span className="hidden lg:block"><StatusPill status={r.status} /></span>
                    <span className="hidden items-center gap-1.5 lg:flex">
                      <span className="text-sm font-semibold">{r.answers}</span>
                      {r.unread > 0 && <NewPill n={r.unread} />}
                    </span>
                    <span className="hidden text-[13px] text-muted lg:block">{r.last}</span>
                    <span className="hidden lg:block">
                      {r.onPage
                        ? <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ok-ink"><Check size={14} strokeWidth={2} /> On your page</span>
                        : <span className="text-[13px] text-[#717680]">Not on your page</span>}
                    </span>
                    <span className="hidden items-center gap-1.5 text-[13px] text-muted lg:flex"><span className="truncate">rinkbio.com/f/{r.slug}</span><span className="pointer-events-auto"><CopyLink url={url} /></span></span>
                    <span className="pointer-events-auto relative z-10 row-span-1 justify-self-end lg:col-auto">
                      <FormRowMenu id={r.id} title={r.title} url={url} status={r.status} demo={demo} />
                    </span>
                    {/* a phone: the numbers sit under the name (Figma phone row) */}
                    <div className="col-span-2 flex items-center gap-2 lg:hidden">
                      <StatusPill status={r.status} />
                      <span className="text-[13px] text-muted">{plural(r.answers, "answer")}</span>
                      {r.unread > 0 && <NewPill n={r.unread} />}
                      <span className="flex-1" />
                      <span className="text-xs text-[#717680]">{r.last}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="hidden border-t border-line bg-app px-[18px] py-3 text-xs leading-[15px] text-muted md:block">{plural(rows.length, "form")} · {total} {total === 1 ? "answer" : "answers"} in all</p>
        </div>
      </section>
      {fab && (
        <>
          <div aria-hidden className="h-[72px] md:hidden" />
          <div className="fixed inset-x-4 z-30 md:hidden" style={{ bottom: "calc(var(--tabbar-h, 82px) + 14px)" }}>{fab}</div>
        </>
      )}
    </>
  );
}

