"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { BarChart3, Copy, Globe, Link2, Lock, MoreHorizontal, Pause, Pencil, Play, Plus, QrCode, Search, Trash2 } from "lucide-react";
import { BrandTile, brandKeyForUrl } from "@/components/BrandIcon";
import { checkEnding, createShortLink, deleteLink, renameLink, toggleLink, updateLink } from "@/app/dashboard/actions";
import { BottomSheet } from "@/components/BottomSheet";
import { ShareModal } from "@/components/editor/extras";
import { cx, fmtNumber } from "@/lib/utils";

/**
 * Short links (Figma D2): the shorten box, the filters, and every link with
 * its clicks over the last 7 days.
 */

export interface LinkItem {
  id: string;
  title: string;
  /** "youtube.com/watch…" */
  dest: string;
  short: string;
  slug: string;
  clicks: number;
  /** clicks per day, last 7 days, oldest first */
  spark: number[];
  status: "Active" | "Paused" | "Expired";
  locked: boolean;
  /** made for a card on the page, rather than by hand */
  onPage: boolean;
  destination: string;
}

const placeholder = "placeholder:text-[#717680]";

type EndState = "idle" | "checking" | "free" | "taken" | "bad" | "unknown";

/** The line under an ending box: free, taken, or what the link will be. */
function EndingNote({ state, host, ending }: { state: EndState; host: string; ending: string }) {
  const cls = "-mt-1 px-1 text-xs";
  if (state === "bad") return <p className={cx(cls, "text-danger")}>Use letters, numbers, dashes or underscores.</p>;
  if (state === "taken") return <p role="alert" className={cx(cls, "font-medium text-danger")}>That ending is taken. Try another.</p>;
  if (state === "free") return <p className={cx(cls, "text-ok-ink")}>✓ <b className="font-semibold">{host}/l/{ending}</b> is free</p>;
  if (state === "checking") return <p className={cx(cls, "text-muted")}>Checking…</p>;
  return <p className={cx(cls, "text-muted")}>Your link will be <b className="font-semibold text-ink">{host}/l/{ending}</b></p>;
}

/** Edit a short link: name, where it goes, and its ending. A sheet on a phone, a window on a computer. */
function EditLinkDialog({ l, demo, onClose }: { l: LinkItem; demo?: boolean; onClose: () => void }) {
  const prefix = l.short.slice(0, l.short.lastIndexOf("/") + 1).replace(/^https?:\/\//, "");
  const [title, setTitle] = useState(l.title);
  const [dest, setDest] = useState(l.destination);
  const [slug, setSlug] = useState(l.slug);
  const [state, setState] = useState<EndState>("idle");
  const [phone] = useState(() => typeof window !== "undefined" && !window.matchMedia("(min-width: 768px)").matches);
  const slugInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const v = slug.trim().toLowerCase();
    if (v === l.slug) { setState("idle"); return; }
    if (!/^[a-z0-9_-]{1,40}$/.test(v)) { setState("bad"); return; }
    if (demo) { setState("free"); return; }
    setState("checking");
    const t = setTimeout(async () => { try { setState((await checkEnding(v, l.id)).state); } catch { setState("unknown"); } }, 400);
    return () => clearTimeout(t);
  }, [slug, l.slug, l.id, demo]);
  useEffect(() => { slugInput.current?.setCustomValidity(state === "taken" ? "That ending is taken. Try another." : state === "bad" ? "Use letters, numbers, dashes or underscores." : ""); }, [state]);
  useEffect(() => {
    if (phone) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [phone, onClose]);
  const box = "min-h-12 w-full rounded-xl border border-line bg-app px-3.5 text-base outline-none focus:border-ink md:min-h-11 md:text-sm";
  const changed = slug.trim().toLowerCase() !== l.slug;
  const form = (
    <form action={demo ? undefined : updateLink} onSubmit={demo ? (e) => { e.preventDefault(); onClose(); } : undefined} className="space-y-4">
      <input type="hidden" name="id" value={l.id} />
      <label className="block"><span className="mb-1.5 block text-xs font-semibold">Name</span>
        <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={box} /></label>
      <label className="block"><span className="mb-1.5 block text-xs font-semibold">Where it goes</span>
        <input name="destination" value={dest} onChange={(e) => setDest(e.target.value)} required inputMode="url" autoCapitalize="none" spellCheck={false} className={box} /></label>
      <div>
        <span className="mb-1.5 block text-xs font-semibold">Ending</span>
        <label className="flex min-h-12 items-center gap-0.5 rounded-xl border border-line bg-app px-3.5 text-sm focus-within:border-ink md:min-h-11">
          <span className="shrink-0 text-muted">{prefix}</span>
          <input ref={slugInput} name="slug" value={slug} onChange={(e) => setSlug(e.target.value)} required maxLength={40} autoCapitalize="none" spellCheck={false} aria-label="Ending" className="min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm" />
        </label>
        <div className="mt-1.5">{changed ? <EndingNote state={state} host={prefix.replace(/\/l\/$/, "")} ending={slug.trim().toLowerCase()} /> : null}</div>
        {changed && <p className="mt-1 px-1 text-xs text-muted">Copies of the old link (flyers, posts) will stop working.</p>}
      </div>
      <button disabled={state === "checking" || state === "taken"} className="min-h-12 w-full rounded-xl bg-ink text-[15px] font-semibold text-white disabled:opacity-50">Save changes</button>
    </form>
  );
  if (phone) return createPortal(<BottomSheet title="Edit link" sub={l.title} half={520} onClose={onClose}><div className="px-5 pb-6 pt-1">{form}</div></BottomSheet>, document.body);
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Edit link" onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-md rounded-[20px] bg-surface p-6">
        <div className="mb-4 flex items-center"><h2 className="font-display text-lg font-bold">Edit link</h2><button type="button" onClick={onClose} aria-label="Close" className="ml-auto rounded-lg px-2 py-1 text-xl leading-none text-muted hover:text-ink">×</button></div>
        {form}
      </div>
    </div>,
    document.body,
  );
}

/** The shorten box. Expiry and password open under it, or show the plan they need. */
export function CreateLinkForm({ host, protection, demo, sheet, formId }: { host: string; protection: boolean; demo?: boolean; /** inside the phone sheet: no card, stacked, the button is in the sheet's footer (formId) */ sheet?: boolean; formId?: string }) {
  const [expiry, setExpiry] = useState(false);
  const [password, setPassword] = useState(false);
  const [ending, setEnding] = useState("");
  // phone sheet: is the ending free? (endings are shared by everyone, so the server checks)
  const [endState, setEndState] = useState<EndState>("idle");
  const slugInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!sheet) return;
    const v = ending.trim().toLowerCase();
    if (!v) { setEndState("idle"); return; }
    if (!/^[a-z0-9_-]{1,40}$/.test(v)) { setEndState("bad"); return; }
    if (demo) { setEndState("free"); return; }
    setEndState("checking");
    const t = setTimeout(async () => { try { setEndState((await checkEnding(v)).state); } catch { setEndState("unknown"); } }, 400);
    return () => clearTimeout(t);
  }, [ending, sheet, demo]);
  useEffect(() => { slugInput.current?.setCustomValidity(endState === "taken" ? "That ending is taken. Try another." : ""); }, [endState]);
  const chip = (on: boolean) => cx("inline-flex items-center gap-[5px] rounded-full px-2.5 py-[5px] text-xs font-medium", sheet && "min-h-11 px-3.5", on ? "bg-ink text-white" : "bg-subtle text-muted hover:text-ink", !protection && "cursor-not-allowed hover:text-muted");
  return (
    <form id={formId} action={demo ? undefined : createShortLink}
      onSubmit={sheet ? async (e) => {
        if (demo) { e.preventDefault(); return; }
        // copy the new link when you chose the ending (otherwise Rink picks one, and it is on the list after)
        if (ending.trim()) { try { await navigator.clipboard.writeText(`https://${host}/l/${ending.trim()}`); } catch { /* blocked */ } }
      } : undefined}
      className={cx("flex flex-col gap-3", !sheet && "rounded-[20px] border border-line bg-surface p-5")}>
      <div className={cx("flex flex-col gap-2.5", !sheet && "md:flex-row md:items-center")}>
        <label className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-app px-3.5 py-3 focus-within:border-ink">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted" aria-hidden><path d="M9 17H7A5 5 0 0 1 7 7h2" /><path d="M15 7h2a5 5 0 1 1 0 10h-2" /><line x1="8" x2="16" y1="12" y2="12" /></svg>
          <input name="destination" required placeholder="Paste a long link to shorten it" aria-label="Long link"
            className={cx("min-w-0 flex-1 bg-transparent text-sm outline-none", sheet && "min-h-[22px] text-base", placeholder)} />
        </label>
        <label className={cx("flex items-center gap-0.5 rounded-xl border border-line bg-app p-3 text-sm focus-within:border-ink", sheet ? "min-h-12" : "md:w-[220px]")}>
          <span className="shrink-0 text-muted">{host}/l/</span>
          <input ref={slugInput} name="slug" placeholder="custom-ending" pattern="[A-Za-z0-9_-]{1,40}" aria-label="Custom ending (optional)"
            value={sheet ? ending : undefined} onChange={sheet ? (e) => setEnding(e.target.value) : undefined}
            className={cx("min-w-0 flex-1 bg-transparent outline-none", sheet && "text-base", placeholder)} />
        </label>
        {sheet && ending.trim() && <EndingNote state={endState} host={host} ending={ending.trim()} />}
        <button type={demo ? "button" : "submit"} className={cx(sheet ? "hidden" : "inline-flex", "h-[37px] items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:brightness-95")}>
          <Plus size={16} strokeWidth={2.4} /> Shorten
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Options:</span>
        <button type="button" disabled={!protection} onClick={() => setExpiry((v) => !v)} className={chip(expiry)} title={protection ? undefined : "On the Starter plan and up"}>
          <Lock size={12} /> Expiry date
        </button>
        <button type="button" disabled={!protection} onClick={() => setPassword((v) => !v)} className={chip(password)} title={protection ? undefined : "On the Starter plan and up"}>
          <Lock size={12} /> Password
        </button>
        {!protection && <span className="rounded-full bg-accent-soft px-2 py-[3px] text-xs font-semibold text-[#FF5A36]">Starter</span>}
      </div>
      {(expiry || password) && protection && (
        <div className={cx("grid gap-2.5", !sheet && "md:grid-cols-2")}>
          {expiry && <label className="block text-xs font-semibold">Turn off on<input name="expires_at" type="datetime-local" className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal" /></label>}
          {password && <label className="block text-xs font-semibold">Ask for a password<input name="password" type="password" autoComplete="new-password" className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal" /></label>}
        </div>
      )}
    </form>
  );
}

/** Phone: the orange "Shorten a link" bar above the tab bar, and the sheet it opens. */
export function ShortenSheet({ host, protection, demo }: { host: string; protection: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => setOpen(true)}
        style={{ bottom: "calc(var(--tabbar-h, 76px) + 12px)" }}
        className="fixed inset-x-4 z-40 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-[15px] font-semibold text-white hover:brightness-95">
        <Plus size={18} strokeWidth={2.4} /> Shorten a link
      </button>
      {open && (
        <BottomSheet title="Shorten a link" half={520} onClose={() => setOpen(false)}
          footer={<button type={demo ? "button" : "submit"} form="shorten-sheet-form" onClick={demo ? () => setOpen(false) : undefined}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-4 text-[15px] font-semibold text-white hover:brightness-95">Shorten and copy</button>}>
          <div className="px-5 pb-4 pt-1">
            <CreateLinkForm sheet formId="shorten-sheet-form" host={host} protection={protection} demo={demo} />
          </div>
        </BottomSheet>
      )}
    </div>
  );
}

/** The clicks bars in a row (Figma: 80 × 26, the last bar orange; all flat when nothing came in). */
function RowSpark({ values }: { values: number[] }) {
  const max = Math.max(...values);
  return (
    <span aria-hidden className="flex h-[26px] w-20 shrink-0 items-end gap-[2.5px]">
      {values.map((v, i) => (
        <i key={i} className={cx("block flex-1 rounded-[2px]", max > 0 && i === values.length - 1 ? "bg-accent" : "bg-line")}
          style={{ height: max > 0 ? `${Math.max(4, Math.round((v / max) * 26))}px` : "2px" }} />
      ))}
    </span>
  );
}

function LinkIcon({ l }: { l: LinkItem }) {
  const brand = brandKeyForUrl(l.destination);
  if (brand) return <BrandTile k={brand} size={32} radius={9} />;
  return <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#3B82F6] text-white"><Globe size={16} /></span>;
}

function MoreMenu({ l, base, demo, onQr, onDelete }: { l: LinkItem; base: string; demo?: boolean; onQr: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [editing, setEditing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) { setOpen(false); setRenaming(false); } };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  const item = "flex w-full items-center gap-2.5 rounded-[9px] px-3 py-2 text-left text-[13px] font-medium hover:bg-app";
  const act = (action: (f: FormData) => Promise<void>, children: React.ReactNode, extra?: Record<string, string>, cls?: string) => demo
    ? <button type="button" className={cx(item, cls)}>{children}</button>
    : <form action={action}><input type="hidden" name="id" value={l.id} />{Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<button className={cx(item, cls)}>{children}</button></form>;
  const [sheet, setSheet] = useState(false);
  const row = "flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium hover:bg-app";
  const sheetAct = (action: (f: FormData) => Promise<void>, children: React.ReactNode, extra?: Record<string, string>, cls?: string) => demo
    ? <button type="button" onClick={() => setSheet(false)} className={cx(row, cls)}>{children}</button>
    : <form action={action}><input type="hidden" name="id" value={l.id} />{Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<button className={cx(row, cls)}>{children}</button></form>;
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label={`More for ${l.title}`} aria-expanded={open || sheet} onClick={() => (window.matchMedia("(min-width: 768px)").matches ? setOpen((o) => !o) : setSheet(true))} className="grid h-11 w-11 place-items-center rounded-lg text-ink hover:bg-subtle md:h-7 md:w-7"><MoreHorizontal size={17} /></button>
      {sheet && createPortal(
        <BottomSheet title={l.title} sub={`${l.short.replace(/^https?:\/\//, "")} · ${fmtNumber(l.clicks)} ${l.clicks === 1 ? "click" : "clicks"}`} half={440} onClose={() => { setSheet(false); setRenaming(false); }}>
          <div className="flex flex-col px-3 pb-4">
            {renaming ? (
              <form action={demo ? undefined : renameLink} onSubmit={demo ? (e) => { e.preventDefault(); setSheet(false); setRenaming(false); } : undefined} className="space-y-3 px-2 pt-1">
                <input type="hidden" name="id" value={l.id} />
                <input name="title" defaultValue={l.title} autoFocus maxLength={80} aria-label="Name" className="min-h-12 w-full rounded-xl border border-line px-3 text-base" />
                <button className="min-h-12 w-full rounded-xl bg-ink text-[15px] font-semibold text-white">Save name</button>
              </form>
            ) : (<>
              <button type="button" className={row} onClick={async () => { try { await navigator.clipboard.writeText(l.short); } catch { /* blocked */ } setSheet(false); }}><Copy size={19} className="text-muted" /> Copy link</button>
              <button type="button" className={row} onClick={() => { setSheet(false); onQr(); }}><QrCode size={19} className="text-muted" /> Show QR code</button>
              <Link href={`${base}/analytics/${l.id}`} className={row}><BarChart3 size={19} className="text-muted" /> See who clicked</Link>
              <button type="button" className={row} onClick={() => { setSheet(false); setEditing(true); }}><Pencil size={19} className="text-muted" /> Edit name, ending or link</button>
              {sheetAct(toggleLink, <>{l.status === "Paused" ? <Play size={19} className="text-muted" /> : <Pause size={19} className="text-muted" />} {l.status === "Paused" ? "Turn on" : "Pause it"}</>, { active: String(l.status === "Paused") })}
              <button type="button" className={cx(row, "text-danger")} onClick={() => { setSheet(false); onDelete(); }}><Trash2 size={19} /> Delete…</button>
            </>)}
          </div>
        </BottomSheet>,
        document.body,
      )}
      {editing && <EditLinkDialog l={l} demo={demo} onClose={() => setEditing(false)} />}
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-52 rounded-[14px] border border-line bg-surface p-1.5 shadow-xl">
          {renaming ? (
            <form action={demo ? undefined : renameLink} className="space-y-2 p-1.5">
              <input type="hidden" name="id" value={l.id} />
              <input name="title" defaultValue={l.title} autoFocus maxLength={80} aria-label="Name" className="w-full rounded-[9px] border border-line px-2.5 py-2 text-[13px]" />
              <button type={demo ? "button" : "submit"} className="w-full rounded-[9px] bg-ink py-2 text-xs font-semibold text-white">Save name</button>
            </form>
          ) : (<>
            <button type="button" className={item} onClick={async () => { try { await navigator.clipboard.writeText(l.short); } catch { /* blocked */ } setOpen(false); }}><Copy size={15} className="text-muted" /> Copy link</button>
            <button type="button" className={item} onClick={() => { setOpen(false); onQr(); }}><QrCode size={15} className="text-muted" /> QR code</button>
            <Link href={`${base}/analytics/${l.id}`} className={item}><BarChart3 size={15} className="text-muted" /> See insights</Link>
            <button type="button" className={item} onClick={() => setRenaming(true)}><Pencil size={15} className="text-muted" /> Rename</button>
            <button type="button" className={item} onClick={() => { setOpen(false); setEditing(true); }}><Link2 size={15} className="text-muted" /> Edit ending or link</button>
            {act(toggleLink, <>{l.status === "Paused" ? <Play size={15} className="text-muted" /> : <Pause size={15} className="text-muted" />} {l.status === "Paused" ? "Turn back on" : "Pause"}</>, { active: String(l.status === "Paused") })}
            <button type="button" className={cx(item, "text-danger")} onClick={() => { setOpen(false); onDelete(); }}><Trash2 size={15} /> Delete</button>
          </>)}
        </div>
      )}
    </div>
  );
}

export function LinksList({ links, base = "/dashboard", demo }: { links: LinkItem[]; base?: string; demo?: boolean }) {
  const [filter, setFilter] = useState<"all" | "page" | "own" | "paused">("all");
  const [q, setQ] = useState("");
  const [qr, setQr] = useState<LinkItem | null>(null);
  const [del, setDel] = useState<LinkItem | null>(null);
  useEffect(() => {
    if (!del) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setDel(null); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [del]);

  const isPaused = (l: LinkItem) => l.status !== "Active";
  const counts = { all: links.length, page: links.filter((l) => l.onPage).length, own: links.filter((l) => !l.onPage).length, paused: links.filter(isPaused).length };
  const shown = useMemo(() => links.filter((l) =>
    (filter === "all" || (filter === "page" ? l.onPage : filter === "own" ? !l.onPage : isPaused(l))) &&
    (!q.trim() || `${l.title} ${l.dest} ${l.slug}`.toLowerCase().includes(q.trim().toLowerCase()))), [links, filter, q]);

  return (
    <>
      {/* on a phone the filters swipe sideways in one row, search sits under them */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
        <div className="swipe-row -mx-5 gap-2 px-5 sm:mx-0 sm:px-0">
        {([["all", "All"], ["page", "On your page"], ["own", "Your own"], ["paused", "Paused"]] as const).map(([k, n]) => (
          <button key={k} type="button" onClick={() => setFilter(k)}
            className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-3.5 text-[13px] font-semibold sm:py-[7px]", filter === k ? "bg-ink text-white" : "border border-line bg-surface hover:bg-app")}>
            {n} <span className={cx("text-xs font-normal", filter === k ? "text-[#D5D7DA]" : "text-muted")}>{counts[k]}</span>
          </button>
        ))}
        </div>
        <label className="relative w-full sm:ml-auto sm:w-60">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search links" aria-label="Search links"
            className={cx("h-11 w-full rounded-full border border-line bg-surface pl-9 pr-3 text-[13px] focus:border-ink sm:h-[34px]", placeholder)} />
        </label>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
        {shown.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">No links match.</p>}
        {shown.map((l, i) => (
          <Fragment key={l.id}>
            {filter === "all" && (i === 0 || shown[i - 1].onPage !== l.onPage) && (
              <div className={cx("flex flex-col gap-0.5 bg-app px-5 py-2.5 text-xs sm:flex-row sm:items-center sm:gap-2", i > 0 && "border-t border-line")}>
                <b className="font-semibold">{l.onPage ? "On your page" : "Your own short links"}</b>
                <span className="text-muted">{l.onPage ? "One for each card. Change them from Page." : "For flyers, stories and anywhere else."}</span>
              </div>
            )}
            <div className="row-tap group relative flex items-center gap-3.5 border-t border-line px-5 py-3 first:border-t-0">
              <Link href={`${base}/analytics/${l.id}`} aria-label={`See insights for ${l.title}`} className="absolute inset-0" />
              <span className="pointer-events-none"><LinkIcon l={l} /></span>
              <div className="pointer-events-none flex min-w-0 flex-1 flex-col gap-0.5 lg:w-[330px] lg:flex-none">
                <span className="truncate text-sm font-semibold">{l.title}</span>
                <span className="pointer-events-auto relative z-10 flex w-fit min-w-0 max-w-full items-center gap-1.5">
                  <span className="truncate text-xs font-medium text-accent">{l.short.replace(/^https?:\/\//, "")}</span>
                  <button type="button" aria-label="Copy short link" onClick={async () => { try { await navigator.clipboard.writeText(l.short); } catch { /* blocked */ } }} className="-m-[18px] shrink-0 p-[18px] text-muted hover:text-ink"><Copy size={13} /></button>
                  {l.locked && <Lock size={12} className="text-muted" aria-label="Password protected" />}
                </span>
              </div>
              <span className="pointer-events-none hidden w-[200px] truncate text-[13px] text-muted lg:block">{l.dest}</span>
              <span className="pointer-events-none flex shrink-0 items-center justify-end gap-2.5 pl-1 md:w-[170px] md:justify-start">
                <span className="text-sm font-semibold">{fmtNumber(l.clicks)}</span>
                <span className="hidden md:block"><RowSpark values={l.spark} /></span>
              </span>
              <span className={cx("pointer-events-none hidden shrink-0 rounded-full px-2 py-[3px] text-xs font-semibold sm:block", l.status === "Active" ? "bg-ok-soft text-ok-ink" : "bg-subtle text-muted")}>{l.status}</span>
              <span className="relative z-10 ml-auto flex shrink-0 items-center gap-1">
                <button type="button" aria-label="Show QR code" onClick={() => setQr(l)} className="hidden h-7 w-7 place-items-center rounded-lg hover:bg-subtle md:grid"><QrCode size={17} /></button>
                <MoreMenu l={l} base={base} demo={demo} onQr={() => setQr(l)} onDelete={() => setDel(l)} />
              </span>
            </div>
          </Fragment>
        ))}
      </div>
      {del && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Delete this short link?">
          <button type="button" aria-label="Close" onClick={() => setDel(null)} className="absolute inset-0 bg-ink/40" />
          <div className="rise relative flex w-full flex-col gap-4 rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(24,29,39,0.25)] sm:max-w-[480px] sm:rounded-3xl sm:p-7">
            <span className="mx-auto block h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <div>
              <h2 className="font-display text-[24px] font-bold leading-tight">Delete this short link?</h2>
              <p className="mt-2 text-sm text-muted">
                {del.short.replace(/^https?:\/\//, "")} will stop working everywhere you shared it, and its {fmtNumber(del.clicks)} {del.clicks === 1 ? "tap" : "taps"} of history go too.
                {del.status === "Active" ? " Just want a break? Pause it instead." : ""}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <form action={demo ? undefined : deleteLink} onSubmit={(e) => { if (demo) { e.preventDefault(); setDel(null); } }} className="sm:flex-1">
                <input type="hidden" name="id" value={del.id} />
                <button className="min-h-12 w-full rounded-xl bg-danger px-5 text-sm font-semibold text-white hover:brightness-95">Delete link</button>
              </form>
              {del.status === "Active" && (
                <form action={demo ? undefined : toggleLink} onSubmit={(e) => { if (demo) { e.preventDefault(); setDel(null); } }} className="sm:flex-1">
                  <input type="hidden" name="id" value={del.id} /><input type="hidden" name="active" value="false" />
                  <button className="min-h-12 w-full rounded-xl border border-line bg-surface px-5 text-sm font-semibold hover:bg-subtle">Pause it instead</button>
                </form>
              )}
              <button type="button" onClick={() => setDel(null)} className="min-h-12 rounded-xl px-5 text-sm font-semibold text-muted hover:bg-app hover:text-ink sm:flex-none">Cancel</button>
            </div>
          </div>
        </div>
      )}
      {qr && <ShareModal url={qr.short} name={qr.slug} title="Short link QR" tip={false} onClose={() => setQr(null)} />}
    </>
  );
}
