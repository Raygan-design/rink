"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { AlertCircle, BarChart3, Check, CheckCircle2, Copy, Loader2, Globe, Link2, Lock, MoreHorizontal, Pause, Pencil, Play, Plus, QrCode, Search, Trash2 } from "lucide-react";
import { BrandTile, brandKeyForUrl } from "@/components/BrandIcon";
import { FloatingMenu } from "@/components/FloatingMenu";
import { checkEnding, createShortLinkState, deleteLink, renameLink, toggleLink, updateLinkState } from "@/app/dashboard/actions";
import { BottomSheet } from "@/components/BottomSheet";
import { SubmitButton } from "@/components/links/SubmitButton";
import { ShareModal } from "@/components/editor/extras";
import { useModal } from "@/components/useModal";
import { copyText, copyOrThrow } from "@/lib/copy";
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

const placeholder = "placeholder:text-[#666C77]";

type EndState = "idle" | "checking" | "free" | "taken" | "bad" | "unknown";

/** The line under an ending box: free, taken, or what the link will be. */
function EndingNote({ state, host, ending }: { state: EndState; host: string; ending: string }) {
  const cls = "-mt-1 flex items-start gap-1.5 px-1 text-xs";
  // the note goes away by itself once the ending is fine, so it has no close button; each state has its own small drawing
  if (state === "bad") return <p role="alert" className={cx(cls, "text-danger")}><AlertCircle size={14} className="mt-px shrink-0" aria-hidden /> Use letters, numbers, dashes or underscores.</p>;
  if (state === "taken") return <p role="alert" className={cx(cls, "font-medium text-danger")}><AlertCircle size={14} className="mt-px shrink-0" aria-hidden /> That ending is taken. Try another.</p>;
  if (state === "free") return <p className={cx(cls, "text-ok-ink")}><CheckCircle2 size={14} className="mt-px shrink-0" aria-hidden /> <span><b className="font-semibold">{host}/l/{ending}</b> is free</span></p>;
  if (state === "checking") return <p className={cx(cls, "text-muted")}><Loader2 size={14} className="mt-px shrink-0 animate-spin" aria-hidden /> Checking…</p>;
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
  const box = useRef<HTMLDivElement>(null);
  // a mistake keeps the window open with what was typed (the boxes are controlled, so a form reset cannot wipe them)
  const [res, formAction, saving] = useActionState(updateLinkState, {});
  // saved: the server sends the page back to the list, so the window closes once the save has finished without a mistake
  const wasSaving = useRef(false);
  useEffect(() => {
    if (wasSaving.current && !saving && !res.error) onClose();
    wasSaving.current = saving;
  }, [saving, res, onClose]);
  useModal(!phone, box, onClose);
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
  const boxCls = "min-h-12 w-full rounded-xl border border-line bg-app px-3.5 text-base outline-none focus:border-ink md:min-h-11 md:text-sm";
  const changed = slug.trim().toLowerCase() !== l.slug;
  const form = (
    <form action={demo ? undefined : formAction} onSubmit={demo ? (e) => { e.preventDefault(); onClose(); } : undefined} className="space-y-4">
      <input type="hidden" name="id" value={l.id} />
      {res.error && <p role="alert" className="flex items-start gap-1.5 rounded-xl bg-[#FEF3F2] px-3 py-2 text-[13px] font-medium text-danger"><AlertCircle size={15} className="mt-px shrink-0" aria-hidden /> {res.error}</p>}
      <label className="block"><span className="mb-1.5 block text-xs font-semibold">Name</span>
        <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={boxCls} /></label>
      <label className="block"><span className="mb-1.5 block text-xs font-semibold">Where it goes</span>
        <input name="destination" value={dest} onChange={(e) => setDest(e.target.value)} required maxLength={2000} inputMode="url" autoCapitalize="none" spellCheck={false} className={boxCls} /></label>
      <div>
        <span className="mb-1.5 block text-xs font-semibold">Ending</span>
        <label className="flex min-h-12 items-center gap-0.5 rounded-xl border border-line bg-app px-3.5 text-sm focus-within:border-ink md:min-h-11">
          <span className="shrink-0 text-muted">{prefix}</span>
          <input ref={slugInput} name="slug" value={slug} onChange={(e) => setSlug(e.target.value)} required maxLength={40} pattern="[A-Za-z0-9_\-]{1,40}" title="Use letters, numbers, dashes or underscores, up to 40." autoCapitalize="none" spellCheck={false} aria-label="Ending" className="min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm" />
        </label>
        <div className="mt-1.5">{changed ? <EndingNote state={state} host={prefix.replace(/\/l\/$/, "")} ending={slug.trim().toLowerCase()} /> : null}</div>
        {changed && <p className="mt-1 px-1 text-xs text-muted">Copies of the old link (flyers, posts) will stop working.</p>}
      </div>
      <button disabled={saving || state === "checking" || state === "taken"} aria-busy={saving} className="min-h-12 w-full rounded-xl bg-ink text-[15px] font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
    </form>
  );
  if (phone) return createPortal(<BottomSheet title="Edit link" sub={l.title} half={520} onClose={onClose}><div className="px-5 pb-6 pt-1">{form}</div></BottomSheet>, document.body);
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4" onMouseDown={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="Edit link" onMouseDown={(e) => e.stopPropagation()} className="max-h-[calc(100dvh-32px)] w-full max-w-md overflow-y-auto overscroll-contain rounded-[20px] bg-surface p-6">
        <div className="mb-4 flex items-center"><h2 className="font-display text-lg font-bold">Edit link</h2><button type="button" onClick={onClose} aria-label="Close" className="ml-auto rounded-lg px-2 py-1 text-xl leading-none text-muted hover:text-ink">×</button></div>
        {form}
      </div>
    </div>,
    document.body,
  );
}

/** The shorten box: a long link, an optional ending of your own, and the Shorten button. */
export function CreateLinkForm({ host, demo, sheet, formId, onPending, onSaved }: { host: string; protection?: boolean; demo?: boolean; /** inside the phone sheet: no card, stacked, the button is in the sheet's footer (formId) */ sheet?: boolean; formId?: string; /** tells the sheet when a send is under way (its button is outside the form) */ onPending?: (pending: boolean) => void; /** the link was made (the page has moved on to it) */ onSaved?: () => void }) {
  const [ending, setEnding] = useState("");
  const [demoNote, setDemoNote] = useState(false);
  // a mistake keeps what was typed: the answer carries the values back and they become the boxes' defaults
  const [res, formAction, sending] = useActionState(createShortLinkState, {});
  const kept = res.values;
  const wasSending = useRef(false);
  useEffect(() => {
    onPending?.(sending);
    if (wasSending.current && !sending && !res.error) onSaved?.();
    wasSending.current = sending;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sending, res]);
  useEffect(() => { if (res.values) setEnding(res.values.slug ?? ""); }, [res]);
  // phone sheet: is the ending free? (endings are shared by everyone, so the server checks)
  const [endState, setEndState] = useState<EndState>("idle");
  const slugInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const v = ending.trim().toLowerCase();
    if (!v) { setEndState("idle"); return; }
    if (!/^[a-z0-9_-]{1,40}$/.test(v)) { setEndState("bad"); return; }
    if (demo) { setEndState("free"); return; }
    setEndState("checking");
    const t = setTimeout(async () => { try { setEndState((await checkEnding(v)).state); } catch { setEndState("unknown"); } }, 400);
    return () => clearTimeout(t);
  }, [ending, demo]);
  useEffect(() => { slugInput.current?.setCustomValidity(endState === "taken" ? "That ending is taken. Try another." : ""); }, [endState]);
  const typedErr = res.error && kept ? res.error : null;
  return (
    <form id={formId} action={demo ? undefined : formAction}
      onSubmit={demo ? (e) => { e.preventDefault(); setDemoNote(true); } : sheet ? async (e) => {
        // copy the new link when you chose the ending (otherwise Rink picks one, and it is on the list after)
        if (ending.trim()) { try { await copyOrThrow(`https://${host}/l/${ending.trim()}`); } catch { /* blocked */ } }
      } : undefined}
      className={cx("flex flex-col gap-3", !sheet && "rounded-[20px] border border-line bg-surface p-5")}>
      {/* the long link and the Shorten button (on a phone the button is in the sheet's footer) */}
      <div className={cx("flex flex-col gap-2.5", !sheet && "md:flex-row md:items-center")}>
        <label className={cx("flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-app px-3.5 focus-within:border-ink", sheet ? "min-h-12 py-3" : "h-12")}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted" aria-hidden><path d="M9 17H7A5 5 0 0 1 7 7h2" /><path d="M15 7h2a5 5 0 1 1 0 10h-2" /><line x1="8" x2="16" y1="12" y2="12" /></svg>
          <input name="destination" required maxLength={2000} defaultValue={kept?.destination} key={`d${kept?.destination ?? ""}`} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Paste a long link to shorten it" aria-label="Long link"
            className={cx("min-w-0 flex-1 bg-transparent text-sm outline-none", sheet && "min-h-[22px] text-base", placeholder)} />
        </label>
        <button type="submit" disabled={sending} aria-busy={sending} className={cx(sheet ? "hidden" : "inline-flex", "h-12 items-center justify-center gap-1.5 rounded-xl bg-accent px-5 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60")}>
          {sending ? "Shortening…" : <><Plus size={16} strokeWidth={2.4} /> Shorten</>}
        </button>
      </div>
      {typedErr && <p role="alert" className="flex items-start gap-1.5 text-[13px] font-medium text-danger"><AlertCircle size={15} className="mt-px shrink-0" aria-hidden /> {typedErr}</p>}
      {demoNote && <p role="status" className="text-xs font-medium text-muted">This is a demo, so the link isn’t saved.</p>}
      {/* two optional extras: a name you will recognise, and an ending of your own */}
      <div className={cx("grid gap-2.5", !sheet && "md:grid-cols-2")}>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold">Name it <span className="font-normal text-muted">(optional)</span></span>
          <span className={cx("flex items-center rounded-xl border border-line bg-app px-3.5 text-sm focus-within:border-ink", sheet ? "min-h-12" : "h-11")}>
            <input name="title" maxLength={80} defaultValue={kept?.title} key={`t${kept?.title ?? ""}`} placeholder="e.g. December show flyer" aria-label="Name (optional)" autoComplete="off"
              className={cx("min-w-0 flex-1 bg-transparent outline-none", sheet && "text-base", placeholder)} />
          </span>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold">Custom ending <span className="font-normal text-muted">(optional)</span></span>
          <span className={cx("flex items-center gap-0.5 rounded-xl border border-line bg-app px-3.5 text-sm focus-within:border-ink", sheet ? "min-h-12" : "h-11")}>
            <span className="shrink-0 text-muted">{host}/l/</span>
            <input ref={slugInput} name="slug" placeholder="december-show" pattern="[A-Za-z0-9_\-]{1,40}" maxLength={40} title="Use letters, numbers, dashes or underscores, up to 40." aria-label="Custom ending (optional)" autoComplete="off" autoCapitalize="none" spellCheck={false}
              value={ending} onChange={(e) => setEnding(e.target.value)}
              className={cx("min-w-0 flex-1 bg-transparent outline-none", sheet && "text-base", placeholder)} />
          </span>
        </label>
        {ending.trim() && <EndingNote state={endState} host={host} ending={ending.trim()} />}
      </div>
    </form>
  );
}

/** Phone: the orange "Shorten a link" bar above the tab bar, and the sheet it opens. */
export function ShortenSheet({ host, protection, demo }: { host: string; protection: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => setOpen(true)}
        style={{ bottom: "calc(var(--tabbar-h, 76px) + 12px)" }}
        className="fixed inset-x-4 z-40 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-[15px] font-semibold text-white hover:brightness-95">
        <Plus size={18} strokeWidth={2.4} /> Shorten a link
      </button>
      {open && (
        <BottomSheet title="Shorten a link" half={520} onClose={() => setOpen(false)}
          footer={<button type={demo ? "button" : "submit"} form="shorten-sheet-form" disabled={busy} aria-busy={busy} onClick={demo ? () => setOpen(false) : undefined}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-4 text-[15px] font-semibold text-white hover:brightness-95 disabled:opacity-60">{busy ? "Shortening…" : "Shorten link"}</button>}>
          <div className="px-5 pb-4 pt-1">
            <CreateLinkForm sheet formId="shorten-sheet-form" host={host} protection={protection} demo={demo} onPending={setBusy} onSaved={() => setOpen(false)} />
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
  const [sheet, setSheet] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => { setOpen(false); setRenaming(false); }, []);
  // a rename or a pause went through (the list came back with the new name or state): close what was open
  useEffect(() => { setOpen(false); setRenaming(false); setSheet(false); }, [l.title, l.status]);
  const item = "flex w-full items-center gap-2.5 rounded-[9px] px-3 py-2 text-left text-[13px] font-medium hover:bg-app";
  const act = (action: (f: FormData) => Promise<void>, children: React.ReactNode, extra?: Record<string, string>, cls?: string) => demo
    ? <button type="button" className={cx(item, cls)}>{children}</button>
    : <form action={action}><input type="hidden" name="id" value={l.id} />{Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<SubmitButton pendingText="Working…" className={cx(item, cls)}>{children}</SubmitButton></form>;
  const row = "flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium hover:bg-app";
  const sheetAct = (action: (f: FormData) => Promise<void>, children: React.ReactNode, extra?: Record<string, string>, cls?: string) => demo
    ? <button type="button" onClick={() => setSheet(false)} className={cx(row, cls)}>{children}</button>
    : <form action={action}><input type="hidden" name="id" value={l.id} />{Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<SubmitButton pendingText="Working…" className={cx(row, cls)}>{children}</SubmitButton></form>;
  return (
    <div className="relative">
      <button ref={btn} type="button" aria-label={`More for ${l.title}`} aria-expanded={open || sheet} onClick={() => (window.matchMedia("(min-width: 768px)").matches ? setOpen((o) => !o) : setSheet(true))} className="grid h-11 w-11 place-items-center rounded-lg text-ink hover:bg-subtle md:h-7 md:w-7"><MoreHorizontal size={17} /></button>
      {sheet && createPortal(
        <BottomSheet title={l.title} sub={`${l.short.replace(/^https?:\/\//, "")} · ${fmtNumber(l.clicks)} ${l.clicks === 1 ? "click" : "clicks"}`} half={440} onClose={() => { setSheet(false); setRenaming(false); }}>
          <div className="flex flex-col px-3 pb-4">
            {renaming ? (
              <form action={demo ? undefined : renameLink} onSubmit={demo ? (e) => { e.preventDefault(); setSheet(false); setRenaming(false); } : undefined} className="space-y-3 px-2 pt-1">
                <input type="hidden" name="id" value={l.id} />
                <input name="title" defaultValue={l.title} autoFocus maxLength={80} aria-label="Name" className="min-h-12 w-full rounded-xl border border-line px-3 text-base" />
                <SubmitButton className="min-h-12 w-full rounded-xl bg-ink text-[15px] font-semibold text-white">Save name</SubmitButton>
              </form>
            ) : (<>
              <button type="button" className={row} onClick={async () => { await copyText(l.short); setSheet(false); }}><Copy size={19} className="text-muted" /> Copy link</button>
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
      <FloatingMenu anchorRef={btn} open={open} onClose={closeMenu} width={208}>
        <div>
          {renaming ? (
            <form action={demo ? undefined : renameLink} className="space-y-2 p-1.5">
              <input type="hidden" name="id" value={l.id} />
              <input name="title" defaultValue={l.title} autoFocus maxLength={80} aria-label="Name" className="w-full rounded-[9px] border border-line px-2.5 py-2 text-[13px]" />
              {demo
                ? <button type="button" onClick={() => { setRenaming(false); setOpen(false); }} className="min-h-10 w-full rounded-[9px] bg-ink py-2 text-xs font-semibold text-white">Save name</button>
                : <SubmitButton className="min-h-10 w-full rounded-[9px] bg-ink py-2 text-xs font-semibold text-white">Save name</SubmitButton>}
            </form>
          ) : (<>
            <button type="button" className={item} onClick={async () => { await copyText(l.short); setOpen(false); }}><Copy size={15} className="text-muted" /> Copy link</button>
            <button type="button" className={item} onClick={() => { setOpen(false); onQr(); }}><QrCode size={15} className="text-muted" /> QR code</button>
            <Link href={`${base}/analytics/${l.id}`} className={item}><BarChart3 size={15} className="text-muted" /> See insights</Link>
            <button type="button" className={item} onClick={() => setRenaming(true)}><Pencil size={15} className="text-muted" /> Rename</button>
            <button type="button" className={item} onClick={() => { setOpen(false); setEditing(true); }}><Link2 size={15} className="text-muted" /> Edit ending or link</button>
            {act(toggleLink, <>{l.status === "Paused" ? <Play size={15} className="text-muted" /> : <Pause size={15} className="text-muted" />} {l.status === "Paused" ? "Turn back on" : "Pause"}</>, { active: String(l.status === "Paused") })}
            <button type="button" className={cx(item, "text-danger")} onClick={() => { setOpen(false); onDelete(); }}><Trash2 size={15} /> Delete</button>
          </>)}
        </div>
      </FloatingMenu>
    </div>
  );
}

export function LinksList({ links, base = "/dashboard", demo, freshId }: { links: LinkItem[]; base?: string; demo?: boolean; /** the link that was just made: its row is tinted */ freshId?: string }) {
  const [filter, setFilter] = useState<"all" | "page" | "own" | "paused" | "expired">("all");
  const [q, setQ] = useState("");
  const [qr, setQr] = useState<LinkItem | null>(null);
  const [del, setDel] = useState<LinkItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sort, setSort] = useState<"new" | "clicks" | "az">("new");
  const [limit, setLimit] = useState(50);
  const delBox = useRef<HTMLDivElement>(null);
  const closeDel = useCallback(() => setDel(null), []);
  // focus moves in, Tab stays inside, Escape and the phone's Back close it, focus returns to the button that opened it
  useModal(!!del, delBox, closeDel);
  useEffect(() => { setLimit(50); }, [filter, q, sort]);

  // the delete window closes once the link is gone (or paused, for "Pause it instead")
  useEffect(() => {
    if (!del) return;
    const now = links.find((x) => x.id === del.id);
    if (!now || now.status !== del.status) setDel(null);
  }, [links, del]);

  const counts = { all: links.length, page: links.filter((l) => l.onPage).length, own: links.filter((l) => !l.onPage).length, paused: links.filter((l) => l.status === "Paused").length, expired: links.filter((l) => l.status === "Expired").length };
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    // the whole destination, the name and the ending (not just the short label shown in the row)
    const out = links.filter((l) =>
      (filter === "all" || (filter === "page" ? l.onPage : filter === "own" ? !l.onPage : filter === "paused" ? l.status === "Paused" : l.status === "Expired")) &&
      (!needle || `${l.title}\n${l.destination}\n${l.slug}`.toLowerCase().includes(needle)));
    if (sort === "clicks") out.sort((a, b) => b.clicks - a.clicks);
    else if (sort === "az") out.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
    return out;
  }, [links, filter, q, sort]);
  const visible = shown.slice(0, limit);

  return (
    <>
      {/* on a phone the filters swipe sideways in one row, search sits under them */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
        <div className="swipe-row -mx-5 gap-2 px-5 sm:mx-0 sm:px-0">
        {([["all", "All"], ["own", "Your short links"], ["page", "From your page"], ["paused", "Paused"], ["expired", "Expired"]] as const).map(([k, n]) => (
          <button key={k} type="button" onClick={() => setFilter(k)}
            className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-3.5 text-[13px] font-semibold sm:py-[7px]", filter === k ? "bg-ink text-white" : "border border-line bg-surface hover:bg-app")}>
            {n} <span className={cx("text-xs font-normal", filter === k ? "text-[#D5D7DA]" : "text-muted")}>{counts[k]}</span>
          </button>
        ))}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-muted sm:ml-auto">
          <span className="sr-only sm:not-sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort links" className="h-11 rounded-full border border-line bg-surface px-3 text-[13px] text-ink sm:h-[34px]">
            <option value="new">Newest first</option><option value="clicks">Most clicks</option><option value="az">A to Z</option>
          </select>
        </label>
        <label className="relative w-full sm:w-60">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search links" aria-label="Search links"
            className={cx("h-11 w-full rounded-full border border-line bg-surface pl-9 pr-3 text-[13px] focus:border-ink sm:h-[34px]", placeholder)} />
        </label>
      </div>

      {shown.length === 0 && <p role="status" className="rounded-[20px] border border-line bg-surface px-5 py-10 text-center text-sm text-muted">{q.trim() ? `No links match “${q.trim().slice(0, 40)}”. Try a different word, or clear the search.` : "No links in this list yet."}</p>}
      {/* two separate cards, your own short links first: the ones you made, then the ones Rink made for the cards on your page */}
      {([
        { key: "own", title: "Your short links", sub: "", rows: visible.filter((l) => !l.onPage) },
        { key: "page", title: "From your page", sub: "One short link for each card on your page. To change a card, open Page.", rows: visible.filter((l) => l.onPage) },
      ] as const).filter((g) => g.rows.length > 0).map((g) => (
        <section key={g.key} aria-label={g.title} className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-0.5 px-1 sm:flex-row sm:items-baseline sm:gap-2.5">
            <h2 className="text-[15px] font-semibold">{g.title} <span className="text-[13px] font-normal text-muted">{g.rows.length}</span></h2>
            {g.sub && <p className="text-[13px] text-muted">{g.sub}</p>}
          </div>
          <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
            {g.rows.map((l) => (
          <div key={l.id} className={cx("row-tap group relative flex items-center gap-3 border-t border-line px-5 py-3.5 first:border-t-0 sm:gap-3.5 sm:py-3", l.id === freshId && "bg-accent-soft")}>
            <Link href={`${base}/analytics/${l.id}`} aria-label={`See insights for ${l.title}`} className="absolute inset-0" />
            <span className="pointer-events-none"><LinkIcon l={l} /></span>
            <div className="pointer-events-none flex min-w-0 flex-1 flex-col gap-0.5 lg:w-[330px] lg:flex-none">
              <span className="truncate text-sm font-semibold">{l.title}</span>
              {/* phones: the status sits under the title so the title keeps its room; wider screens show it in its own column */}
              <span className={cx("w-fit rounded-full px-2 py-px text-[11px] font-semibold sm:hidden", l.status === "Active" ? "bg-ok-soft text-ok-ink" : "bg-subtle text-muted")}>{l.status}</span>
              <span className="pointer-events-none flex w-fit min-w-0 max-w-full items-center gap-1.5">
                {/* one button that is the short link and the copy icon together: a 44px tap target that stays inside this line's own width, so it never covers the buttons beside the row */}
                <button type="button" aria-label={copiedId === l.id ? "Copied" : `Copy short link ${l.short.replace(/^https?:\/\//, "")}`} onClick={async () => { if (await copyText(l.short)) { setCopiedId(l.id); setTimeout(() => setCopiedId((c) => (c === l.id ? null : c)), 1800); } }}
                  className={cx("pointer-events-auto relative z-10 -my-3.5 flex min-h-11 min-w-0 items-center gap-1.5 text-xs font-medium sm:-my-1 sm:min-h-0 sm:py-1", copiedId === l.id ? "text-ok-ink" : "text-accent")}>
                  <span className="min-w-0 truncate" title={l.short}>{l.short.replace(/^https?:\/\//, "")}</span>
                  {copiedId === l.id ? <Check size={13} strokeWidth={3} className="shrink-0" /> : <Copy size={13} className="shrink-0 text-muted" />}
                </button>
                {l.locked && <Lock size={12} className="shrink-0 text-muted" aria-label="Password protected" />}
              </span>
            </div>
            <span className="pointer-events-none hidden w-[200px] truncate text-[13px] text-muted xl:block">{l.dest}</span>
            <span className="pointer-events-none flex shrink-0 items-center justify-end gap-2.5 pl-1 lg:w-[80px] lg:justify-start xl:w-[170px]">
              <span className="text-sm font-semibold">{fmtNumber(l.clicks)}</span>
              <span className="hidden xl:block"><RowSpark values={l.spark} /></span>
            </span>
            <span className={cx("pointer-events-none hidden shrink-0 rounded-full px-2 py-[3px] text-xs font-semibold sm:inline", l.status === "Active" ? "bg-ok-soft text-ok-ink" : "bg-subtle text-muted")}>{l.status}</span>
            <span className="relative z-10 ml-auto flex shrink-0 items-center gap-1">
              <button type="button" aria-label="Show QR code" onClick={() => setQr(l)} className="relative hidden h-7 w-7 place-items-center rounded-lg before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] hover:bg-subtle md:grid"><QrCode size={17} /></button>
              <MoreMenu l={l} base={base} demo={demo} onQr={() => setQr(l)} onDelete={() => setDel(l)} />
            </span>
          </div>
            ))}
          </div>
        </section>
      ))}
      {shown.length > visible.length && (
        <button type="button" onClick={() => setLimit((n) => n + 50)} className="mx-auto min-h-11 rounded-full border border-line bg-surface px-5 text-[13px] font-semibold hover:bg-app">Show more ({shown.length - visible.length} more)</button>
      )}
      {del && (
        <div ref={delBox} className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Delete this short link?">
          <button type="button" aria-label="Close" onClick={() => setDel(null)} className="absolute inset-0 bg-ink/40" />
          <div className="rise relative flex w-full flex-col gap-4 rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[480px] sm:rounded-3xl sm:p-7">
            <span className="mx-auto block h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <div>
              <h2 className="font-display text-[24px] font-bold leading-tight">Delete this short link?</h2>
              <p className="mt-2 text-sm text-muted">
                {del.short.replace(/^https?:\/\//, "")} will stop working everywhere you shared it, and its {fmtNumber(del.clicks)} {del.clicks === 1 ? "click" : "clicks"} of history go too.{del.onPage ? " It is used on your page, so its card will lose this link and stop opening anything." : ""}
                {del.status === "Active" ? " Just want a break? Pause it instead." : ""}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <form action={demo ? undefined : deleteLink} onSubmit={(e) => { if (demo) { e.preventDefault(); setDel(null); } }} className="sm:flex-1">
                <input type="hidden" name="id" value={del.id} />
                <SubmitButton pendingText="Deleting…" className="min-h-12 w-full rounded-xl bg-danger px-5 text-sm font-semibold text-white hover:brightness-95">Delete link</SubmitButton>
              </form>
              {del.status === "Active" && (
                <form action={demo ? undefined : toggleLink} onSubmit={(e) => { if (demo) { e.preventDefault(); setDel(null); } }} className="sm:flex-1">
                  <input type="hidden" name="id" value={del.id} /><input type="hidden" name="active" value="false" />
                  <SubmitButton pendingText="Pausing…" className="min-h-12 w-full rounded-xl border border-line bg-surface px-5 text-sm font-semibold hover:bg-subtle">Pause it instead</SubmitButton>
                </form>
              )}
              <button type="button" onClick={() => setDel(null)} className="min-h-12 rounded-xl px-5 text-sm font-semibold text-muted hover:bg-app hover:text-ink sm:flex-none">Cancel</button>
            </div>
          </div>
        </div>
      )}
      {qr && <ShareModal url={qr.short} name={qr.slug} title="Short link QR" onClose={() => setQr(null)} />}
    </>
  );
}
