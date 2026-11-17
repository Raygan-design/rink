"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlignLeft, Camera, Check, ChevronDown, Clock, ExternalLink, Eye, EyeOff, GripVertical, Heart, Hourglass,
  Image as ImageIcon, Link2, Loader2, MapPin, MessageCircle, Music, Palette, Play, Plus, Share2, Smartphone, Trash2, Type, X,
} from "lucide-react";
import {
  addBlock, addLink, deleteBlock, loadSitePreview, reorderBlocks, saveDesign, saveProfile, saveSocials, updateBlock, uploadAvatar, uploadBlockImage,
  type BlockPatch,
} from "@/app/dashboard/editor-actions";
import { BrandTile, brandKeyForUrl } from "@/components/BrandIcon";
import { CopyButton } from "@/components/CopyButton";
import { AddPicker } from "@/components/editor/AddPicker";
import { ShareModal, SocialsEditor } from "@/components/editor/extras";
import { PublicPage } from "@/components/public/PublicPage";
import { FIELDS, LOOKS } from "@/lib/blocks";
import { embedFor } from "@/lib/embeds";
import { videoThumb, wantsSitePreview } from "@/lib/thumbs";
import { shortUrl } from "@/lib/brand";
import { FONTS } from "@/lib/font-stacks";
import { VIBES } from "@/lib/presets";
import { BLOCK_KIND_LABEL, type BlockKind, type BlockRow, type BlockSize, type FontKey, type Layout, type Social, type Theme } from "@/lib/types";
import { cx, fmtNumber, hostOf } from "@/lib/utils";

interface PageState {
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  layout: Layout;
  theme: Theme;
  socials: Social[];
}

type Status = "idle" | "saving" | "saved" | "error";

const KIND_ICON: Record<BlockKind, React.ComponentType<{ size?: number }>> = {
  link: Link2, heading: Type, note: AlignLeft, now: Clock, countdown: Hourglass, whatsapp: MessageCircle,
  tip: Heart, map: MapPin, video: Play, music: Music, photo: ImageIcon,
};

const toLocalInput = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const favicon = (url: string) => `https://www.google.com/s2/favicons?domain=${hostOf(url)}&sz=64`;

export function PageEditor({
  initialPage, initialBlocks, welcome,
}: { initialPage: PageState; initialBlocks: BlockRow[]; welcome?: boolean }) {
  const [page, setPage] = useState<PageState>(initialPage);
  const [blocks, setBlocks] = useState<BlockRow[]>(initialBlocks);
  const [tab, setTab] = useState<"links" | "design">("links");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [banner, setBanner] = useState(Boolean(welcome));
  const [sharing, setSharing] = useState(false);

  const pageRef = useRef(page);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const inflight = useRef(0);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const pending = useRef(new Map<string, BlockPatch>());

  /** Runs a server call and keeps the "Saving… / Saved" indicator honest. */
  const track = useCallback(async <T extends { ok: boolean }>(p: Promise<T>): Promise<T> => {
    inflight.current++;
    setStatus("saving");
    let res: T;
    try {
      res = await p;
    } catch {
      res = { ok: false, error: "Couldn't reach the server. Check your connection." } as unknown as T;
    }
    inflight.current--;
    const r = res as unknown as { ok: boolean; error?: string };
    if (!r.ok) { setStatus("error"); setError(r.error ?? "Something went wrong."); }
    else if (inflight.current === 0) { setStatus("saved"); setError(""); }
    return res;
  }, []);

  const later = useCallback((key: string, fn: () => void, ms = 600) => {
    const t = timers.current.get(key);
    if (t) clearTimeout(t);
    timers.current.set(key, setTimeout(() => { timers.current.delete(key); fn(); }, ms));
  }, []);

  // never lose an edit when someone navigates away right after typing
  useEffect(() => {
    const flushAll = () => {
      timers.current.forEach((t) => clearTimeout(t));
      timers.current.clear();
    };
    const warn = (e: BeforeUnloadEvent) => { if (timers.current.size || inflight.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); flushAll(); };
  }, []);

  // ───── page (profile + design)
  const patchPage = (patch: Partial<PageState>, kind: "profile" | "design") => {
    const next = { ...pageRef.current, ...patch };
    pageRef.current = next;
    setPage(next);
    if (kind === "profile") later("profile", () => track(saveProfile({ display_name: pageRef.current.display_name, bio: pageRef.current.bio })), 700);
    else later("design", () => track(saveDesign({ layout: pageRef.current.layout, theme: pageRef.current.theme })), 350);
  };
  const setSocials = (socials: Social[]) => {
    const next = { ...pageRef.current, socials };
    pageRef.current = next;
    setPage(next);
    track(saveSocials(socials));
  };
  const patchTheme = (patch: Partial<Theme>) => patchPage({ theme: { ...pageRef.current.theme, ...patch } }, "design");

  // ───── blocks
  const patchBlock = (id: string, patch: BlockPatch, save = true) => {
    setBlocks((bs) => bs.map((b) => {
      if (b.id !== id) return b;
      const data = { ...b.data, ...(patch.data ?? {}) };
      if (patch.title !== undefined) data.title = patch.title;
      if (patch.url !== undefined && b.kind === "link") { data.preview = ""; if (data.thumb === "site") data.thumb = "icon"; }
      return {
        ...b, data,
        size: patch.size ?? b.size,
        visible: patch.visible ?? b.visible,
        link: b.link ? {
          ...b.link,
          title: patch.title !== undefined ? patch.title : b.link.title,
          destination: patch.url !== undefined ? patch.url : b.link.destination,
        } : b.link,
      };
    }));
    if (!save) return;
    const merged: BlockPatch = { ...(pending.current.get(id) ?? {}), ...patch, data: { ...(pending.current.get(id)?.data ?? {}), ...(patch.data ?? {}) } };
    pending.current.set(id, merged);
    // toggles and size changes save at once, typing waits for a pause
    const instant = patch.visible !== undefined || patch.size !== undefined;
    later(`b:${id}`, () => {
      const p = pending.current.get(id);
      pending.current.delete(id);
      if (p) track(updateBlock(id, p));
    }, instant ? 0 : 650);
  };

  const removeBlock = async (id: string) => {
    const keep = blocks;
    setBlocks((bs) => bs.filter((b) => b.id !== id));
    const r = await track(deleteBlock(id));
    if (!r.ok) setBlocks(keep);
  };

  const persistOrder = (list: BlockRow[]) => track(reorderBlocks(list.map((b) => b.id)));

  const move = (id: string, dir: -1 | 1) => {
    const i = blocks.findIndex((b) => b.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= blocks.length) return;
    const next = [...blocks];
    [next[i], next[j]] = [next[j], next[i]];
    setBlocks(next);
    persistOrder(next);
  };

  // drag and drop
  const [armed, setArmed] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);
  const onDragEnter = (overId: string) => {
    const from = dragId.current;
    if (!from || from === overId) return;
    setBlocks((bs) => {
      const a = bs.findIndex((b) => b.id === from), b = bs.findIndex((x) => x.id === overId);
      if (a < 0 || b < 0) return bs;
      const next = [...bs];
      const [item] = next.splice(a, 1);
      next.splice(b, 0, item);
      return next;
    });
  };

  // ───── website picture: looked up after a link is added; the server saves it, this just shows it
  const [finding, setFinding] = useState<string | null>(null);
  const findPreview = async (id: string, choose = false): Promise<"found" | "none" | "error"> => {
    setFinding(id);
    const r = await loadSitePreview(id, choose);
    setFinding((cur) => (cur === id ? null : cur));
    if (!r.ok) return "error";
    if (!r.preview) return "none";
    setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, data: { ...b.data, preview: r.preview as string, ...(r.applied ? { thumb: "site" } : {}) } } : b)));
    return "found";
  };

  // ───── add
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);
  const pickerApi = {
    addLink: async (url: string, title: string) => {
      const r = await track(addLink({ url, title }));
      if (r.ok && "block" in r) {
        setBlocks((bs) => [r.block, ...bs]);
        if (wantsSitePreview(url)) findPreview(r.block.id);
        return null;
      }
      return !r.ok ? (r as { error: string }).error : "Couldn't add that.";
    },
    addBlock: async (kind: BlockKind, data?: Record<string, string>) => {
      const r = await track(addBlock(kind, data));
      if (r.ok && "block" in r) { setBlocks((bs) => [r.block, ...bs]); return null; }
      return !r.ok ? (r as { error: string }).error : "Couldn't add that.";
    },
  };

  const publicUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/${page.username}`;

  return (
    <div className="mx-auto max-w-6xl">
      <AddPicker open={picking} onClose={closePicker} api={pickerApi} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-bold md:text-4xl">Page</h1>
          <p className="mt-1.5 text-sm text-muted">Everything you change shows up on the right and saves itself.</p>
        </div>
        <SaveStatus status={status} error={error} />
        <a href={`/${page.username}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold hover:bg-subtle">
          <ExternalLink size={16} /> View page
        </a>
        <button onClick={() => setSharing(true)} className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95">
          <Share2 size={16} /> Share
        </button>
      </div>

      {banner && (
        <div className="mb-5 flex flex-wrap items-center gap-4 rounded-[20px] bg-gradient-to-br from-accent to-[#C2410C] p-5 text-white">
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-bold">Your page is live 🎉</p>
            <p className="mt-0.5 text-sm text-white/85">Add your link to your Instagram and TikTok bios to start getting clicks.</p>
          </div>
          <div className="flex items-center gap-1 rounded-2xl bg-white py-1.5 pl-4 pr-2 text-ink">
            <span className="font-display text-sm font-bold">{publicUrl.replace(/^https?:\/\//, "")}</span>
            <CopyButton text={publicUrl} label="Copy" className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-1.5 text-white" />
          </div>
          <button aria-label="Dismiss" onClick={() => setBanner(false)} className="rounded-lg p-1.5 text-white/80 hover:bg-white/15"><X size={18} /></button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          {/* profile */}
          <section className="flex items-start gap-4 rounded-[20px] border border-line bg-surface p-5">
            <AvatarUpload
              url={page.avatar_url} name={page.display_name || page.username} accent={page.theme.accent}
              onUploaded={(u) => { pageRef.current = { ...pageRef.current, avatar_url: u }; setPage(pageRef.current); }}
              track={track}
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              <input
                value={page.display_name} maxLength={60} placeholder="Your name"
                onChange={(e) => patchPage({ display_name: e.target.value }, "profile")}
                className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 font-display text-xl font-bold hover:border-line focus:border-ink"
              />
              <textarea
                value={page.bio} maxLength={160} rows={2} placeholder="Add a short bio"
                onChange={(e) => patchPage({ bio: e.target.value }, "profile")}
                className="w-full resize-none rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm text-muted hover:border-line focus:border-ink"
              />
            </div>
          </section>

          <SocialsEditor socials={page.socials} onChange={setSocials} />

          {/* tabs */}
          <div className="inline-flex rounded-xl bg-subtle p-1">
            {(["links", "design"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={cx("rounded-lg px-5 py-2 text-sm", tab === t ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>
                {t === "links" ? "Links" : "Design"}
              </button>
            ))}
          </div>

          {tab === "links" && (
            <div className="space-y-4">
              <button type="button" onClick={() => setPicking(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-ink py-4 text-[15px] font-semibold text-white hover:opacity-90">
                <Plus size={19} /> Add
              </button>

              {blocks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
                  <p className="text-sm font-semibold">Nothing on your page yet</p>
                  <p className="mt-1 text-xs text-muted">Tap Add to put your Instagram, a video, your WhatsApp or anything else on it.</p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {blocks.map((b, i) => (
                    <BlockCard
                      key={b.id} block={b} layout={page.layout} first={i === 0} last={i === blocks.length - 1}
                      open={openId === b.id} onToggle={() => setOpenId(openId === b.id ? null : b.id)}
                      onPatch={(p) => patchBlock(b.id, p)} onDelete={() => removeBlock(b.id)} onMove={(d) => move(b.id, d)}
                      armed={armed === b.id} onArm={(v) => setArmed(v ? b.id : null)}
                      onDragStart={() => { dragId.current = b.id; }}
                      onDragEnter={() => onDragEnter(b.id)}
                      onDragEnd={() => { dragId.current = null; setArmed(null); persistOrder(blocksRef.current); }}
                      track={track} finding={finding === b.id} onFind={() => findPreview(b.id, true)}
                    />
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === "design" && <DesignPanel page={page} onLayout={(l) => patchPage({ layout: l }, "design")} onTheme={patchTheme} track={track} />}
        </div>

        {/* live preview */}
        <aside className={cx("xl:block", showPreview ? "fixed inset-0 z-40 grid place-items-center overflow-auto bg-ink/60 p-4 xl:static xl:bg-transparent xl:p-0" : "hidden")}>
          <div className="xl:sticky xl:top-8">
            <p className="mx-auto mb-3 hidden w-fit rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold xl:block"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-ok" />Live preview</p>
            <div className="relative mx-auto w-[340px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink xl:w-[360px]">
              <div className="h-[680px] overflow-y-auto rounded-[36px] xl:h-[720px]">
                <PublicPage page={page} blocks={blocks} preview />
              </div>
            </div>
            <button onClick={() => setShowPreview(false)} className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-surface px-5 py-2.5 text-sm font-semibold xl:hidden"><X size={16} /> Close preview</button>
          </div>
        </aside>
      </div>

      {sharing && <ShareModal url={`${window.location.origin}/${page.username}`} name={page.display_name || page.username} onClose={() => setSharing(false)} />}

      <button onClick={() => setShowPreview(true)} className="fixed bottom-24 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-xl xl:hidden">
        <Smartphone size={16} /> Preview
      </button>
    </div>
  );
}

function SaveStatus({ status, error }: { status: Status; error: string }) {
  if (status === "saving") return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted"><Loader2 size={14} className="animate-spin" /> Saving…</span>;
  if (status === "saved") return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ok"><Check size={14} /> Saved</span>;
  if (status === "error") return <span role="alert" className="max-w-xs text-xs font-medium text-danger">{error}</span>;
  return null;
}

function AvatarUpload({
  url, name, accent, onUploaded, track,
}: { url: string | null; name: string; accent: string; onUploaded: (u: string) => void; track: <T extends { ok: boolean }>(p: Promise<T>) => Promise<T> }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" onClick={() => input.current?.click()} aria-label="Change profile photo"
      className="group relative grid h-[72px] w-[72px] shrink-0 place-items-center overflow-hidden rounded-full text-2xl font-bold text-white" style={{ background: accent }}>
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt="" className="h-full w-full object-cover" />
        : (name || "?").slice(0, 1).toUpperCase()}
      <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition group-hover:opacity-100">
        {busy ? <Loader2 size={20} className="animate-spin" /> : <Camera size={20} />}
      </span>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          const fd = new FormData(); fd.set("file", file);
          const r = await track(uploadAvatar(fd));
          setBusy(false);
          if (r.ok && "url" in r) onUploaded((r as { url: string }).url);
          e.target.value = "";
        }} />
    </button>
  );
}

interface CardProps {
  block: BlockRow; layout: Layout; first: boolean; last: boolean; open: boolean;
  onToggle: () => void; onPatch: (p: BlockPatch) => void; onDelete: () => void; onMove: (d: -1 | 1) => void;
  armed: boolean; onArm: (v: boolean) => void; onDragStart: () => void; onDragEnter: () => void; onDragEnd: () => void;
  track: <T extends { ok: boolean }>(p: Promise<T>) => Promise<T>;
  finding: boolean; onFind: () => Promise<"found" | "none" | "error">;
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-6 w-10 shrink-0 rounded-full transition", on ? "bg-ok" : "bg-line")}>
      <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

const HINT: Partial<Record<BlockKind, string>> = {
  video: "Paste a YouTube, Vimeo or TikTok link and it plays right on your page.",
  music: "Paste a Spotify, Apple Music or SoundCloud link and it plays right on your page.",
  tip: "Paste your Paystack, Flutterwave, Selar or any payment link.",
};

function BlockCard(p: CardProps) {
  const { block: b } = p;
  const Icon = KIND_ICON[b.kind];
  const isLink = b.kind === "link";
  const fields = FIELDS[b.kind];
  const titleField = fields.find((f) => f.key === "title");
  const restFields = fields.filter((f) => f.key !== "title");

  return (
    <li
      id={`block-${b.id}`}
      draggable={p.armed}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; p.onDragStart(); }}
      onDragEnter={p.onDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragEnd={p.onDragEnd}
      className={cx("rounded-2xl border border-line bg-surface", !b.visible && "opacity-60")}
    >
      <div className="flex items-start gap-1.5 p-3 pl-1.5">
        <div className="flex flex-col items-center pt-1">
          <button type="button" aria-label="Drag to reorder" onMouseDown={() => p.onArm(true)} onMouseUp={() => p.onArm(false)} onTouchStart={() => p.onArm(false)}
            className="cursor-grab rounded-md p-1.5 text-muted/60 hover:bg-app hover:text-ink active:cursor-grabbing"><GripVertical size={18} /></button>
        </div>

        <div className="min-w-0 flex-1">
          {isLink ? (
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {b.link && (brandKeyForUrl(b.link.destination) ? <BrandTile k={brandKeyForUrl(b.link.destination)!} size={22} radius={7} /> : <img src={favicon(b.link.destination)} alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 rounded" />)}
                <input value={b.data.title ?? ""} onChange={(e) => p.onPatch({ title: e.target.value })} placeholder="Title" aria-label="Link title"
                  className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-[15px] font-semibold hover:border-line focus:border-ink" />
              </div>
              <input value={b.link?.destination ?? ""} onChange={(e) => p.onPatch({ url: e.target.value })} placeholder="https://…" aria-label="Link address" inputMode="url"
                className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-muted hover:border-line focus:border-ink focus:text-ink" />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><Icon size={16} /></span>
                {titleField ? (
                  <input value={b.data.title ?? ""} onChange={(e) => p.onPatch({ title: e.target.value })} placeholder={titleField.label} aria-label={titleField.label}
                    className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-[15px] font-semibold hover:border-line focus:border-ink" />
                ) : (
                  <span className="text-sm font-semibold">{BLOCK_KIND_LABEL[b.kind]}</span>
                )}
              </div>
              {restFields.length > 0 && (
                <div className="space-y-2.5 pl-10">
                  {restFields.map((f) => (
                    <FieldInput key={f.key} def={f} value={b.data[f.key] ?? ""} onChange={(v) => p.onPatch({ data: { [f.key]: v } })} track={p.track} />
                  ))}
                  {HINT[b.kind] && <p className="text-[11px] text-muted">{HINT[b.kind]}</p>}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 pt-0.5">
          <Switch on={b.visible} onChange={(v) => p.onPatch({ visible: v })} label={b.visible ? "Hide" : "Show"} />
        </div>
      </div>

      <div className="flex items-center gap-1 px-3 pb-2 pt-0 pl-12 text-muted">
        {b.link && (
          <>
            <CopyButton text={shortUrl(b.link.slug)} label="Copy short link" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-muted hover:bg-app hover:text-ink" />
            <a href={`/dashboard/analytics/${b.link_id}`} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-app hover:text-ink">
              <span className="font-display text-sm font-bold text-ink">{fmtNumber(b.clicks ?? 0)}</span> {(b.clicks ?? 0) === 1 ? "click" : "clicks"}
            </a>
          </>
        )}
        <button type="button" onClick={p.onToggle} className={cx("inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-app hover:text-ink", p.open && "bg-app text-ink")}><Palette size={14} /> Customise{b.data.bg && <i className="ml-1 inline-block h-2.5 w-2.5 rounded-full border border-black/10" style={{ background: b.data.bg }} />}</button>
        <span className="flex-1" />
        <button type="button" aria-label="Move up" disabled={p.first} onClick={() => p.onMove(-1)} className="rounded-lg p-1.5 hover:bg-app disabled:opacity-30">↑</button>
        <button type="button" aria-label="Move down" disabled={p.last} onClick={() => p.onMove(1)} className="rounded-lg p-1.5 hover:bg-app disabled:opacity-30">↓</button>
        <button type="button" aria-label="Delete" onClick={p.onDelete} className="rounded-lg p-1.5 text-danger hover:bg-app"><Trash2 size={16} /></button>
      </div>

      {p.open && b.kind !== "heading" && <StylePanel block={b} layout={p.layout} onPatch={p.onPatch} track={p.track} finding={p.finding} onFind={p.onFind} />}
    </li>
  );
}

function MiniLook({ value }: { value: string }) {
  const frame = "grid h-[62px] w-full max-w-[112px] place-content-center justify-items-center gap-1.5 rounded-xl";
  if (value === "classic") return <span className={cx(frame, "bg-subtle")}><span className="flex items-center gap-1.5"><i className="block h-3.5 w-3.5 rounded-full bg-line" /><i className="block h-1.5 w-14 rounded-full bg-line" /></span></span>;
  if (value === "card") return <span className={cx(frame, "bg-subtle")}><i className="block h-8 w-20 rounded-md bg-[#CFE3FF]" /><i className="block h-1.5 w-12 rounded-full bg-line" /></span>;
  if (value === "bold") return <span className={cx(frame, "bg-accent")}><i className="block h-2 w-14 rounded-full bg-white" /><i className="block h-1.5 w-9 rounded-full bg-white/60" /></span>;
  if (value === "player") return <span className={cx(frame, "bg-ink")}><Play size={16} className="text-white" /></span>;
  if (value === "square") return <span className={cx(frame, "bg-subtle")}><i className="block h-9 w-9 rounded-lg bg-line" /></span>;
  if (value === "round") return <span className={cx(frame, "bg-subtle")}><i className="block h-9 w-9 rounded-full bg-line" /></span>;
  return <span className={cx(frame, "bg-subtle")}><i className="block h-7 w-20 rounded-lg bg-line" /></span>;
}

/** The page grid has two columns. The orange block is how much of it this card takes. */
function SizeDiagram({ cols, rows }: { cols: number; rows: number }) {
  return (
    <span className="relative block h-[52px] w-[52px]" aria-hidden>
      {[0, 1, 2, 3].map((i) => <i key={i} className="absolute block h-6 w-6 rounded-md bg-line" style={{ left: (i % 2) * 28, top: Math.floor(i / 2) * 28 }} />)}
      <i className="absolute block rounded-md bg-accent" style={{ left: 0, top: 0, width: cols * 24 + (cols - 1) * 4, height: rows * 24 + (rows - 1) * 4 }} />
    </span>
  );
}

const SIZE_OPTIONS: { value: BlockSize; label: string; hint: string; cols: number; rows: number }[] = [
  { value: "s", label: "Small", hint: "Half a row", cols: 1, rows: 1 },
  { value: "w", label: "Wide", hint: "A full row", cols: 2, rows: 1 },
  { value: "t", label: "Tall", hint: "Half a row, two high", cols: 1, rows: 2 },
  { value: "l", label: "Large", hint: "Full row, two high", cols: 2, rows: 2 },
];

const QUICK_BG = ["#14130F", "#FFFFFF", "#FF5A36", "#FFD23F", "#1ED760", "#3B82F6", "#8B5CF6", "#EC4899"];
const QUICK_FG = ["#FFFFFF", "#14130F", "#FF5A36", "#FFD23F"];

function Swatches({ label, value, options, onPick }: { label: string; value?: string; options: string[]; onPick: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-[84px] text-xs font-semibold">{label}</span>
      {options.map((c) => (
        <button key={c} type="button" aria-label={`${label} ${c}`} onClick={() => onPick(c)}
          className={cx("h-7 w-7 rounded-full border", (value ?? "").toUpperCase() === c ? "border-[3px] border-ink" : "border-line")} style={{ background: c }} />
      ))}
      <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-1.5 pr-3 text-[11px] font-semibold">
        <span className="relative h-[18px] w-[18px] overflow-hidden rounded-full" style={{ background: value || "conic-gradient(#ff4d4d, #ffd23f, #1ed760, #3b82f6, #8b5cf6, #ff4d4d)" }}>
          <input type="color" value={value || "#FFFFFF"} onChange={(e) => onPick(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </span>
        Custom
      </label>
    </div>
  );
}

function StylePanel({ block: b, layout, onPatch, track, finding = false, onFind }: { block: BlockRow; layout: Layout; onPatch: (p: BlockPatch) => void; track: <T extends { ok: boolean }>(p: Promise<T>) => Promise<T>; finding?: boolean; onFind?: () => Promise<"found" | "none" | "error"> }) {
  const [uploading, setUploading] = useState(false);
  const [findNote, setFindNote] = useState("");
  const target = b.link?.destination ?? b.data.url;
  const thumb = videoThumb(target);
  const canPicture = ["link", "video", "music", "whatsapp", "tip", "map"].includes(b.kind);
  const pictureNow = b.data.thumb || (b.kind === "video" && thumb ? "video" : "icon");
  const canSite = b.kind === "link" && wantsSitePreview(target);
  const sitePic = b.data.preview || "";
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    const fd = new FormData(); fd.set("file", file);
    const r = await track(uploadBlockImage(fd));
    setUploading(false);
    if (r.ok && "url" in r) onPatch({ data: { image: (r as { url: string }).url, thumb: "image" } });
  };
  const canEmbed = (b.kind === "video" || b.kind === "music") && !!embedFor(b.data.url);
  const looks = (LOOKS[b.kind] ?? []).filter((l) => l.value !== "player" || canEmbed);
  // Unset follows the layout: slim rows in a list, big tiles in bento.
  const auto = (b.kind === "video" || b.kind === "music") && canEmbed ? "player" : b.kind === "photo" ? "wide" : layout === "bento" ? "card" : "classic";
  const current = b.data.look || auto;
  const bg = b.data.bg, fg = b.data.fg;
  return (
    <div className="space-y-4 border-t border-line p-4 pl-12">
      {layout === "bento" && b.kind !== "heading" && (
        <div>
          <p className="mb-2 text-xs font-semibold">Size on your page <span className="font-normal text-muted">how much room this card takes</span></p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {SIZE_OPTIONS.map((o) => {
              const on = (b.size === "full" ? "w" : b.size) === o.value;
              return (
                <button key={o.value} type="button" onClick={() => onPatch({ size: o.value })} aria-pressed={on}
                  className={cx("flex flex-col items-center gap-2 rounded-2xl border bg-surface px-2.5 py-3 text-center", on ? "border-2 border-ink" : "border-line hover:bg-app")}>
                  <SizeDiagram cols={o.cols} rows={o.rows} />
                  <span className={cx("text-[13px]", on ? "font-semibold" : "font-medium")}>{o.label}</span>
                  <span className="text-[11px] leading-snug text-muted">{o.hint}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {looks.length > 1 && (
        <div>
          <p className="mb-2 text-xs font-semibold">Style <span className="font-normal text-muted">what the card looks like</span></p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {looks.map((l) => (
              <button key={l.value} type="button" onClick={() => onPatch({ data: { look: l.value === auto ? "" : l.value } })} aria-pressed={current === l.value}
                className={cx("flex flex-col items-center gap-2 rounded-2xl border bg-surface px-2.5 py-3 text-center", current === l.value ? "border-2 border-ink" : "border-line hover:bg-app")}>
                <MiniLook value={l.value} />
                <span className={cx("text-[13px]", current === l.value ? "font-semibold" : "font-medium")}>{l.label}</span>
                <span className="text-[11px] leading-snug text-muted">{l.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {canPicture && (
        <div>
          <p className="mb-2 text-xs font-semibold">Picture <span className="font-normal text-muted">shown on the card</span></p>
          <div className="flex flex-wrap items-start gap-2.5">
            <button type="button" onClick={() => onPatch({ data: { thumb: "icon" } })}
              className={cx("flex w-[116px] flex-col items-center gap-2 rounded-2xl border bg-surface px-2 pb-2.5 pt-3 text-xs font-medium", pictureNow === "icon" ? "border-2 border-ink font-semibold" : "border-line text-muted hover:bg-app")}>
              <span className="grid h-[54px] w-full place-items-center rounded-xl bg-app"><Link2 size={20} /></span>Icon
            </button>
            {canSite && sitePic && (
              <div className={cx("flex w-[116px] flex-col items-center gap-1.5 rounded-2xl border bg-surface px-2 pb-2 pt-3 text-xs font-medium", pictureNow === "site" ? "border-2 border-ink font-semibold" : "border-line text-muted")}>
                <button type="button" onClick={() => onPatch({ data: { thumb: "site" } })} className="flex w-full flex-col items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sitePic} alt="" className="h-[54px] w-full rounded-xl object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = "hidden"; }} />
                  Website preview
                </button>
                <button type="button" onClick={() => { onPatch({ data: { preview: "", ...(pictureNow === "site" ? { thumb: "icon" } : {}) } }); setFindNote(""); }}
                  className="text-[11px] font-semibold text-[#C2371A] hover:underline">Remove</button>
              </div>
            )}
            {canSite && !sitePic && onFind && (
              <button type="button" disabled={finding}
                onClick={async () => { setFindNote(""); const r = await onFind(); setFindNote(r === "found" ? "" : r === "none" ? "This website doesn’t offer a picture." : "Couldn’t look just now. Try again."); }}
                className="flex w-[116px] flex-col items-center gap-2 rounded-2xl border border-dashed border-line bg-surface px-2 pb-2.5 pt-3 text-xs font-medium text-muted hover:bg-app disabled:opacity-70">
                <span className="grid h-[54px] w-full place-items-center rounded-xl bg-app">{finding ? <Loader2 size={18} className="animate-spin" /> : <Link2 size={18} />}</span>
                {finding ? "Looking…" : "Find website picture"}
              </button>
            )}
            {thumb && (
              <button type="button" onClick={() => onPatch({ data: { thumb: "video" } })}
                className={cx("flex w-[116px] flex-col items-center gap-2 rounded-2xl border bg-surface px-2 pb-2.5 pt-3 text-xs font-medium", pictureNow === "video" ? "border-2 border-ink font-semibold" : "border-line text-muted hover:bg-app")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb} alt="" className="h-[54px] w-full rounded-xl object-cover" />Video thumbnail
              </button>
            )}
            <label className={cx("flex w-[116px] cursor-pointer flex-col items-center gap-2 rounded-2xl border bg-surface px-2 pb-2.5 pt-3 text-xs font-medium", pictureNow === "image" ? "border-2 border-ink font-semibold" : "border-line text-muted hover:bg-app")}>
              {b.data.image
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={b.data.image} alt="" className="h-[54px] w-full rounded-xl object-cover" />
                : <span className="grid h-[54px] w-full place-items-center rounded-xl border border-dashed border-line text-muted">{uploading ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}</span>}
              {b.data.image ? "My image" : "Upload image"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </div>
          <p className="mt-2 text-[11px] text-muted">{findNote ? `${findNote} ` : ""}{thumb ? "Video links pick up their thumbnail on their own. " : canSite ? "We look for the website’s own picture when you add a link. " : ""}Square images look best. PNG, JPG or WebP up to 5 MB.</p>
        </div>
      )}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold">Colours <span className="font-normal text-muted">leave empty to follow your theme</span></p>
        <Swatches label="Background" value={bg} options={QUICK_BG} onPick={(c) => onPatch({ data: { bg: c } })} />
        <Swatches label="Text" value={fg} options={QUICK_FG} onPick={(c) => onPatch({ data: { fg: c } })} />
        {(bg || fg) && <button type="button" onClick={() => onPatch({ data: { bg: "", fg: "" } })} className="text-xs font-semibold text-accent">Reset to theme</button>}
      </div>
    </div>
  );
}

function FieldInput({
  def, value, onChange, track,
}: { def: (typeof FIELDS)[BlockKind][number]; value: string; onChange: (v: string) => void; track: <T extends { ok: boolean }>(p: Promise<T>) => Promise<T> }) {
  const cls = "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm focus:border-ink";
  const [busy, setBusy] = useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold">{def.label}</span>
      {def.type === "textarea" ? (
        <textarea value={value} rows={3} maxLength={300} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} className={cx(cls, "resize-none")} />
      ) : def.type === "select" ? (
        <select value={value || def.options?.[0]?.value} onChange={(e) => onChange(e.target.value)} className={cls}>
          {def.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : def.type === "datetime" ? (
        <input type="datetime-local" value={toLocalInput(value)} className={cls}
          onChange={(e) => { const d = new Date(e.target.value); if (!Number.isNaN(d.getTime())) onChange(d.toISOString()); }} />
      ) : def.type === "image" ? (
        <span className="flex items-center gap-3">
          {value
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={value} alt="" className="h-14 w-14 rounded-xl object-cover" />
            : <span className="grid h-14 w-14 place-items-center rounded-xl bg-app text-muted"><ImageIcon size={20} /></span>}
          <span className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-semibold hover:bg-subtle">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />} {value ? "Change photo" : "Upload a photo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setBusy(true);
              const fd = new FormData(); fd.set("file", file);
              const r = await track(uploadBlockImage(fd));
              setBusy(false);
              if (r.ok && "url" in r) onChange((r as { url: string }).url);
              e.target.value = "";
            }} />
          </span>
        </span>
      ) : (
        <input value={value} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} className={cls} />
      )}
    </label>
  );
}

function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface p-2 pr-3.5">
      <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-black/10" style={{ background: value }}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </span>
      <span className="min-w-0 flex-1"><span className="block text-xs font-semibold">{label}</span><span className="text-[11px] uppercase text-muted">{value}</span></span>
    </label>
  );
}

function DesignPanel({
  page, onLayout, onTheme, track,
}: { page: PageState; onLayout: (l: Layout) => void; onTheme: (t: Partial<Theme>) => void; track: <T extends { ok: boolean }>(p: Promise<T>) => Promise<T> }) {
  const t = page.theme;
  const [busyBg, setBusyBg] = useState(false);
  return (
    <div className="space-y-6">
      <Section title="Layout">
        <div className="grid gap-2.5 sm:grid-cols-3">
          {([["list", "List", "A clean stack of buttons"], ["bento", "Bento", "Tiles in any size"], ["featured", "Featured", "One highlight, then buttons"]] as const).map(([k, n, d]) => (
            <button key={k} type="button" onClick={() => onLayout(k)}
              className={cx("rounded-2xl border bg-surface p-3.5 text-left", page.layout === k ? "border-accent ring-2 ring-accent" : "border-line hover:border-ink/30")}>
              <span className="block text-sm font-semibold">{n}</span><span className="mt-0.5 block text-xs text-muted">{d}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Background">
        <div className="flex rounded-xl bg-subtle p-1">
          {([["solid", "Colour"], ["gradient", "Gradient"], ["image", "Photo"]] as const).map(([k, n]) => (
            <button key={k} type="button" onClick={() => onTheme({ bgMode: k, ...(k === "gradient" && !t.bg2 ? { bg2: t.accent } : {}) })}
              className={cx("flex-1 rounded-lg px-2 py-2 text-xs", (t.bgMode ?? "solid") === k ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>{n}</button>
          ))}
        </div>
        {t.bgMode === "gradient" && (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <ColourField label="Top colour" value={t.bg} onChange={(v) => onTheme({ bg: v })} />
            <ColourField label="Bottom colour" value={t.bg2 ?? t.accent} onChange={(v) => onTheme({ bg2: v })} />
          </div>
        )}
        {t.bgMode === "image" && (
          <div className="mt-3 flex items-center gap-3">
            {t.bgImage
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={t.bgImage} alt="" className="h-16 w-16 rounded-xl object-cover" />
              : <span className="grid h-16 w-16 place-items-center rounded-xl bg-app text-muted"><ImageIcon size={22} /></span>}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-semibold hover:bg-subtle">
              {busyBg ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />} {t.bgImage ? "Change photo" : "Upload a photo"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusyBg(true);
                const fd = new FormData(); fd.set("file", file);
                const r = await track(uploadBlockImage(fd));
                setBusyBg(false);
                if (r.ok && "url" in r) onTheme({ bgImage: (r as { url: string }).url, bgMode: "image" });
                e.target.value = "";
              }} />
            </label>
          </div>
        )}
      </Section>

      <Section title="Buttons">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold">Style</p>
            <div className="flex rounded-xl bg-subtle p-1">
              {([["solid", "Solid"], ["outline", "Outline"], ["soft", "Soft"]] as const).map(([k, n]) => (
                <button key={k} type="button" onClick={() => onTheme({ btnStyle: k })}
                  className={cx("flex-1 rounded-lg px-2 py-2 text-xs", (t.btnStyle ?? "solid") === k ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold">Shadow</p>
            <div className="flex rounded-xl bg-subtle p-1">
              {([["none", "None"], ["soft", "Soft"], ["hard", "Hard"]] as const).map(([k, n]) => (
                <button key={k} type="button" onClick={() => onTheme({ shadow: k })}
                  className={cx("flex-1 rounded-lg px-2 py-2 text-xs", (t.shadow ?? "none") === k ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>{n}</button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section title="Colours">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <ColourField label="Background" value={t.bg} onChange={(v) => onTheme({ bg: v })} />
          <ColourField label="Text" value={t.text} onChange={(v) => onTheme({ text: v })} />
          <ColourField label="Accent" value={t.accent} onChange={(v) => onTheme({ accent: v })} />
          <ColourField label="Buttons" value={t.button} onChange={(v) => onTheme({ button: v })} />
          <ColourField label="Button text" value={t.buttonText} onChange={(v) => onTheme({ buttonText: v })} />
        </div>
      </Section>

      <Section title="Shape and font">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold">Corners</p>
            <div className="flex rounded-xl bg-subtle p-1">
              {([["Square", 0], ["Slight", 8], ["Round", 18], ["Pill", 32]] as const).map(([n, r]) => (
                <button key={n} type="button" onClick={() => onTheme({ radius: r })}
                  className={cx("flex-1 rounded-lg px-2 py-2 text-xs", t.radius === r ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>{n}</button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="mb-2 block text-xs font-semibold">Font</span>
            <select value={t.font} onChange={(e) => onTheme({ font: e.target.value as FontKey })} className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm">
              {Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
            </select>
          </label>
        </div>
      </Section>

      <Section title="Start from a look" sub="Replaces your colours, font and corners with a ready-made set.">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {VIBES.map((v) => {
            const on = t.bg === v.theme.bg && t.button === v.theme.button && t.font === v.theme.font;
            return (
              <button key={v.key} type="button" onClick={() => onTheme(v.theme)}
                className={cx("rounded-2xl border bg-surface p-2.5 text-left", on ? "border-accent ring-2 ring-accent" : "border-line hover:border-ink/30")}>
                <span className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl p-2" style={{ background: v.theme.bg }}>
                  <i className="block h-3 w-3 rounded-full" style={{ background: v.theme.accent }} />
                  <i className="block h-2.5 w-full rounded" style={{ background: v.theme.button, borderRadius: Math.min(v.theme.radius, 8) }} />
                  <i className="block h-2.5 w-full rounded" style={{ background: v.theme.button, borderRadius: Math.min(v.theme.radius, 8) }} />
                </span>
                <span className="mt-2 block px-0.5 text-[13px] font-semibold">{v.name}</span>
              </button>
            );
          })}
        </div>
      </Section>

    </div>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[20px] border border-line bg-surface p-5">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
