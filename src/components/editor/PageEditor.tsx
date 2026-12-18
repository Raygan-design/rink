"use client";

import { whyFailed } from "@/lib/failed";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlignLeft, ArrowDown, ArrowUp, Camera, Check, ChevronLeft, ChevronRight, Clock, Copy, ExternalLink, Eye, EyeOff, GripVertical, Heart, Hourglass, Move,
  ChevronDown, ClipboardList, Image as ImageIcon, Link2, Loader2, Lock, MapPin, MessageCircle, Music, Play, Plus, Redo2, RefreshCw, Share2, Trash2, Type, Undo2, X,
} from "lucide-react";
import {
  addBlock, addLink, deleteBlock, duplicateBlock, loadSitePreview, reorderBlocks, restoreBlock, saveDesign, saveProfile, saveSocials, updateBlock, uploadAvatar, uploadBlockImage,
  type BlockPatch,
} from "@/app/dashboard/editor-actions";
import { BrandGlyph, BrandTile, brandKeyForUrl, RealBrandIcon } from "@/components/BrandIcon";
import { CopyButton } from "@/components/CopyButton";
import { LockTag, usePlanLock } from "@/components/plan/PlanLock";
import { CARD_LOCK, LOCKS, lockForRefusal } from "@/lib/plan-copy";
import { fontNeeds, fontOpen, presetFont } from "@/lib/font-access";
import { AddPicker, addPasted } from "@/components/editor/AddPicker";
import type { BillingProps } from "@/components/settings/BillingScreen";
import { BottomSheet, type Snap } from "@/components/BottomSheet";
import { MobileDock, TOOLS, type ToolKey } from "@/components/editor/MobileDock";
import { useCardDrag } from "@/components/editor/useCardDrag";
import { useHistory, useUndoKeys } from "@/components/editor/useHistory";
import { ShareModal, SocialsEditor } from "@/components/editor/extras";
import { StatusPill } from "@/components/forms/FormsTable";
import { Switch as Toggle } from "@/components/forms/ui";
import { useCrop, type CropShape } from "@/components/PhotoCrop";
import { PublicPage } from "@/components/public/PublicPage";
import { PreviewAs, previewFor, SmartPanel, type Visitor } from "@/components/smart/SmartEditor";
import { saveRules } from "@/app/dashboard/smart/actions";
import type { SmartRule } from "@/lib/smart";
import { COUNTRY_CODES, FIELDS, isUnfinished, LOOKS, normalisePhone } from "@/lib/blocks";
import { embedFor } from "@/lib/embeds";
import { videoThumb, wantsSitePreview } from "@/lib/thumbs";
import { shortUrl } from "@/lib/brand";
import { LINK_PLATFORMS, platformByKey, titleFor } from "@/lib/platforms";
import { MAX_SOCIALS } from "@/lib/socials";
import { FONTS, FONT_ORDER } from "@/lib/font-stacks";
import { PAGE_COLOURS, VIBES } from "@/lib/presets";
import { BLOCK_KIND_LABEL, isHalfWidth, type BlockKind, type BlockRow, type BlockSize, type FontKey, type Layout, type Social, type Theme } from "@/lib/types";
import { contrast, cx, fmtNumber, hostOf, readableOn } from "@/lib/utils";

interface PageState {
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  layout: Layout;
  theme: Theme;
  socials: Social[];
}

export interface FormChoice { id: string; title: string; slug: string; status: "draft" | "open" | "closed"; answers?: number; unread?: number }
type Status = "idle" | "saving" | "saved" | "error";
type Mode = "content" | "design" | "smart";
type Track = <T extends { ok: boolean }>(p: Promise<T>) => Promise<T>;
interface Toast { id: number; text: string; action?: { label: string; run: () => void } }

const KIND_ICON: Record<BlockKind, React.ComponentType<{ size?: number }>> = {
  link: Link2, heading: Type, note: AlignLeft, now: Clock, countdown: Hourglass, whatsapp: MessageCircle,
  tip: Heart, map: MapPin, video: Play, music: Music, photo: ImageIcon, form: ClipboardList,
};

/** The crop shape that matches a card: tall cards tall, wide cards wide. */
const shapeFor = (size: BlockSize): CropShape => (size === "t" ? "tall" : size === "w" ? "wide" : "square");

const toLocalInput = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const favicon = (url: string) => `https://www.google.com/s2/favicons?domain=${hostOf(url)}&sz=64`;

const titleOf = (b: BlockRow) => b.data.title || b.link?.title || b.data.text || BLOCK_KIND_LABEL[b.kind];

/** What a card is, in a few words: "Picture card". */
function metaOf(b: BlockRow) {
  if (!b.visible) return "Hidden";
  const look = (LOOKS[b.kind] ?? []).find((l) => l.value === b.data.look)?.label;
  return look ?? BLOCK_KIND_LABEL[b.kind];
}

function CardIcon({ b, size = 28 }: { b: BlockRow; size?: number }) {
  const dest = b.link?.destination ?? b.data.url ?? "";
  const brand = dest ? brandKeyForUrl(dest) : null;
  if (brand) return <BrandTile k={brand} size={size} radius={Math.round(size * 0.28)} />;
  if (b.kind === "link" && dest) {
     
    return <span className="grid shrink-0 place-items-center rounded-lg bg-app" style={{ width: size, height: size }}><img src={favicon(dest)} alt="" width={18} height={18} className="h-[18px] w-[18px] rounded" /></span>;
  }
  const Icon = KIND_ICON[b.kind];
  return <span className="grid shrink-0 place-items-center rounded-lg bg-accent-soft text-accent" style={{ width: size, height: size }}><Icon size={Math.round(size * 0.5)} /></span>;
}

export function PageEditor({
  initialPage, initialBlocks, welcome, initialMode = "content", initialRules = [], suggestion = null, ruleCap = null, barEnd, backHref = "/dashboard/page", initialAdd, forms = [], initialAddForm, weekCapped = false, cardLocks, billing, photoBgLocked, fontAccess = null,
}: {
  /** the weekly tap counts were read up to a ceiling: show them as "N or more" */
  weekCapped?: boolean;
  /** the owner's plan and billing, for the locked cards */
  cardLocks?: Partial<Record<string, "starter" | "pro">>; billing?: BillingProps; /** Free: a photo page background is on Starter */ photoBgLocked?: boolean; /** how many fonts, counting from the first in the list, this plan can choose (Free 1, Starter 3, Pro 6); null = every font */ fontAccess?: number | null;
  /** the owner's forms, for the Form card */
  forms?: FormChoice[];
  /** a form to add as a card as soon as the editor opens (from the form's Share tab) */
  initialAddForm?: string;
  /** phones: where the ‹ in the top bar goes (the Page tab) */
  backHref?: string;
  /** a link to add as soon as the editor opens (pasted on the Page or Home screen) */
  initialAdd?: string;
  initialPage: PageState; initialBlocks: BlockRow[]; welcome?: boolean; initialMode?: Mode;
  /** the bell (and your picture on a phone), drawn by the server, at the end of the top bar */
  barEnd?: React.ReactNode;
  initialRules?: SmartRule[]; suggestion?: { source: string; pct: number } | null; ruleCap?: number | null;
}) {
  const [page, setPage] = useState<PageState>(initialPage);
  const [blocks, setBlocks] = useState<BlockRow[]>(initialBlocks);
  const [mode, setMode] = useState<Mode>(initialMode);
  // phones: the design tool that is open (each opens a panel from the bottom), the panel's height, and how much the page is shrunk to fit above it
  const [tool, setTool] = useState<ToolKey | null>(initialMode === "smart" ? "smart" : initialMode === "design" ? "theme" : null);
  const [snap, setSnap] = useState<Snap>("half");
  // phone keyboard: iPhone keeps the page the same size and covers the bottom, so lift the panel above the keyboard
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const on = () => setKb(Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)));
    v.addEventListener("resize", on); v.addEventListener("scroll", on);
    return () => { v.removeEventListener("resize", on); v.removeEventListener("scroll", on); };
  }, []);
  const fitBox = useRef<HTMLDivElement>(null);
  const fitInner = useRef<HTMLDivElement>(null);
  const dockBox = useRef<HTMLDivElement>(null);
  // the open panel on a phone, so a tap on the grey area around the page can slide it closed
  const sheetHandle = useRef<{ close: () => void } | null>(null);
  const planLock = usePlanLock();
  /** the look and card fonts as the server last confirmed them: where a plan refusal puts things back */
  const confirmedTheme = useRef<Theme>(initialPage.theme);
  const confirmedFonts = useRef(new Map<string, string>(initialBlocks.map((b) => [b.id, String(b.data.font ?? "")])));
  const [status, setStatus] = useState<Status>("saved"); // the page is saved as it stands (Figma B1 "Saved")
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [profileSheet, setProfileSheet] = useState(false);
  // an icon under the name tapped on the page: its edit row opens in the panel or sheet
  const [iconToEdit, setIconToEdit] = useState<{ i: number; at: number } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [banner, setBanner] = useState(Boolean(welcome));
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [rules, setRules] = useState<SmartRule[]>(initialRules);
  /** the rules as the server last confirmed them: where a failed save goes back to */
  const confirmedRules = useRef<SmartRule[]>(initialRules);
  /** cards whose delete has been sent and not finished: Undo waits for it, so the restore never runs first */
  const deleting = useRef(new Map<string, Promise<unknown>>());
  /** what to tell the owner about the last Smart save: a problem, or a rule that was tidied up */
  const [ruleMsg, setRuleMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [visitor, setVisitor] = useState<Visitor>({ source: "", country: "", returning: false });

  const pageRef = useRef(page);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const inflight = useRef(0);
  const timers = useRef(new Map<string, { t: ReturnType<typeof setTimeout>; fn: () => void }>());
  const pending = useRef(new Map<string, BlockPatch>());
  // one save at a time per card, in the order they were made; a save that could not reach the server is kept and tried again
  const chains = useRef(new Map<string, Promise<unknown>>());
  const retryQ = useRef(new Map<string, BlockPatch>());
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Runs a server call and keeps the "Saving… / Saved" indicator honest. */
  const failed = useRef(false);
  /** page-level saves (name, look, icons, order) that did not reach the server: kept and tried again, so a later success cannot hide them */
  const lost = useRef(new Map<string, () => Promise<{ ok: boolean; error?: string }>>());
  /** read out by screen readers: what just happened to the cards */
  const [live, setLive] = useState("");
  const track = useCallback<Track>(async (p) => {
    inflight.current++;
    setStatus("saving");
    let res;
    try {
      res = await p;
    } catch {
      res = { ok: false, error: whyFailed("save your page") } as never;
    }
    inflight.current--;
    const r = res as unknown as { ok: boolean; error?: string };
    if (!r.ok) { failed.current = true; setStatus("error"); setError(r.error ?? "We couldn’t save your page. Try again in a moment."); }
    else if (inflight.current === 0 && lost.current.size === 0) { failed.current = false; setStatus("saved"); setError(""); }
    return res;
  }, []);

  const lostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keep = useCallback(async (key: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    lost.current.delete(key);
    const r = await track(fn());
    if (!r.ok) {
      lost.current.set(key, fn);
      if (!lostTimer.current) lostTimer.current = setTimeout(() => { lostTimer.current = null; const all = [...lost.current]; all.forEach(([k, f]) => { void keep(k, f); }); }, 5000);
    } else if (lost.current.size === 0 && inflight.current === 0) { failed.current = false; setStatus("saved"); setError(""); }
    return r;
  }, [track]);

  const saveBlock = useCallback((id: string, p: BlockPatch) => {
    const run = async () => {
      const queued = retryQ.current.get(id);
      const merged: BlockPatch = queued ? { ...queued, ...p, data: { ...(queued.data ?? {}), ...(p.data ?? {}) } } : p;
      retryQ.current.delete(id);
      try {
        const r = await updateBlock(id, merged);
        if (r.ok) { if (merged.data?.font !== undefined) confirmedFonts.current.set(id, String(merged.data.font)); return r; }
        // the plan does not allow that font: put the card back and show the upgrade window instead of an error
        const k = lockForRefusal(r.error);
        if (k) {
          setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, data: { ...b.data, font: confirmedFonts.current.get(id) ?? "" } } : b)));
          planLock?.ask(k);
          return { ok: true } as unknown as typeof r;
        }
        return r;
      } catch {
        retryQ.current.set(id, merged);
        if (!retryTimer.current) retryTimer.current = setTimeout(() => { retryTimer.current = null; retryQ.current.forEach((q, k) => { retryQ.current.delete(k); saveBlock(k, q); }); }, 5000);
        throw new Error("offline");
      }
    };
    const next = (chains.current.get(id) ?? Promise.resolve()).catch(() => {}).then(run);
    chains.current.set(id, next);
    return track(next);
  }, [track]);

  // the connection came back: send what could not be sent
  useEffect(() => {
    const back = () => { lost.current.forEach((f, k) => { void keep(k, f); }); retryQ.current.forEach((q, k) => { retryQ.current.delete(k); saveBlock(k, q); }); };
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [saveBlock, keep]);

  /** Waits a moment before saving, so typing doesn't send a request per letter. */
  const later = useCallback((key: string, fn: () => void, ms = 600) => {
    const prev = timers.current.get(key);
    if (prev) clearTimeout(prev.t);
    timers.current.set(key, { fn, t: setTimeout(() => { timers.current.delete(key); fn(); }, ms) });
  }, []);
  const cancel = (key: string) => {
    const prev = timers.current.get(key);
    if (prev) { clearTimeout(prev.t); timers.current.delete(key); }
  };

  // Never lose an edit: leaving the editor saves whatever is still waiting.
  useEffect(() => {
    const map = timers.current;
    const warn = (e: BeforeUnloadEvent) => { if (map.size || inflight.current || failed.current || retryQ.current.size) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      map.forEach(({ t, fn }) => { clearTimeout(t); fn(); });
      map.clear();
    };
  }, []);

  const say = useCallback((text: string, action?: Toast["action"]) => setToast({ id: Date.now(), text, action }), []);

  // ───── undo and redo (⌘Z / ⇧⌘Z, and the ↶ ↷ buttons)
  const hist = useHistory();
  const undo = () => { const what = hist.undo(); if (what) say(`Undone: ${what}`); };
  const redo = () => { const what = hist.redo(); if (what) say(`Redone: ${what}`); };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // ───── page (profile + design)
  const patchPage = (patch: Partial<PageState>, kind: "profile" | "design") => {
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, pageRef.current[k as keyof PageState]])) as Partial<PageState>;
    hist.record({
      label: kind === "profile" ? "profile" : "design", key: `p:${Object.keys(patch).sort().join()}`,
      undo: () => patchPage(before, kind), redo: () => patchPage(patch, kind),
    });
    const next = { ...pageRef.current, ...patch };
    pageRef.current = next;
    setPage(next);
    if (kind === "profile") later("profile", () => keep("profile", () => saveProfile({ display_name: pageRef.current.display_name, bio: pageRef.current.bio })), 700);
    else later("design", () => keep("design", async () => {
      const sent = pageRef.current.theme;
      const r = await saveDesign({ theme: sent });
      if (r.ok) { confirmedTheme.current = sent; return r; }
      // the plan does not allow that look (a font or a photo background): go back to the last saved look and show the upgrade window
      const k = lockForRefusal(r.error);
      if (!k) return r;
      const back = { ...pageRef.current, theme: confirmedTheme.current };
      pageRef.current = back;
      setPage(back);
      planLock?.ask(k);
      return { ok: true };
    }), 350);
  };
  const setSocials = (socials: Social[]) => {
    const before = pageRef.current.socials;
    hist.record({ label: "icons under your name", undo: () => setSocials(before), redo: () => setSocials(socials) });
    const next = { ...pageRef.current, socials };
    pageRef.current = next;
    setPage(next);
    void keep("socials", () => saveSocials(socials));
  };
  const changeRules = (next: SmartRule[]) => {
    const before = rules;
    hist.record({ label: "Smart rules", key: "rules", undo: () => changeRules(before), redo: () => changeRules(next) });
    setRules(next);
    setRuleMsg(null);
    later("rules", async () => {
      const res = await track(saveRules(next));
      // a failed save goes back to the last rules the server confirmed (not to an older screen state that a later edit already replaced)
      if (!res.ok) { setRules(confirmedRules.current); setRuleMsg({ kind: "error", text: `${res.error} Your last change was not saved.` }); }
      else {
        confirmedRules.current = res.rules;
        if (res.notice) { setRules(res.rules); setRuleMsg({ kind: "info", text: res.notice }); }
      }
    }, 300);
  };
  /** Saves the rules right now (from the rule window), and says what went wrong so the window can stay open. */
  const saveRulesNow = async (next: SmartRule[]): Promise<string | null> => {
    const before = rules;
    cancel("rules");
    const res = await track(saveRules(next));
    if (!res.ok) return res.error;
    confirmedRules.current = res.rules;
    hist.record({ label: "Smart rules", key: "rules", undo: () => changeRules(before), redo: () => changeRules(res.rules) });
    setRules(res.rules);
    setRuleMsg(res.notice ? { kind: "info", text: res.notice } : null);
    return null;
  };
  const patchTheme = (patch: Partial<Theme>) => {
    const next = { ...pageRef.current.theme, ...patch };
    // a dark background with dark text (or a light one with light text) would hide the name and bio: flip the text to what reads
    if (patch.bg && patch.text === undefined && contrast(next.text, patch.bg) < 3) next.text = readableOn(patch.bg);
    patchPage({ theme: next }, "design");
  };

  // ───── cards
  /** The card after a change, without saving (used for the screen and for undo). */
  const applyPatch = (b: BlockRow, patch: BlockPatch): BlockRow => {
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
  };
  /** Puts a card back to how it looked in `snap` (saved like any edit). */
  const restoreLook = (snap: BlockRow) => {
    const cur = blocksRef.current.find((b) => b.id === snap.id);
    if (!cur) return;
    const data: Record<string, string> = { ...snap.data };
    for (const k of Object.keys(cur.data)) if (!(k in data)) data[k] = "";
    const p: BlockPatch = { data, size: snap.size, visible: snap.visible };
    if ((snap.data.title ?? "") !== (cur.data.title ?? "")) p.title = snap.data.title ?? "";
    if (snap.link && cur.link && snap.link.destination !== cur.link.destination) p.url = snap.link.destination;
    patchBlock(snap.id, p);
  };
  const patchBlock = (id: string, patch: BlockPatch, save = true) => {
    const before = blocksRef.current.find((b) => b.id === id);
    if (before && save) {
      const after = applyPatch(before, patch);
      hist.record({
        label: `“${titleOf(before)}”`, key: `b:${id}:${Object.keys(patch).sort().join()}:${Object.keys(patch.data ?? {}).sort().join()}`,
        undo: () => restoreLook(before), redo: () => restoreLook(after),
      });
    }
    setBlocks((bs) => bs.map((b) => (b.id === id ? applyPatch(b, patch) : b)));
    if (!save) return;
    const merged: BlockPatch = { ...(pending.current.get(id) ?? {}), ...patch, data: { ...(pending.current.get(id)?.data ?? {}), ...(patch.data ?? {}) } };
    pending.current.set(id, merged);
    // toggles and size changes save at once, typing waits for a pause
    const instant = patch.visible !== undefined || patch.size !== undefined;
    later(`b:${id}`, () => {
      const p = pending.current.get(id);
      pending.current.delete(id);
      if (p) saveBlock(id, p);
    }, instant ? 0 : 650);
  };

  /** Sends a delete; it is kept and tried again when the connection is down. Undo waits for it to finish. */
  const sendDelete = (id: string) => {
    const p = keep(`del:${id}`, () => deleteBlock(id));
    deleting.current.set(id, p);
    void p.finally(() => { if (deleting.current.get(id) === p) deleting.current.delete(id); });
  };

  /** Deleting waits a few seconds so it can be undone. */
  const removeBlock = (id: string) => {
    const list = blocksRef.current;
    const i = list.findIndex((b) => b.id === id);
    if (i < 0) return;
    const card = list[i];
    cancel(`b:${id}`);
    pending.current.delete(id);
    setBlocks((bs) => bs.filter((b) => b.id !== id));
    if (selected === id) setSelected(null);
    // a little longer than the Undo message (6 s), so Undo is never offered while the delete is already on its way
    later(`del:${id}`, () => sendDelete(id), 7000);
    hist.record({ label: `deleting “${titleOf(card)}”`, undo: () => bringBack(card, i), redo: () => removeBlock(id) });
    if (!hist.replaying.current) say(`“${titleOf(card)}” deleted`, { label: "Undo", run: undo });
  };

  /** Puts a deleted card back where it was. Saved again if the delete already went through. */
  const bringBack = (card: BlockRow, at: number) => {
    const wasWaiting = timers.current.has(`del:${card.id}`);
    cancel(`del:${card.id}`);
    lost.current.delete(`del:${card.id}`); // a delete that was waiting to be retried is cancelled
    const list = blocksRef.current.filter((b) => b.id !== card.id);
    const next = [...list];
    next.splice(Math.min(Math.max(at, 0), next.length), 0, card);
    blocksRef.current = next;
    setBlocks(next);
    if (!wasWaiting) {
      const inFlight = deleting.current.get(card.id) ?? Promise.resolve();
      inFlight.catch(() => {}).then(() => track(restoreBlock(card))).then((r) => {
        if (r.ok && "block" in r) setBlocks((bs) => bs.map((b) => (b.id === card.id ? r.block : b)));
        else if (!r.ok) {
          // the card could not be saved again: take it back off the screen and say why, never lose it silently
          const left = blocksRef.current.filter((b) => b.id !== card.id);
          blocksRef.current = left;
          setBlocks(left);
          const lock = CARD_LOCK[String(card.kind)];
          if (lock && /on the (Starter|Pro) plan/.test(r.error)) say(`${LOCKS[lock].noun}s come with ${LOCKS[lock].tag}`, { label: "Upgrade", run: () => planLock?.ask(lock) });
          else say(r.error);
        }
        persistOrder(blocksRef.current);
      });
    }
  };
  /** Removes a card straight away, for undoing an add. */
  const dropNow = (id: string) => {
    cancel(`b:${id}`);
    pending.current.delete(id);
    const next = blocksRef.current.filter((b) => b.id !== id);
    blocksRef.current = next;
    setBlocks(next);
    setSelected((s) => (s === id ? null : s));
    sendDelete(id);
  };
  /** Puts the cards in this order and saves it. */
  const setOrder = (ids: string[]) => {
    const list = blocksRef.current;
    const next = [...ids.map((id) => list.find((b) => b.id === id)).filter((b): b is BlockRow => !!b), ...list.filter((b) => !ids.includes(b.id))];
    blocksRef.current = next;
    setBlocks(next);
    persistOrder(next);
  };
  const recordOrder = (before: string[], after: string[]) => {
    if (before.join() === after.join()) return;
    hist.record({ label: "moving a card", undo: () => setOrder(before), redo: () => setOrder(after) });
  };

  const persistOrder = (list: BlockRow[]) => keep("order", () => reorderBlocks((blocksRef.current.length ? blocksRef.current : list).map((b) => b.id)));

  const move = (id: string, dir: -1 | 1) => {
    const list = blocksRef.current;
    const i = list.findIndex((b) => b.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    recordOrder(list.map((b) => b.id), next.map((b) => b.id));
    blocksRef.current = next;
    setBlocks(next);
    persistOrder(next);
    setLive(`${titleOf(list[i])} moved to position ${j + 1} of ${list.length}`);
  };

  const duplicate = async (id: string) => {
    const r = await track(duplicateBlock(id));
    if (!r.ok || !("block" in r)) return;
    const list = blocksRef.current;
    const i = list.findIndex((b) => b.id === id);
    const next = [...list];
    next.splice(i + 1, 0, r.block);
    blocksRef.current = next;
    setBlocks(next);
    persistOrder(next);
    setSelected(r.block.id);
    const copy = r.block;
    hist.record({ label: "copying a card", undo: () => dropNow(copy.id), redo: () => bringBack(copy, i + 1) });
    say("Card copied", { label: "Undo", run: undo });
  };

  // drag and drop in the cards list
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

  // drag cards on the page itself (Figma B · "Drag to rearrange")
  const pageRoot = useRef<HTMLDivElement>(null);
  const [moveHintDone, setMoveHintDone] = useState(true);
  useEffect(() => { try { setMoveHintDone(localStorage.getItem("rink-move-hint") === "1"); } catch { setMoveHintDone(false); } }, []);
  const dragFrom = useRef<string[] | null>(null);
  const moveTo = (id: string, over: string, after: boolean) => {
    if (!dragFrom.current) dragFrom.current = blocksRef.current.map((b) => b.id);
    setBlocks((bs) => {
      const a = bs.findIndex((b) => b.id === id);
      if (a < 0) return bs;
      const rest = bs.filter((b) => b.id !== id);
      const t = rest.findIndex((b) => b.id === over);
      if (t < 0) return bs;
      const at = t + (after ? 1 : 0);
      if (at === a) return bs;  // already there
      const next = [...rest];
      next.splice(at, 0, bs[a]);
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

  // ───── add: new cards go to the top, glow for a moment and open their settings
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);
  const canvasRef = useRef<HTMLDivElement>(null);
  // phones: the panel sits over the bottom of the screen and the page shrinks to fit above it. The shrink is one smooth
  // scale (done on the elements, not through React) that runs alongside the panel's own slide, so nothing re-lays out frame by frame.
  const bottomRef = useRef(150);
  const applyFit = useCallback((bottom: number, animate?: boolean) => {
    const el = canvasRef.current, inner = fitInner.current, outer = fitBox.current;
    if (!el || !inner || !outer) return;
    bottomRef.current = bottom;
    if (window.innerWidth >= 1024) { inner.style.transform = ""; outer.style.height = ""; el.style.paddingBottom = ""; return; }
    // fits the whole page when there is room; when a panel covers half the screen it stays readable (about 55%) and the page scrolls
    const f = Math.min(1, (el.clientWidth - 24) / 340, Math.max(0.55, (el.clientHeight - bottom - 20) / 724));
    if (animate !== undefined) { // (a plain resize leaves a slide that is already running alone)
      const ease = "380ms cubic-bezier(0.32, 0.72, 0, 1)"; // the same curve as the panel (what Linktree's panel uses)
      inner.style.transition = animate ? `transform ${ease}` : "none";
      outer.style.transition = animate ? `height ${ease}` : "none";
    }
    inner.style.transformOrigin = "top center";
    inner.style.transform = f < 1 ? `scale(${f})` : "";
    outer.style.height = f < 1 ? `${inner.offsetHeight * f}px` : "";
    el.style.paddingBottom = `${bottom}px`;
  }, []);
  useLayoutEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    applyFit(dockBox.current?.offsetHeight ?? 150, false);
    const again = () => applyFit(bottomRef.current);
    const ro = new ResizeObserver(again);
    ro.observe(el);
    if (fitInner.current) ro.observe(fitInner.current);
    window.addEventListener("resize", again);
    return () => { ro.disconnect(); window.removeEventListener("resize", again); };
  }, [applyFit]);
  // phones: the editor fills the screen, so the browser's own pull-to-refresh can't reach the page.
  // Pulling the page down from the top refreshes it here instead (waiting for any edit still being saved first).
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const pullRef = useRef(0);
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    let t: { x: number; y: number; on: boolean } | null = null;
    const start = (e: TouchEvent) => {
      t = window.innerWidth >= 1024 || e.touches.length !== 1 || el.scrollTop > 0 || (pageRoot.current?.scrollTop ?? 0) > 0 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false };
    };
    const move = (e: TouchEvent) => {
      if (!t) return;
      if (document.querySelector("[data-dragging]")) { t = null; return; } // moving a card, not refreshing
      const dy = e.touches[0].clientY - t.y;
      const dx = Math.abs(e.touches[0].clientX - t.x);
      if (!t.on) {
        if (dy < -6 || dx > 12) { t = null; return; }
        if (dy < 12 || dy < dx * 1.5 || el.scrollTop > 0) return;
        t.on = true;
      }
      if (e.cancelable) e.preventDefault();
      pullRef.current = Math.min(110, dy * 0.5);
      setPull(pullRef.current);
    };
    const end = async () => {
      const was = t?.on;
      t = null;
      if (!was) return;
      const done = pullRef.current >= 55;
      pullRef.current = 0;
      setPull(0);
      if (!done) return;
      setRefreshing(true);
      timers.current.forEach(({ t: id, fn }) => { clearTimeout(id); fn(); });
      timers.current.clear();
      const t0 = Date.now();
      while (inflight.current > 0 && Date.now() - t0 < 4000) await new Promise((r) => setTimeout(r, 100));
      window.location.reload();
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end); };
  }, []);
  const added = (b: BlockRow) => {
    setBlocks((bs) => [b, ...bs]);
    setMode("content");
    setTool(null);
    setSelected(b.id);
    setFlash(b.id);
    setTimeout(() => setFlash((f) => (f === b.id ? null : f)), 2400);
    canvasRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    hist.record({ label: "adding a card", undo: () => dropNow(b.id), redo: () => bringBack(b, 0) });
    say("Added to the top of your page", { label: "Undo", run: undo });
  };
  const pickerApi = {
    addLink: async (url: string, title: string) => {
      const r = await track(addLink({ url, title }));
      if (r.ok && "block" in r) {
        added(r.block);
        if (wantsSitePreview(url)) findPreview(r.block.id);
        return null;
      }
      return !r.ok ? (r as { error: string }).error : "Couldn't add that.";
    },
    addBlock: async (kind: BlockKind, data?: Record<string, string>) => {
      const r = await track(addBlock(kind, data));
      if (r.ok && "block" in r) { added(r.block); return null; }
      return !r.ok ? (r as { error: string }).error : "Couldn't add that.";
    },
    addIcon: async (platform: string, url: string) => {
      const socials = pageRef.current.socials;
      if (socials.some((s) => s.platform === platform)) {
        setSocials(socials.map((s) => (s.platform === platform ? { platform, url } : s)));
        say(`${platformByKey(platform).label} under your name now uses this link`);
        return null;
      }
      if (socials.length >= MAX_SOCIALS) return `You can show up to ${MAX_SOCIALS} icons.`;
      setSocials([...socials, { platform, url }]);
      say("Added under your name");
      return null;
    },
  };

  // a link (or form) that came in through the address bar is only added after the owner says yes: an address someone sent them must not change the page by itself
  const addedFromUrl = useRef(false);
  const [confirmAdd, setConfirmAdd] = useState<{ kind: "link"; url: string } | { kind: "form"; id: string; title: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (addedFromUrl.current) return;
    if (!initialAdd && !initialAddForm) return;
    addedFromUrl.current = true;
    try { window.history.replaceState(null, "", window.location.pathname); } catch { /* ignore */ }
    const f = initialAddForm ? forms.find((x) => x.id === initialAddForm) : undefined;
    if (f) setConfirmAdd({ kind: "form", id: f.id, title: f.title });
    else if (initialAdd) setConfirmAdd({ kind: "link", url: initialAdd });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const runConfirmedAdd = async () => {
    const c = confirmAdd;
    if (!c || confirming) return;
    setConfirming(true);
    const err = c.kind === "form" ? await pickerApi.addBlock("form", { form_id: c.id, title: c.title }) : await addPasted(pickerApi, c.url);
    setConfirming(false);
    setConfirmAdd(null);
    if (err) say(err);
  };

  // keyboard: Escape closes, Delete removes the selected card (with undo)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.closest("input, textarea, select, [contenteditable]") !== null);
      if (e.key === "Escape") { setSelected(null); setProfileSheet(false); }
      if (!typing && selected && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); removeBlock(selected); }
      // ⌘D / Ctrl+D copies the selected card, ⌥↑ / ⌥↓ moves it
      if (!typing && selected && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") { e.preventDefault(); duplicate(selected); }
      if (!typing && selected && e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); move(selected, e.key === "ArrowUp" ? -1 : 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useUndoKeys(undo, redo, !picking && !sharing);

  const sel = blocks.find((b) => b.id === selected) ?? null;
  const selIndex = sel ? blocks.indexOf(sel) : -1;
  const openTool = (k: ToolKey) => { setSelected(null); setProfileSheet(false); setTool(k); setMode(k === "smart" ? "smart" : "content"); setSnap("half"); };
  // every panel opens at half height; you drag it bigger (or smaller) from there
  const panelKey = sel ? `c:${sel.id}` : profileSheet ? "profile" : tool ? `t:${tool}` : "";
  useEffect(() => { if (panelKey) setSnap("half"); }, [panelKey]);
  // back to the bar at the bottom (a panel closed): the page grows back to fit above it
  const firstDock = useRef(true);
  const dockH = useRef(150); // how tall the bar is, so a closing panel slides down to exactly that
  useLayoutEffect(() => {
    if (firstDock.current) { firstDock.current = false; if (dockBox.current) dockH.current = dockBox.current.offsetHeight; return; }
    if (!panelKey && dockBox.current) { dockH.current = dockBox.current.offsetHeight; applyFit(dockH.current, true); }
  }, [panelKey, applyFit]);
  const closeTool = () => { setTool(null); setMode((m) => (m === "smart" ? "content" : m)); };
  // phones: keep the card you are editing in view above the panel
  useEffect(() => {
    if (!selected || typeof window === "undefined" || window.innerWidth >= 1024) return;
    const t = setTimeout(() => {
      // only move the page when the card is hidden behind the panel; otherwise leave it where it is
      const card = pageRoot.current?.querySelector(`[data-card="${selected}"]`);
      const stage = canvasRef.current;
      if (!card || !stage) return;
      const c = card.getBoundingClientRect(), r = stage.getBoundingClientRect(), p = pageRoot.current!.getBoundingClientRect();
      if (c.top >= Math.max(r.top, p.top) + 8 && c.bottom <= Math.min(r.bottom, p.bottom) - 8) return;
      card.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 420);
    return () => clearTimeout(t);
  }, [selected, snap]);
  const publicUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/${page.username}`;

  const toolbar = (b: BlockRow) => {
    const i = blocks.indexOf(b);
    // 28px to look at with a mouse (a 44px tall hit area, side by side so neighbours never overlap); a finger gets the full 44px button
    const btn = "relative grid h-7 w-7 place-items-center rounded-md text-white before:absolute before:-inset-y-2 before:inset-x-0 before:content-[''] hover:bg-white/15 disabled:opacity-30 pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:before:hidden";
    return (
      <div className="flex items-center rounded-[10px] bg-ink p-0.5 shadow-lg">
        <button type="button" title="Move up" aria-label={`Move ${titleOf(b)} up`} disabled={i === 0} onClick={() => move(b.id, -1)} className={btn}><ArrowUp size={14} /></button>
        <button type="button" title="Move down" aria-label={`Move ${titleOf(b)} down`} disabled={i === blocks.length - 1} onClick={() => move(b.id, 1)} className={btn}><ArrowDown size={14} /></button>
        <button type="button" title="Duplicate" aria-label={`Duplicate ${titleOf(b)}`} onClick={() => duplicate(b.id)} className={btn}><Copy size={15} /></button>
        <button type="button" title={b.visible ? "Hide" : "Show"} aria-label={b.visible ? "Hide" : "Show"} onClick={() => patchBlock(b.id, { visible: !b.visible })} className={btn}>{b.visible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
        <button type="button" title="Delete" aria-label={`Delete ${titleOf(b)}`} onClick={() => removeBlock(b.id)} className={btn}><Trash2 size={15} /></button>
      </div>
    );
  };

  const dragging = useCardDrag({
    root: pageRoot, scroller: canvasRef, enabled: mode === "content" && blocks.length > 1,
    onMove: moveTo,
    onDrop: () => {
      if (dragFrom.current) recordOrder(dragFrom.current, blocksRef.current.map((b) => b.id));
      dragFrom.current = null;
      persistOrder(blocksRef.current); // the status line says Saved only when the server has it
      setMoveHintDone(true);
      try { localStorage.setItem("rink-move-hint", "1"); } catch { /* private mode */ }
    },
  });

  // drag the icons under the name on the page, like cards (Figma B · Moving an icon)
  const iconFrom = useRef<Social[] | null>(null);
  const iconDragging = useCardDrag({
    root: pageRoot, scroller: canvasRef, enabled: mode === "content" && page.socials.length > 1, attr: "icon",
    onMove: (id, over, after) => {
      const list = pageRef.current.socials;
      if (!iconFrom.current) iconFrom.current = list;
      const key = (x: Social) => `${x.platform}|${x.url}`;
      const a = list.findIndex((x) => key(x) === id);
      const rest = list.filter((_, i) => i !== a);
      const t = rest.findIndex((x) => key(x) === over);
      if (a < 0 || t < 0) return;
      const at = t + (after ? 1 : 0);
      if (at === a) return;
      rest.splice(at, 0, list[a]);
      pageRef.current = { ...pageRef.current, socials: rest };
      setPage(pageRef.current);
    },
    onDrop: () => {
      const before = iconFrom.current;
      iconFrom.current = null;
      if (!before) return;
      const after = pageRef.current.socials;
      // put the old order back for a moment so the change is saved and can be undone
      pageRef.current = { ...pageRef.current, socials: before };
      setSocials(after);
      say("Saved");
    },
  });

  const edit = {
    selected, flash, dragging, iconDragging,
    onSelect: (id: string) => { setSelected(id); setMode("content"); setProfileSheet(false); setTool(null); },
    onProfile: () => { setSelected(null); setMode("content"); setTool(null); setProfileSheet(true); document.getElementById("panel-profile")?.scrollIntoView({ behavior: "smooth", block: "start" }); },
    onIcon: (i: number) => {
      setSelected(null); setMode("content"); setTool(null); setProfileSheet(true);
      setIconToEdit({ i, at: Date.now() });
    },
    toolbar,
  };

  const cardInspector = sel && (
    <CardInspector
      weekCapped={weekCapped}
      key={sel.id} block={sel} index={selIndex} count={blocks.length}
      onBack={() => setSelected(null)} onPatch={(p) => patchBlock(sel.id, p)} onDelete={() => removeBlock(sel.id)}
      forms={forms} onDuplicate={() => duplicate(sel.id)} track={track} finding={finding === sel.id} onFind={() => findPreview(sel.id, true)}
      onSmart={() => { setSelected(null); setMode("smart"); setTool("smart"); setSnap("half"); }}
      onMakeIcon={(() => {
        const dest = sel.kind === "link" ? sel.link?.destination ?? "" : "";
        const k = dest ? brandKeyForUrl(dest) : null;
        if (!k || !LINK_PLATFORMS.some((p) => p.key === k)) return undefined;
        return {
          platform: k,
          run: () => {
            const socials = pageRef.current.socials;
            if (socials.length >= MAX_SOCIALS) { say(`You can show up to ${MAX_SOCIALS} icons under your name.`); return; }
            setSocials([...socials, { platform: k, url: dest }]);
            removeBlock(sel.id);
            say("Moved under your name", { label: "Undo", run: () => { undo(); undo(); } });
          },
        };
      })()}
    />
  );

  const pagePanel = (
    <PagePanel
      page={page} blocks={blocks} onPatchPage={(p) => patchPage(p, "profile")} onAvatar={(u) => { pageRef.current = { ...pageRef.current, avatar_url: u }; setPage(pageRef.current); }}
      onSocials={setSocials}
      onMakeCard={(x) => { pickerApi.addLink(x.url, titleFor(platformByKey(x.platform), x.url)); }}
      editIcon={iconToEdit}
      onTheme={patchTheme}
      onSelect={(id) => setSelected(id)} onAdd={() => setPicking(true)} onToggle={(id, v) => { patchBlock(id, { visible: v }); const c = blocksRef.current.find((x) => x.id === id); setLive(`${c ? titleOf(c) : "Card"} is now ${v ? "showing" : "hidden"}`); }} onMove={move}
      armed={armed} onArm={setArmed} onDragStart={(id) => { dragId.current = id; dragFrom.current = blocksRef.current.map((b) => b.id); }} onDragEnter={onDragEnter}
      onDragEnd={() => {
        dragId.current = null; setArmed(null);
        if (dragFrom.current) recordOrder(dragFrom.current, blocksRef.current.map((b) => b.id));
        dragFrom.current = null;
        persistOrder(blocksRef.current);
      }} track={track}
    />
  );

  const smartView = mode === "smart" ? previewFor(rules, visitor, blocks) : null;
  const smartPanel = <SmartPanel rules={rules} onRules={changeRules} onSaveRule={saveRulesNow} matchedIds={smartView?.matchedIds} message={ruleMsg} onDismissMessage={() => setRuleMsg(null)} blocks={blocks} suggestion={suggestion} cap={ruleCap} theme={page.theme} />;
  // Form cards show the form they open (it can change in the card's settings, so it is looked up here each time)
  const attach = (list: BlockRow[]) => list.map((b) => (b.kind === "form" ? { ...b, form: forms.find((f) => f.id === b.data.form_id) ?? null } : b));

  // fonts by order: Free the first font, Starter the first 3, Pro all 6. A font the plan cannot use shows a lock tag and opens the upgrade window.
  // The font a page or card already has is never locked (nobody loses what they had).
  const fontGate: FontGate = {
    lockFor: (f, current) => (!f || fontOpen(f, fontAccess) || current.includes(f) ? null : fontNeeds(f) === "pro" ? "Pro" : "Starter"),
    ask: (f) => planLock?.ask(fontNeeds(f) === "pro" ? "fontsMore" : "fonts"),
    access: fontAccess,
    pageFont: page.theme.font,
  };
  const designPanel = <DesignPanel page={page} onTheme={patchTheme} track={track} photoLocked={photoBgLocked} />;

  const sheetHalf: Record<ToolKey, number> = { theme: 360, header: 460, background: 400, font: 380, buttons: 440, colours: 420, smart: 460 };
  const toolDef = TOOLS.find((t) => t.key === tool);
  const toolPanel = (only: string[]) => <DesignPanel page={page} onTheme={patchTheme} track={track} only={only} photoLocked={photoBgLocked} />;
  const toolBody: Record<Exclude<ToolKey, "smart">, string[]> = {
    theme: ["Themes"], header: ["Header", "Profile picture", "Alignment", "Icons under your name"], background: ["Background"],
    font: ["Font"], buttons: ["Cards", "Corners"], colours: ["Fine-tune colours"],
  };
  return (
    // phones: the editor fills the screen (no tab bar): the page above, a bar or panel below. Computer: as before.
    <FontGateCtx.Provider value={fontGate}>
    <div className="fixed inset-0 z-40 flex flex-col bg-surface md:relative md:inset-auto md:z-auto md:h-dvh">
      <AddPicker open={picking} onClose={closePicker} api={pickerApi} forms={forms} locks={cardLocks} billing={billing} />

      {/* top bar */}
      <header className="z-30 flex shrink-0 items-center gap-1 border-b border-line bg-surface py-1.5 pl-1.5 pr-3 md:gap-2 md:px-6 md:py-3 lg:h-16 lg:gap-3 lg:py-0">
        <Link href={backHref} aria-label="Back to Page" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink active:bg-subtle md:hidden"><ChevronLeft size={26} /></Link>
        <div className="flex min-w-0 flex-col overflow-hidden whitespace-nowrap md:flex-row md:items-center md:gap-3">
          <h1 className="truncate font-display text-[15px] font-bold leading-tight md:shrink-0 md:text-xl"><span className="md:hidden">Your page</span><span className="hidden md:inline">Page</span></h1>
          <SaveStatus status={status} error={error} />
        </div>
        <span className="flex items-center gap-1 md:ml-1 lg:gap-1.5">
          <UndoButtons undo={undo} redo={redo} canUndo={hist.canUndo} canRedo={hist.canRedo} />
        </span>
        <span className="flex-1" />
        <a href={`/${page.username}`} target="_blank" rel="noopener noreferrer" aria-label="View your page full screen"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-sm font-semibold hover:bg-subtle md:h-auto md:w-auto md:gap-2 md:px-3 md:py-2 lg:px-4">
          <Eye size={18} className="md:hidden" /><ExternalLink size={16} className="hidden md:block" /> <span className="hidden sm:inline md:hidden lg:inline">View page</span>
        </a>
        <button onClick={() => setSharing(true)} aria-label="Share" className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 text-sm font-semibold text-white hover:brightness-95 max-[359px]:w-11 max-[359px]:px-0 md:h-auto md:gap-2 md:px-4 md:py-2">
          <Share2 size={16} /> <span className="max-[359px]:sr-only">Share</span>
        </button>
        <div className="hidden md:contents">{barEnd}</div>
      </header>

      {banner && (
        <div className="flex shrink-0 flex-wrap items-center gap-3 bg-gradient-to-r from-accent to-[#C2410C] px-4 py-3 text-white md:px-6">
          <p className="min-w-0 flex-1 text-sm font-semibold">Your page is live. Put {publicUrl.replace(/^https?:\/\//, "")} in your Instagram and TikTok bios to start getting clicks.</p>
          <CopyButton text={publicUrl} label="Copy link" className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-ink" />
          <button aria-label="Dismiss" onClick={() => setBanner(false)} className="rounded-lg p-1 text-white/80 hover:bg-white/15"><X size={18} /></button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* canvas: the page itself is the editor. On a phone it is the same phone frame as on a computer, shrunk to fit above the panel. */}
        <div ref={canvasRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain bg-[#F2F4F7]"
          onClick={() => {
            // phones: a tap on the grey area around the page closes the open panel (it slides down); computer: deselect
            if (window.innerWidth < 1024 && sheetHandle.current) sheetHandle.current.close();
            else setSelected(null);
          }}>
          {(pull > 0 || refreshing) && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center lg:hidden" style={{ transform: `translateY(${refreshing ? 12 : Math.max(0, pull - 36)}px)` }}>
              <span className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-ink">
                <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} style={refreshing ? undefined : { transform: `rotate(${pull * 3}deg)` }} />
              </span>
            </div>
          )}
          {smartView ? (
            <div className="hidden px-4 lg:block lg:pt-6" onClick={(e) => e.stopPropagation()}>
              <PreviewAs v={visitor} onChange={setVisitor} matched={smartView.matched} />
            </div>
          ) : <div className="hidden items-center justify-center gap-2 pt-9 text-xs text-muted lg:flex" onClick={(e) => e.stopPropagation()}>
            <ViewingAs onPick={(v) => { setVisitor(v); setSelected(null); setMode("smart"); }} />
            {sel ? <span>Editing: {titleOf(sel)}</span> : <span className="inline-flex items-center gap-1.5"><Move size={13} /> Click a card to edit it. Drag to move it.</span>}
          </div>}
          {/* phones: how to move a card, until they've done it once */}
          {!smartView && !sel && !dragging && !moveHintDone && blocks.length > 1 && (
            <span className="pointer-events-none absolute left-4 top-1.5 z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-[0_2px_8px_rgba(20,19,15,0.12)] lg:hidden">
              <Move size={13} /> Hold a card to move it
            </span>
          )}
          <div ref={fitBox} className="overflow-hidden">
           <div ref={fitInner} className="py-2.5 will-change-transform lg:pb-5 lg:pt-3.5">
            <div className="mx-auto w-[340px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink shadow-xl">
              {/* the page is laid out at real phone width (390) and shrunk to fit the 340 frame, as in Figma B1 */}
              <div ref={pageRoot} className="edit-canvas block h-[847px] w-[390px] overflow-y-auto overscroll-contain rounded-[43px] [scrollbar-width:none] [zoom:0.8308] [&::-webkit-scrollbar]:hidden" onClick={(e) => e.stopPropagation()}>
                {smartView
                  ? <PublicPage page={page} blocks={attach(smartView.blocks)} greeting={smartView.greeting} greetingStyle={smartView.greetingStyle} preview />
                  : <PublicPage page={page} blocks={attach(blocks)} preview edit={edit} />}
              </div>
            </div>
           </div>
          </div>
          {blocks.length === 0 && !smartView && (
            <p className="px-6 pb-6 text-center text-sm text-muted">Your page is empty. Paste a link below, or tap <b>More</b>, to put your first card on it.</p>
          )}
          <div className="h-4 lg:h-6" />
        </div>

        {/* inspector (large screens) */}
        <aside className="hidden w-[420px] shrink-0 flex-col border-l border-line bg-surface lg:flex">
          {sel ? cardInspector : (
            <>
              <div className="border-b border-line p-5 pb-4"><ModeTabs mode={mode} onMode={setMode} /></div>
              <div className={cx("min-h-0 flex-1 overflow-y-auto p-5", mode === "content" && "pb-0")}>{mode === "content" ? pagePanel : mode === "design" ? designPanel : smartPanel}</div>
            </>
          )}
        </aside>

      </div>

      {/* phones: a bar to paste a link and pick a design tool; a card, your profile or a tool opens a panel from the bottom.
          Drag the panel's bar to make it bigger or smaller. The page above it shrinks and stays in view. */}
      <div className="absolute inset-x-0 bottom-0 z-20 lg:hidden" style={kb > 80 ? { bottom: kb } : undefined}>
        {sel ? (
          <BottomSheet key={`c:${sel.id}`} inline bare closedTo={dockH.current} handle={sheetHandle} snap={snap} onSnap={setSnap} onHeight={applyFit} onClose={() => setSelected(null)}>
            {cardInspector}
          </BottomSheet>
        ) : profileSheet ? (
          <BottomSheet key="profile" inline closedTo={dockH.current} handle={sheetHandle} title="Your profile" sub="Name, photo, bio and the icons under your name" snap={snap} onSnap={setSnap} onHeight={applyFit} half={460} onClose={() => setProfileSheet(false)}>
            <div className="px-5 pb-6 pt-1">{pagePanel}</div>
          </BottomSheet>
        ) : tool && toolDef ? (
          <BottomSheet key={`t:${tool}`} inline closedTo={dockH.current} handle={sheetHandle} title={toolDef.title} sub={toolDef.sub} snap={snap} onSnap={setSnap} onHeight={applyFit} half={sheetHalf[tool]} onClose={closeTool}>
            <div className="px-5 pb-6 pt-1">{tool === "smart" ? <>{smartView && <div className="mb-4" onClick={(e) => e.stopPropagation()}><PreviewAs v={visitor} onChange={setVisitor} matched={smartView.matched} /></div>}{smartPanel}</> : toolPanel(toolBody[tool])}</div>
          </BottomSheet>
        ) : (
          <div ref={dockBox}><MobileDock onPaste={(v) => addPasted(pickerApi, v)} onMore={() => setPicking(true)} onTool={openTool} /></div>
        )}
      </div>

      <p className="sr-only" role="status" aria-live="polite">{live}</p>
      {confirmAdd && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-4 sm:items-center" role="presentation" onClick={() => !confirming && setConfirmAdd(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="confirm-add-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-[400px] rounded-2xl bg-white p-5 shadow-2xl">
            <h2 id="confirm-add-title" className="text-[17px] font-bold tracking-tight">{confirmAdd.kind === "form" ? "Add this form to your page?" : "Add this link to your page?"}</h2>
            <p className="mt-2 break-all rounded-xl bg-app px-3 py-2.5 text-sm font-medium text-ink">
              {confirmAdd.kind === "form" ? confirmAdd.title || "Your form" : hostOf(confirmAdd.url)}
            </p>
            {confirmAdd.kind === "link" && confirmAdd.url.length > 0 && <p className="mt-1.5 line-clamp-2 break-all text-xs text-muted">{confirmAdd.url}</p>}
            <div className="mt-4 flex gap-2.5">
              <button type="button" disabled={confirming} onClick={() => setConfirmAdd(null)} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line text-sm font-semibold hover:bg-app disabled:opacity-50">Cancel</button>
              <button type="button" disabled={confirming} onClick={runConfirmedAdd} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-accent text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60">{confirming ? "Adding…" : "Add"}</button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div role="status" className="toast-above-bar fixed left-1/2 z-50 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-4 rounded-2xl bg-ink py-3 pl-4 pr-3 text-sm font-medium text-white shadow-2xl">
          <Check size={16} className="text-[#7CE3A9]" /> {toast.text}
          {toast.action && (
            <button type="button" onClick={() => { toast.action!.run(); setToast(null); }} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold text-[#FFB4A3] hover:bg-white/10">
              <Undo2 size={15} /> {toast.action.label}
            </button>
          )}
          <button type="button" onClick={() => setToast(null)} aria-label="Close message" className="hit grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"><X size={15} /></button>
        </div>
      )}

      {sharing && <ShareModal url={`${window.location.origin}/${page.username}`} name={page.display_name || page.username} onClose={() => setSharing(false)} />}
    </div>
    </FontGateCtx.Provider>
  );
}

/** What the font pickers need to know about the plan: which fonts it can choose (by order) and which plan unlocks the rest. */
interface FontGate { /** the plan that unlocks this font, or null when it can be used (or is what is already there: `current`) */ lockFor: (font: string, current: (string | undefined)[]) => "Starter" | "Pro" | null; ask: (font: string) => void; /** fonts open to this plan, from the first; null = all */ access: number | null; /** the page font (a card that picks the same font just follows the page) */ pageFont: string }
const FontGateCtx = createContext<FontGate>({ lockFor: () => null, ask: () => {}, access: null, pageFont: "" });

/**
 * "Viewing as: Everyone" above the phone (Figma B1). Picking someone else
 * opens Smart, where the page is shown as that visitor sees it.
 */
function ViewingAs({ onPick }: { onPick: (v: Visitor) => void }) {
  const opts: [string, Visitor][] = [
    ["Everyone", { source: "", country: "", returning: false }],
    ["Someone from Instagram", { source: "Instagram", country: "", returning: false }],
    ["Someone from TikTok", { source: "TikTok", country: "", returning: false }],
    ["Someone coming back", { source: "", country: "", returning: true }],
  ];
  return (
    <label className="relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface focus-within:border-accent py-1.5 pl-3 pr-2.5 text-xs font-semibold text-ink">
      <Eye size={14} /> Viewing as: Everyone <ChevronDown size={13} className="text-muted" />
      <select aria-label="Viewing as" value="0" onChange={(e) => { const o = opts[Number(e.target.value)]; if (o) onPick(o[1]); }}
        className="absolute inset-0 cursor-pointer opacity-0 focus-visible:outline-none">
        {opts.map(([l], i) => <option key={l} value={i}>{l}</option>)}
      </select>
    </label>
  );
}

function ModeTabs({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }) {
  const tab = (on: boolean) => cx("flex flex-1 items-center justify-center gap-1.5 rounded-[9px] py-3 text-[13px] lg:py-2", on ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink");
  return (
    <div className="flex rounded-xl bg-subtle p-1">
      <button type="button" onClick={() => onMode("content")} className={tab(mode === "content")}>Content</button>
      <button type="button" onClick={() => onMode("design")} className={tab(mode === "design")}>Design</button>
      <button type="button" onClick={() => onMode("smart")} className={tab(mode === "smart")}>Smart</button>
    </div>
  );
}

function SaveStatus({ status, error }: { status: Status; error: string }) {
  if (status === "saving") return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted"><Loader2 size={14} className="animate-spin" /> Saving…</span>;
  if (status === "saved") return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ok-ink"><Check size={14} /> Saved</span>;
  if (status === "error") return <span role="alert" className="max-w-[12rem] text-xs font-medium leading-tight text-danger sm:max-w-xs">Not saved. {error}</span>;
  return null;
}

function AvatarUpload({
  url, name, accent, onUploaded, track,
}: { url: string | null; name: string; accent: string; onUploaded: (u: string) => void; track: Track }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [cropDialog, crop] = useCrop();
  return (
    <div className="flex items-center gap-4">
      {cropDialog}
      <button type="button" onClick={() => input.current?.click()} aria-label="Change profile photo"
        className="group relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full text-2xl font-bold text-white" style={{ background: accent }}>
        {url
           
          ? <img src={url} alt="" className="h-full w-full object-cover" />
          : (name || "?").slice(0, 1).toUpperCase()}
        <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition group-hover:opacity-100">
          {busy ? <Loader2 size={20} className="animate-spin" /> : <Camera size={20} />}
        </span>
      </button>
      <button type="button" onClick={() => input.current?.click()} className="rounded-xl border border-line px-3.5 py-2 text-[13px] font-semibold hover:bg-subtle">
        {busy ? "Uploading…" : url ? "Change photo" : "Add a photo"}
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
        onChange={async (e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (!picked) return;
          const file = await crop(picked, { shape: "circle" });
          if (!file) return;
          setBusy(true);
          const fd = new FormData(); fd.set("file", file);
          const r = await track(uploadAvatar(fd));
          setBusy(false);
          if (r.ok && "url" in r) onUploaded((r as { url: string }).url);
          e.target.value = "";
        }} />
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-6 w-10 shrink-0 rounded-full transition", on ? "bg-ok" : "bg-line")}>
      <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

/**
 * A Design section (Figma B · Design): a clear 15px title with a hint, and a
 * chevron to open or close it, on a phone and a computer alike. Only
 * Background starts open, so the list isn't overwhelming.
 */
function DesignSection({ title, sub, startOpen = false, children }: { title: string; sub?: string; startOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  const only = useContext(OnlySections);
  if (only && !only.includes(title)) return null;
  if (only) {
    return (
      <section className="pb-2 pt-1">
        {only.length > 1 && <p className="mb-2 flex items-baseline gap-2 text-sm font-semibold">{title}{sub && <span className="text-xs font-normal text-muted">{sub}</span>}</p>}
        {children}
      </section>
    );
  }
  return (
    <section className="border-b border-line pb-3 last:border-b-0">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg text-left hover:text-ink">
        <span className="text-[15px] font-semibold">{title}</span>
        {sub && <span className="truncate text-xs text-muted">{sub}</span>}
        <ChevronDown size={18} className={cx("ml-auto shrink-0 text-muted transition", open && "rotate-180")} />
      </button>
      {open && <div className="mt-1.5 pb-2">{children}</div>}
    </section>
  );
}

function PanelTitle({ title, sub }: { title: string; sub?: string }) {
  return <p className="mb-2.5 flex items-baseline gap-2 text-sm font-semibold">{title}{sub && <span className="text-xs font-normal text-muted">{sub}</span>}</p>;
}

const inputCls = "min-h-11 w-full rounded-xl border border-line bg-app px-3.5 py-2.5 text-sm focus:border-ink focus:bg-surface lg:min-h-0";

/** Nothing selected: the page's own details and the list of cards. */
function PagePanel({
  page, blocks, onPatchPage, onAvatar, onSocials, onMakeCard, editIcon, onTheme, onSelect, onAdd, onToggle, onMove, armed, onArm, onDragStart, onDragEnter, onDragEnd, track,
}: {
  page: PageState; blocks: BlockRow[]; onPatchPage: (p: Partial<PageState>) => void; onAvatar: (u: string) => void; onSocials: (s: Social[]) => void;
  /** an icon under the name becomes a card on the page */
  onMakeCard?: (s: Social) => void;
  /** open this icon's edit row (tapped on the page) */
  editIcon?: { i: number; at: number } | null;
  /** the name and bio colours live in the theme */
  onTheme?: (t: Partial<Theme>) => void;
  onSelect: (id: string) => void; onAdd: () => void; onToggle: (id: string, v: boolean) => void;
  onMove: (id: string, dir: -1 | 1) => void; armed: string | null; onArm: (id: string | null) => void; onDragStart: (id: string) => void; onDragEnter: (id: string) => void; onDragEnd: () => void; track: Track;
}) {
  return (
    <div className="space-y-7">
      <section id="panel-profile" className="space-y-3.5">
        <PanelTitle title="Profile" />
        <AvatarUpload url={page.avatar_url} name={page.display_name || page.username} accent={page.theme.accent} onUploaded={onAvatar} track={track} />
        <label className="block">
          <span className="mb-1.5 flex text-xs font-semibold">Name <span className="ml-auto font-normal text-muted">{page.display_name.length} / 60</span></span>
          <input value={page.display_name} maxLength={60} placeholder="Your name" onChange={(e) => onPatchPage({ display_name: e.target.value })} className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1.5 flex text-xs font-semibold">Bio <span className="ml-auto font-normal text-muted">{page.bio.length} / 160</span></span>
          <textarea value={page.bio} maxLength={160} rows={2} placeholder="Say what you do in a line or two" onChange={(e) => onPatchPage({ bio: e.target.value })} className={cx(inputCls, "resize-none")} />
        </label>
        {onTheme && <HeaderColours t={page.theme} onTheme={onTheme} />}
      </section>

      <section>
        <PanelTitle title="Icons under your name" />
        <SocialsEditor socials={page.socials} onChange={onSocials} bare onMakeCard={onMakeCard} editAsk={editIcon} />
      </section>

      <section>
        <PanelTitle title="Cards" sub={blocks.length ? `${blocks.length} on your page · drag to reorder` : undefined} />
        {blocks.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">No cards yet. Add your first link, video or WhatsApp.</p>
        ) : (
          <ul className="space-y-2">
            {blocks.map((b) => (
              <li key={b.id} draggable={armed === b.id}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onDragStart(b.id); }}
                onDragEnter={() => onDragEnter(b.id)} onDragOver={(e) => e.preventDefault()} onDragEnd={onDragEnd}
                className="row-tap flex items-center gap-2.5 rounded-xl border border-line bg-surface py-2 pl-1.5 pr-2.5">
                <button type="button" aria-label={`Move ${titleOf(b)}. Use the up and down arrow keys, or drag.`} onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); onMove(b.id, e.key === "ArrowUp" ? -1 : 1); } }} onMouseDown={() => onArm(b.id)} onMouseUp={() => onArm(null)} onTouchStart={() => onArm(null)}
                  className="-my-2 grid h-11 w-9 shrink-0 cursor-grab place-items-center rounded-md text-muted/60 hover:text-ink active:cursor-grabbing"><GripVertical size={16} /></button>
                <button type="button" onClick={() => onSelect(b.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                  <CardIcon b={b} />
                  <span className="min-w-0 flex-1">
                    <span className={cx("block truncate text-[13px] font-semibold", !b.visible && "text-muted")}>{titleOf(b)}</span>
                    <span className={cx("block truncate text-xs", b.visible ? "text-muted" : "font-semibold text-[#FF5A36]")}>{metaOf(b)}</span>
                  </span>
                </button>
                <button type="button" aria-label={`${b.visible ? "Hide" : "Show"} ${titleOf(b)}`} aria-pressed={!b.visible} onClick={() => onToggle(b.id, !b.visible)} className="rounded-lg p-1.5 text-muted hover:bg-app hover:text-ink">
                  {b.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
              </li>
            ))}
          </ul>
        )}
        {/* stays at the bottom of the panel while the list scrolls (Figma B1). The
            panels around it have no bottom padding, so it sits flush at the bottom
            and the last card always scrolls fully above it */}
        <div className="sticky bottom-0 z-10 -mx-5 mt-1 bg-surface px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-3">
          <button type="button" onClick={onAdd} className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-semibold text-white hover:brightness-95">
            <Plus size={17} /> Add a card
          </button>
        </div>
      </section>
    </div>
  );
}

const HINT: Partial<Record<BlockKind, string>> = {
  video: "Paste a YouTube, Vimeo or TikTok link and it plays right on your page.",
  music: "Paste a Spotify, Apple Music or SoundCloud link and it plays right on your page.",
  tip: "Paste your Paystack, Flutterwave, Selar or any payment link.",
};

/** A card is selected: its settings in three tabs. */
function CardInspector({
  block: b, index, count, onBack, onPatch, onDelete, onDuplicate, track, finding, onFind, onSmart, onMakeIcon, forms, weekCapped = false,
}: {
  forms: FormChoice[];
  /** the weekly count was read up to a ceiling */
  weekCapped?: boolean;
  block: BlockRow; index: number; count: number; onBack: () => void; onPatch: (p: BlockPatch) => void; onDelete: () => void; onDuplicate: () => void;
  track: Track; finding: boolean; onFind: () => Promise<"found" | "none" | "error">; onSmart: () => void;
  /** a link to Instagram, TikTok and so on: move it under the name as an icon */
  onMakeIcon?: { platform: string; run: () => void };
}) {
  const [tab, setTab] = useState<"content" | "style" | "visibility">("content");
  const fields = FIELDS[b.kind];
  const titleField = fields.find((f) => f.key === "title");
  const restFields = fields.filter((f) => f.key !== "title");
  const hasStyle = true;
  const t = (k: typeof tab, label: string) => (
    <button type="button" onClick={() => setTab(k)} className={cx("flex-1 rounded-[9px] py-3 text-[13px] lg:py-2.5", tab === k ? "bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>{label}</button>
  );
  void index; void count;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div data-sheet-drag className="sticky top-0 z-10 space-y-3.5 border-b border-line bg-surface px-5 pb-4 pt-2 lg:static lg:pt-4">
        <button type="button" onClick={onBack} className="hidden items-center gap-1 text-[13px] font-medium text-muted hover:text-ink lg:inline-flex"><ChevronLeft size={16} /> All cards</button>
        <div className="flex items-center gap-3">
          <CardIcon b={b} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-bold">{titleOf(b)}</p>
            <p className="truncate text-xs text-muted">{BLOCK_KIND_LABEL[b.kind]}{b.kind === "link" ? " · opens in a new tab" : b.kind === "form" ? " · opens the form’s own page" : ""}</p>
          </div>
          <button type="button" onClick={onBack} aria-label="Close" className="-mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted lg:hidden"><span className="grid h-9 w-9 place-items-center rounded-full bg-subtle"><X size={18} /></span></button>
        </div>
        <div className="flex rounded-xl bg-subtle p-1">{t("content", "Content")}{hasStyle && t("style", "Style")}{t("visibility", "Visibility")}</div>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        {tab === "content" && (
          <>
            {b.kind === "form" && <FormCardContent b={b} forms={forms} onPatch={onPatch} />}
            {b.kind !== "form" && (b.kind === "link" || titleField) && (<>
              <label className="block">
                <span className="mb-1.5 flex text-xs font-semibold">Title <span className="ml-auto font-normal text-muted">shown on the card</span></span>
                <input value={b.data.title ?? ""} maxLength={80} onChange={(e) => onPatch({ title: e.target.value })} placeholder={titleField?.label ?? "Title"} className={inputCls} />
                <span className="mt-1 block text-right text-[11px] text-muted">{(b.data.title ?? "").length} / 80</span>
              </label>
              {isUnfinished(b) && (
                <p role="status" className="rounded-xl bg-[#FEF0C7] px-3 py-2 text-xs font-semibold text-[#93370D]">Unfinished card: it has no address yet, so visitors don’t see it on your page.</p>
              )}
            </>)}
            {b.kind === "link" && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold">Link</span>
                {/* saved when you finish (leave the box or press Enter), not on every key: a half-typed address must never reach the live link */}
                <input key={`${b.id}|${b.link?.destination ?? ""}`} defaultValue={b.link?.destination ?? ""}
                  onBlur={(e) => { const v = e.target.value.trim(); if (v !== (b.link?.destination ?? "")) onPatch({ url: v }); }}
                  onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                  placeholder="https://…" inputMode="url" className={inputCls} />
              </label>
            )}
            {b.kind !== "form" && restFields.map((f) => (
              <FieldInput key={f.key} def={f} value={b.data[f.key] ?? ""} onChange={(v) => onPatch({ data: f.type === "phone" ? { phone: normalisePhone(v, b.data.cc || "233"), cc: b.data.cc || "233" } : { [f.key]: v } })} cc={b.data.cc || "233"} onCc={(c) => onPatch({ data: { cc: c, phone: normalisePhone(localPart(b.data.phone, b.data.cc || "233"), c) } })} track={track}
                cropAs={b.kind === "photo" && f.key === "image" ? {
                  shape: b.data.look === "square" ? "square" : b.data.look === "round" ? "circle" : "wide",
                  shapes: ["wide", "square", "circle"],
                  // Wide makes the card wide and the whole row; Square and Round match those styles
                  onShape: (s) => onPatch(s === "wide" ? { data: { look: "wide" }, size: "w" } : { data: { look: s === "circle" ? "round" : "square" } }),
                } : undefined} />
            ))}
            {HINT[b.kind] && <p className="text-xs text-muted">{HINT[b.kind]}</p>}
            {onMakeIcon && (
              // Figma B · card to icon: one tap moves it under the name (undo brings it back)
              <button type="button" onClick={onMakeIcon.run} className="flex w-full items-center gap-3 rounded-2xl bg-accent-soft p-3 text-left hover:brightness-[0.98] active:scale-[0.99]">
                <BrandTile k={onMakeIcon.platform} size={30} radius={9} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold">Show as an icon under your name</span>
                  <span className="block text-xs text-muted">The card goes, the link stays.</span>
                </span>
                <ChevronRight size={16} className="row-chev text-muted" />
              </button>
            )}
            {b.link && (
              <div className="space-y-2 rounded-2xl bg-app p-4">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold">Short link</p>
                    <p className="truncate text-sm font-semibold text-accent">{shortUrl(b.link.slug).replace(/^https?:\/\//, "")}</p>
                  </div>
                  <CopyButton text={shortUrl(b.link.slug)} label="Copy" className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2" />
                </div>
                <a href={`/dashboard/analytics/${b.link_id}`} className="flex items-center text-[13px] font-semibold">
                  {b.week === undefined
                    ? <>{fmtNumber(b.clicks ?? 0)} {(b.clicks ?? 0) === 1 ? "click" : "clicks"} so far</>
                    : <>{fmtNumber(b.week)}{weekCapped ? "+" : ""} {b.week === 1 && !weekCapped ? "click" : "clicks"} this week</>}
                  <span className="ml-auto inline-flex items-center gap-0.5 text-xs text-muted">See insights <ChevronRight size={14} /></span>
                </a>
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onDuplicate} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-[13px] font-semibold hover:bg-subtle"><Copy size={15} /> Duplicate</button>
              <button type="button" onClick={onDelete} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-[13px] font-semibold text-danger hover:bg-[#FEE4E2]"><Trash2 size={15} /> Delete</button>
            </div>
            <p className="text-xs text-muted">Changes save on their own. Deleting can be undone.</p>
          </>
        )}
        {tab === "style" && hasStyle && <StylePanel block={b} onPatch={onPatch} track={track} finding={finding} onFind={onFind} />}
        {tab === "visibility" && (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-line p-4">
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Show on my page</p><p className="text-xs text-muted">Turn off to hide it without deleting it.</p></div>
              <Switch on={b.visible} onChange={(v) => onPatch({ visible: v })} label={b.visible ? "Hide" : "Show"} />
            </div>
            <div className="space-y-1.5 rounded-2xl border border-line p-4">
              <p className="text-sm font-semibold">Who sees it</p>
              <p className="text-xs leading-relaxed text-muted">Everyone. To show it only to some visitors (from TikTok, in Ghana, returning fans), use a Smart rule.</p>
              <button type="button" onClick={onSmart} className="inline-flex items-center gap-0.5 text-xs font-semibold text-accent">Open Smart <ChevronRight size={14} /></button>
            </div>
          </>
        )}
      </div>
    </div>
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
function WidthDiagram({ half }: { half: boolean }) {
  return (
    <span className="flex h-[34px] w-[78px] gap-1.5" aria-hidden>
      <i className={cx("block h-full rounded-md bg-accent", half ? "w-[36px]" : "w-full")} />
      {half && <i className="block h-full w-[36px] rounded-md bg-line" />}
    </span>
  );
}

const WIDTH_OPTIONS: { value: BlockSize; label: string; hint: string }[] = [
  { value: "w", label: "Full width", hint: "The whole row" },
  { value: "s", label: "Half width", hint: "Two sit side by side" },
];

const QUICK_BG = ["#14130F", "#FFFFFF", "#FF5A36", "#FFD23F", "#1ED760", "#3B82F6", "#8B5CF6", "#EC4899"];
const QUICK_FG = ["#FFFFFF", "#14130F", "#FF5A36", "#FFD23F"];

function Swatches({ label, value, options, onPick }: { label: string; value?: string; options: string[]; onPick: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-[84px] text-xs font-semibold">{label}</span>
      {options.map((c) => (
        <button key={c} type="button" aria-label={`${label} ${c}`} onClick={() => onPick(c)}
          className={cx("relative h-7 w-7 rounded-full border before:absolute before:-inset-2 before:content-['']", (value ?? "").toUpperCase() === c ? "border-[3px] border-ink" : "border-line")} style={{ background: c }} />
      ))}
      <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-1.5 pr-3 text-xs font-semibold">
        <span className="relative h-[18px] w-[18px] overflow-hidden rounded-full" style={{ background: value || "conic-gradient(#ff4d4d, #ffd23f, #1ed760, #3b82f6, #8b5cf6, #ff4d4d)" }}>
          <input type="color" value={value || "#FFFFFF"} onChange={(e) => onPick(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </span>
        Custom
      </label>
    </div>
  );
}

function StylePanel({ block: b, onPatch, track, finding = false, onFind }: { block: BlockRow; onPatch: (p: BlockPatch) => void; track: <T extends { ok: boolean }>(p: Promise<T>) => Promise<T>; finding?: boolean; onFind?: () => Promise<"found" | "none" | "error"> }) {
  const [uploading, setUploading] = useState(false);
  const [findNote, setFindNote] = useState("");
  const [cropDialog, crop] = useCrop();
  const target = b.link?.destination ?? b.data.url;
  const thumb = videoThumb(target);
  const canPicture = ["link", "video", "music", "whatsapp", "tip", "map"].includes(b.kind);
  const pictureNow = b.data.thumb || (b.kind === "video" && thumb ? "video" : "icon");
  const canSite = b.kind === "link" && wantsSitePreview(target);
  const sitePic = b.data.preview || "";
  const upload = async (picked: File | undefined) => {
    if (!picked) return;
    const file = await crop(picked, { shape: shapeFor(b.size), shapes: ["square", "tall", "wide"] });
    if (!file) return;
    setUploading(true);
    const fd = new FormData(); fd.set("file", file);
    const r = await track(uploadBlockImage(fd));
    setUploading(false);
    if (r.ok && "url" in r) onPatch({ data: { image: (r as { url: string }).url, thumb: "image" } });
  };
  // A pasted link that points at a video or song can play on the page too,
  // not only cards added with "Add video".
  const canEmbed = ["video", "music", "link"].includes(b.kind) && !!embedFor(target);
  const looks = (LOOKS[b.kind] ?? []).filter((l) => l.value !== "player" || canEmbed);
  // Unset is the slim row.
  const auto = (b.kind === "video" || b.kind === "music") && canEmbed ? "player"
    : b.kind === "photo" ? "wide" : b.kind === "note" ? "quote"
    : "classic";
  const current = b.data.look || auto;
  const bg = b.data.bg, fg = b.data.fg;
  if (b.kind === "heading") return <HeadingStyle b={b} onPatch={onPatch} />;
  if (b.kind === "form") return <FormCardStyle b={b} onPatch={onPatch} />;
  return (
    <div className="space-y-5">
      {cropDialog}
      {(
        <div>
          <p className="mb-2 text-xs font-semibold">Width <span className="font-normal text-muted">how much room this card takes</span></p>
          <div className="grid grid-cols-2 gap-2.5">
            {WIDTH_OPTIONS.map((o) => {
              const on = isHalfWidth(b.size) === (o.value === "s");
              return (
                <button key={o.value} type="button" onClick={() => onPatch({ size: o.value })} aria-pressed={on}
                  className={cx("flex flex-col items-center gap-2 rounded-2xl border bg-surface px-2.5 py-3 text-center", on ? "border-2 border-ink" : "row-tap border-line")}>
                  <WidthDiagram half={o.value === "s"} />
                  <span className={cx("text-[13px]", on ? "font-semibold" : "font-medium")}>{o.label}</span>
                  <span className="text-xs leading-snug text-muted">{o.hint}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 rounded-xl bg-app px-3 py-2 text-xs leading-relaxed text-muted">Every card can be full or half width. Two halves in a row sit beside each other.</p>
        </div>
      )}
      {looks.length > 1 && (
        <div>
          <p className="mb-2 text-xs font-semibold">Style <span className="font-normal text-muted">what the card looks like</span></p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {looks.map((l) => (
              <button key={l.value} type="button" onClick={() => onPatch({ data: { look: l.value === auto ? "" : l.value }, ...(b.kind === "photo" && l.value === "wide" && isHalfWidth(b.size) ? { size: "w" as BlockSize } : {}) })} aria-pressed={current === l.value}
                className={cx("flex flex-col items-center gap-2 rounded-2xl border bg-surface px-2.5 py-3 text-center", current === l.value ? "border-2 border-ink" : "border-line hover:bg-app")}>
                <MiniLook value={l.value} />
                <span className={cx("text-[13px]", current === l.value ? "font-semibold" : "font-medium")}>{l.label}</span>
                <span className="text-xs leading-snug text-muted">{l.hint}</span>
              </button>
            ))}
          </div>
          {current === "player" && b.link && (
            <p className="mt-2 text-xs text-muted">It plays on your page, so taps on it aren&apos;t counted as clicks. Pick Slim row or Picture card to count them.</p>
          )}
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
                  { }
                  <img src={sitePic} alt="" className="h-[54px] w-full rounded-xl object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = "hidden"; }} />
                  Website preview
                </button>
                <button type="button" onClick={() => { onPatch({ data: { preview: "", ...(pictureNow === "site" ? { thumb: "icon" } : {}) } }); setFindNote(""); }}
                  className="text-xs font-semibold text-[#FF5A36] hover:underline">Remove</button>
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
                { }
                <img src={thumb} alt="" className="h-[54px] w-full rounded-xl object-cover" />Video thumbnail
              </button>
            )}
            <label className={cx("flex w-[116px] cursor-pointer flex-col items-center gap-2 rounded-2xl border bg-surface px-2 pb-2.5 pt-3 text-xs font-medium", pictureNow === "image" ? "border-2 border-ink font-semibold" : "border-line text-muted hover:bg-app")}>
              {b.data.image
                 
                ? <img src={b.data.image} alt="" className="h-[54px] w-full rounded-xl object-cover" />
                : <span className="grid h-[54px] w-full place-items-center rounded-xl border border-dashed border-line text-muted">{uploading ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}</span>}
              {b.data.image ? "My image" : "Upload image"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </div>
          <p className="mt-2 text-xs text-muted">{findNote ? `${findNote} ` : ""}{thumb ? "Video links pick up their thumbnail on their own. " : canSite ? "We look for the website’s own picture when you add a link. " : ""}Square images look best. PNG, JPG or WebP up to 5 MB.</p>
        </div>
      )}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold">Colours <span className="font-normal text-muted">leave empty to follow your theme</span></p>
        <Swatches label="Background" value={bg} options={QUICK_BG} onPick={(c) => onPatch({ data: { bg: c } })} />
        <Swatches label="Text" value={fg} options={QUICK_FG} onPick={(c) => onPatch({ data: { fg: c } })} />
        {(bg || fg) && <button type="button" onClick={() => onPatch({ data: { bg: "", fg: "" } })} className="text-xs font-semibold text-accent">Reset to theme</button>}
      </div>
      <CardFont b={b} onPatch={onPatch} />
      {b.kind === "note" && <NoteText b={b} onPatch={onPatch} />}
      <CardShadow b={b} onPatch={onPatch} />
    </div>
  );
}

/** Font for this card only. "Theme font" follows the Design tab. */
function CardFont({ b, onPatch }: { b: BlockRow; onPatch: (p: BlockPatch) => void }) {
  const gate = useContext(FontGateCtx);
  const now = (b.data.font ?? "") as FontKey | "";
  return (
    <div>
      <p className="mb-2 text-xs font-semibold">Font <span className="font-normal text-muted">for this card only</span></p>
      <div className="flex flex-wrap gap-1.5">
        {([["", "Theme font"], ...FONT_ORDER.map((k) => [k, FONTS[k].label.replace(" Display", "")])] as [string, string][]).map(([k, label]) => {
          const lock = gate.lockFor(k, [now, gate.pageFont]);
          return (
          <button key={k || "theme"} type="button" onClick={() => (lock ? gate.ask(k) : onPatch({ data: { font: k } }))} aria-pressed={now === k}
            className={cx("inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-2 text-[13px]", now === k ? "border-ink bg-ink font-semibold text-white" : "border-line bg-surface font-medium hover:bg-app")}
            style={k ? { fontFamily: FONTS[k as FontKey].stack } : undefined}>{label}{lock && <LockTag tag={lock} />}</button>
          );
        })}
      </div>
    </div>
  );
}

/** Shadow for this card only. "Theme" follows the Design tab. */
function CardShadow({ b, onPatch }: { b: BlockRow; onPatch: (p: BlockPatch) => void }) {
  const now = b.data.shadow ?? "";
  const opts: [string, string, string | undefined][] = [["", "Theme", undefined], ["none", "None", "none"], ["soft", "Soft", "0 6px 14px rgba(0,0,0,0.18)"], ["hard", "Hard", "3px 3px 0 #14130F"]];
  return (
    <div>
      <p className="mb-2 text-xs font-semibold">Shadow <span className="font-normal text-muted">for this card only</span></p>
      <div className="grid grid-cols-4 gap-2">
        {opts.map(([k, label, sh]) => (
          <button key={k || "theme"} type="button" onClick={() => onPatch({ data: { shadow: k } })} aria-pressed={now === k}
            className={cx("flex flex-col items-center gap-2 rounded-xl border bg-surface px-1 pb-2 pt-3 text-xs", now === k ? "border-2 border-ink font-semibold" : "row-tap border-line font-medium")}>
            <span className={cx("h-5 w-10 rounded-md border border-line bg-surface", k === "" && "border-dashed")} style={sh && sh !== "none" ? { boxShadow: sh } : undefined} />
            {label}
          </button>
        ))}
      </div>
      {now !== "none" && (
        <div className="mt-3">
          <Swatches label="Shadow colour" value={b.data.shadowColor ?? ""} options={SHADOW_COLOURS} onPick={(c) => onPatch({ data: { shadowColor: c } })} />
        </div>
      )}
    </div>
  );
}

/**
 * Name and bio colours on their own (Figma B · Header colours), so they can be
 * read over a dark photo or a busy background. "Theme" goes back to the page's
 * text colour.
 */
function HeaderColours({ t, onTheme }: { t: Theme; onTheme: (p: Partial<Theme>) => void }) {
  const opts = ["#14130F", "#FFFFFF", "#FF5A36", "#FFE9E3", "#F59E0B", "#3B82F6", "#8B5CF6"];
  return (
    <div className="space-y-2.5 rounded-2xl bg-app p-3">
      <p className="text-xs font-semibold text-ink/75">Colours <span className="font-normal text-muted">for your name and bio only</span></p>
      <Swatches label="Name" value={t.nameColor ?? ""} options={opts} onPick={(c) => onTheme({ nameColor: c || undefined })} />
      <Swatches label="Bio" value={t.bioColor ?? ""} options={opts} onPick={(c) => onTheme({ bioColor: c || undefined })} />
      {(t.nameColor || t.bioColor) && (
        <button type="button" onClick={() => onTheme({ nameColor: undefined, bioColor: undefined })} className="text-xs font-semibold text-accent hover:underline">Back to the page&apos;s text colour</button>
      )}
    </div>
  );
}

/** Colours offered for shadows: ink, the brand orange, and a few that read well on most pages. */
const SHADOW_COLOURS = ["#14130F", "#FF5A36", "#8B5CF6", "#3B82F6", "#1ED760", "#F59E0B", "#E1306C"];

/** Headings get their own small set: colour, font, size and where they sit. */
/** A note's text: size, alignment, weight, italic, quote mark and border (Figma "Note · Style"). */
function NoteText({ b, onPatch }: { b: BlockRow; onPatch: (p: BlockPatch) => void }) {
  const seg = (on: boolean) => cx("min-h-10 flex-1 rounded-[10px] border text-[13px]", on ? "border-ink bg-ink font-semibold text-white" : "border-line bg-surface font-medium hover:bg-app");
  const look = b.data.look || "quote";
  const size = b.data.tsize || "m";
  const align = b.data.align || (look === "quote" ? "centre" : "left");
  const weight = b.data.weight || (look === "plain" ? "regular" : "bold");
  const row = (label: string, opts: readonly (readonly [string, string])[], now: string, key: string) => (
    <div>
      <p className="mb-2 text-xs font-semibold">{label}</p>
      <div className="flex gap-2">{opts.map(([k, l]) => <button key={k} type="button" aria-pressed={now === k} onClick={() => onPatch({ data: { [key]: k } })} className={seg(now === k)}>{l}</button>)}</div>
    </div>
  );
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold">Text <span className="font-normal text-muted">how the words look</span></p>
      {row("Size", [["s", "S"], ["m", "M"], ["l", "L"], ["xl", "XL"]], size, "tsize")}
      {row("Align", [["left", "Left"], ["centre", "Centre"], ["right", "Right"]], align, "align")}
      {row("Weight", [["regular", "Regular"], ["bold", "Bold"]], weight, "weight")}
      {row("Italic", [["", "Off"], ["1", "On"]], b.data.italic === "1" ? "1" : "", "italic")}
      {look === "quote" && row("Quote mark", [["", "Show"], ["off", "Hide"]], b.data.qmark === "off" ? "off" : "", "qmark")}
      {row("Border", [["", "None"], ["thin", "Thin"], ["thick", "Thick"]], b.data.border || "", "border")}
    </div>
  );
}

function HeadingStyle({ b, onPatch }: { b: BlockRow; onPatch: (p: BlockPatch) => void }) {
  const seg = (on: boolean) => cx("flex-1 rounded-[10px] border py-2 text-[13px]", on ? "border-ink bg-ink font-semibold text-white" : "border-line bg-surface font-medium hover:bg-app");
  const size = b.data.hsize || "m", align = b.data.align || "left";
  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <p className="text-xs font-semibold">Colour <span className="font-normal text-muted">leave empty to follow your theme</span></p>
        <Swatches label="Text" value={b.data.fg} options={[...QUICK_FG, "#1ED760", "#3B82F6"]} onPick={(c) => onPatch({ data: { fg: c } })} />
        {b.data.fg && <button type="button" onClick={() => onPatch({ data: { fg: "" } })} className="text-xs font-semibold text-accent">Reset to theme</button>}
      </div>
      <CardFont b={b} onPatch={onPatch} />
      <div>
        <p className="mb-2 text-xs font-semibold">Size</p>
        <div className="flex gap-2">{([["s", "Small"], ["m", "Medium"], ["l", "Large"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => onPatch({ data: { hsize: k } })} className={seg(size === k)}>{l}</button>)}</div>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold">Align</p>
        <div className="flex gap-2">{([["left", "Left"], ["centre", "Centre"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => onPatch({ data: { align: k } })} className={seg(align === k)}>{l}</button>)}</div>
      </div>
    </div>
  );
}

/** Under a date box: which time zone the time is in, and a warning when it has already passed. */
function TimeZoneNote({ value }: { value: string }) {
  const [zone, setZone] = useState("");
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ")), []);
  const t = new Date(value).getTime();
  const passed = !Number.isNaN(t) && t < Date.now();
  return (
    <span className="mt-1.5 block text-xs text-muted">
      {zone ? `The time is in this phone's time zone (${zone}). Everyone sees the same moment, wherever they are.` : ""}
      {!value && <span className="mt-1 block font-semibold text-[#B54708]">Pick a date and time, or this card stays off your page.</span>}
      {passed && <span className="mt-1 block font-semibold text-[#B54708]">That time has already passed, so people will see &ldquo;{Date.now() - t > 86_400_000 ? "Ended" : "Live now"}&rdquo;.</span>}
    </span>
  );
}

/** The part of a stored full number after its country code, for the box. */
function localPart(phone: string | undefined, cc: string) {
  const p = (phone ?? "").replace(/\D/g, "");
  return p.startsWith(cc) && p.length > cc.length ? p.slice(cc.length) : p;
}

/** WhatsApp number: pick the country, then type the number the way you dial it (0801… is fine). */
function PhoneField({ value, cc, onChange, onCc, cls, label, placeholder }: { value: string; cc: string; onChange: (v: string) => void; onCc?: (c: string) => void; cls: string; label: string; placeholder?: string }) {
  const [raw, setRaw] = useState(() => localPart(value, cc));
  const digits = normalisePhone(raw, cc);
  return (
    <div className="block">
      <span className="mb-1.5 block text-xs font-semibold">{label}</span>
      <div className="flex gap-2">
        <select aria-label="Country" value={cc} onChange={(e) => { onCc?.(e.target.value); }} className={cls + " !w-auto max-w-[44%] shrink-0"}>
          {COUNTRY_CODES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
        </select>
        <input value={raw} inputMode="tel" autoComplete="off" placeholder={placeholder} aria-label="Number" onChange={(e) => { setRaw(e.target.value); onChange(e.target.value); }} className={cls + " min-w-0 flex-1"} />
      </div>
      <span className="mt-1 block text-xs text-muted">{digits.length >= 8 ? `People will message +${digits}` : "Type your number. Starting with 0 is fine."}</span>
    </div>
  );
}

function FieldInput({
  def, value, onChange, track, cropAs, cc, onCc,
}: {
  /** a WhatsApp card: the country the number is in */
  cc?: string; onCc?: (c: string) => void;
  def: (typeof FIELDS)[BlockKind][number]; value: string; onChange: (v: string) => void; track: <T extends { ok: boolean }>(p: Promise<T>) => Promise<T>;
  /** a photo card: the shapes match its styles, and the one they pick becomes the card's style */
  cropAs?: { shape: CropShape; shapes: CropShape[]; onShape: (s: CropShape) => void };
}) {
  const cls = "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm focus:border-ink";
  const [busy, setBusy] = useState(false);
  const [cropDialog, crop] = useCrop();
  if (def.type === "phone") return <PhoneField value={value} cc={cc ?? "233"} onChange={onChange} onCc={onCc} cls={cls} label={def.label} placeholder={def.placeholder} />;
  return (
    <label className="block">
      {cropDialog}
      <span className="mb-1.5 block text-xs font-semibold">{def.label}</span>
      {def.type === "textarea" ? (
        <textarea value={value} rows={3} maxLength={300} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} className={cx(cls, "resize-none")} />
      ) : def.type === "select" ? (
        <select value={value || def.options?.[0]?.value} onChange={(e) => onChange(e.target.value)} className={cls}>
          {def.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : def.type === "datetime" ? (
        <>
          <input type="datetime-local" value={toLocalInput(value)} className={cls}
            onChange={(e) => { const d = new Date(e.target.value); onChange(Number.isNaN(d.getTime()) ? "" : d.toISOString()); }} />
          <TimeZoneNote value={value} />
        </>
      ) : def.type === "image" ? (
        <span className="flex items-center gap-3">
          {value
             
            ? <img src={value} alt="" className="h-14 w-14 rounded-xl object-cover" />
            : <span className="grid h-14 w-14 place-items-center rounded-xl bg-app text-muted"><ImageIcon size={20} /></span>}
          <span className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-semibold hover:bg-subtle">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />} {value ? "Change photo" : "Upload a photo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async (e) => {
              const picked = e.target.files?.[0];
              e.target.value = "";
              if (!picked) return;
              const file = await crop(picked, cropAs ?? { shape: "tall", shapes: ["square", "tall", "wide"] });
              if (!file) return;
              setBusy(true);
              const fd = new FormData(); fd.set("file", file);
              const r = await track(uploadBlockImage(fd));
              setBusy(false);
              if (r.ok && "url" in r) onChange((r as { url: string }).url);
            }} />
          </span>
        </span>
      ) : (
        <input value={value} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)}
          onBlur={def.key === "url" && value.trim() && !/^https?:\/\//i.test(value.trim()) ? () => onChange(`https://${value.trim()}`) : undefined} className={cls} />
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
      <span className="min-w-0 flex-1"><span className="block text-xs font-semibold">{label}</span><span className="text-xs uppercase text-muted">{value}</span></span>
    </label>
  );
}


/** Design: ready-made themes first, then fine-tuning. */
/**
 * A choice in the Design tab (Figma "Design · selection cards"): a small
 * preview with its name under it. The one the page uses has an ink outline and
 * a ✓, so it reads as "this is what my page uses", not as a tab to switch to.
 */
function Choice({ on, onClick, label, children, title }: { on: boolean; onClick: () => void; label: ReactNode; children: ReactNode; title?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} title={title}
      className={cx("relative flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border bg-surface p-2 pb-2.5 text-center transition", on ? "border-ink ring-1 ring-ink" : "row-tap border-line")}>
      {on && <span className="absolute -right-1.5 -top-1.5 z-10 grid h-5 w-5 place-items-center rounded-full bg-ink text-white ring-2 ring-surface"><Check size={12} strokeWidth={3} /></span>}
      <span className="flex h-12 w-full items-center justify-center overflow-hidden rounded-xl bg-app px-2.5">{children}</span>
      <span className={cx("max-w-full truncate text-xs", on ? "font-semibold text-ink" : "font-medium text-muted")}>{label}</span>
    </button>
  );
}

/** A smaller choice with no preview (Blur, Darken): a pill with a ✓ when chosen. */
function ChoiceChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={cx("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px]", on ? "border-ink bg-surface font-semibold ring-1 ring-ink" : "border-line bg-surface font-medium text-muted hover:text-ink")}>
      {on && <span className="grid h-4 w-4 place-items-center rounded-full bg-ink text-white"><Check size={10} strokeWidth={3} /></span>}
      {children}
    </button>
  );
}

const SubLabel = ({ children }: { children: ReactNode }) => <p className="mb-2 mt-3.5 text-xs font-semibold text-ink/75 first:mt-1">{children}</p>;

/** On a phone each design tool shows only its own sections (and opens them all). */
const OnlySections = createContext<string[] | null>(null);

function DesignPanel({
  page, onTheme, track, only, photoLocked,
}: { page: PageState; onTheme: (t: Partial<Theme>) => void; track: Track; only?: string[]; /** Free: a photo background is on Starter */ photoLocked?: boolean }) {
  const lock = usePlanLock();
  const gate = useContext(FontGateCtx);
  const t = page.theme;
  const [busyBg, setBusyBg] = useState(false);
  const [cropDialog, crop] = useCrop();
  const mode = t.bgMode ?? "solid";
  const nameAlign = t.headerAlign ?? ((t.header ?? "row") === "stacked" ? "centre" : "left");
  const iconAlign = t.iconAlign ?? (nameAlign === "centre" ? "centre" : "left");
  const bar = (w: string, dark = true) => <i className={cx("block h-1.5 rounded", dark ? "bg-ink" : "h-1 bg-line")} style={{ width: w }} />;
  return (
    <OnlySections.Provider value={only ?? null}>
    <div className="space-y-3">
      <DesignSection title="Background" sub="what's behind your page" startOpen>
        {cropDialog}
        <div className="grid grid-cols-3 gap-2.5">
          <Choice on={mode === "solid"} onClick={() => onTheme({ bgMode: "solid" })} label="Colour">
            <i className="block h-8 w-full rounded-lg border border-line/70" style={{ background: t.bg }} />
          </Choice>
          <Choice on={mode === "gradient"} onClick={() => onTheme({ bgMode: "gradient", ...(!t.bg2 ? { bg2: t.accent } : {}) })} label="Gradient">
            <i className="block h-8 w-full rounded-lg" style={{ background: `linear-gradient(160deg, ${t.bg}, ${t.bg2 ?? t.accent})` }} />
          </Choice>
          <Choice on={mode === "image"} onClick={() => (photoLocked && mode !== "image" ? lock?.ask("photoBg") : onTheme({ bgMode: "image" }))}
            label={photoLocked && mode !== "image" ? <span className="inline-flex items-center gap-1"><Lock size={11} strokeWidth={2.4} aria-hidden />Photo · Starter</span> : "Photo"}>
            {t.bgImage
               
              ? <img src={t.bgImage} alt="" className="h-8 w-full rounded-lg object-cover" />
              : <span className="grid h-8 w-full place-items-center rounded-lg bg-[#2F3E55] text-white/80"><ImageIcon size={15} /></span>}
          </Choice>
        </div>
        {/* only the chosen one's settings */}
        {mode === "solid" && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {PAGE_COLOURS.map((c) => (
              <button key={c} type="button" aria-label={`Background ${c}`} onClick={() => onTheme({ bg: c })}
                className={cx("relative h-8 w-8 rounded-full border before:absolute before:-inset-1.5 before:content-['']", t.bg.toUpperCase() === c ? "border-[3px] border-ink" : "border-line")} style={{ background: c }} />
            ))}
            <label className="relative h-8 w-8 cursor-pointer rounded-full border border-line before:absolute before:-inset-1.5 before:content-['']" style={{ background: "conic-gradient(#ff4d4d, #ffd23f, #1ed760, #3b82f6, #8b5cf6, #ff4d4d)" }} aria-label="Any colour">
              <input type="color" value={t.bg} onChange={(e) => onTheme({ bg: e.target.value.toUpperCase() })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            </label>
          </div>
        )}
        {mode === "gradient" && (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <ColourField label="Top colour" value={t.bg} onChange={(v) => onTheme({ bg: v })} />
            <ColourField label="Bottom colour" value={t.bg2 ?? t.accent} onChange={(v) => onTheme({ bg2: v })} />
          </div>
        )}
        {mode === "image" && (
          <div className="mt-3 space-y-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-semibold hover:bg-subtle">
              {busyBg ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />} {t.bgImage ? "Change photo" : "Upload a photo"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async (e) => {
                const picked = e.target.files?.[0];
                e.target.value = "";
                if (!picked) return;
                const file = await crop(picked, { shape: "tall", shapes: ["tall", "square", "wide"], title: "Crop the background" });
                if (!file) return;
                setBusyBg(true);
                const fd = new FormData(); fd.set("file", file);
                const r = await track(uploadBlockImage(fd));
                setBusyBg(false);
                if (r.ok && "url" in r) onTheme({ bgImage: (r as { url: string }).url, bgMode: "image" });
              }} />
            </label>
            {t.bgImage && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <SubLabel>Blur</SubLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {([[0, "None"], [6, "Light"], [14, "Strong"]] as const).map(([v, n]) => (
                      <ChoiceChip key={n} on={(t.bgBlur ?? 0) === v} onClick={() => onTheme({ bgBlur: v || undefined })}>{n}</ChoiceChip>
                    ))}
                  </div>
                </div>
                <div>
                  <SubLabel>Darken</SubLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {([[0, "None"], [0.25, "Light"], [0.5, "Strong"]] as const).map(([v, n]) => (
                      <ChoiceChip key={n} on={(t.bgDim ?? 0) === v} onClick={() => onTheme({ bgDim: v || undefined })}>{n}</ChoiceChip>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </DesignSection>

      <DesignSection title="Fine-tune colours" sub="every colour on your page">
        <div className="grid grid-cols-2 gap-2.5">
          <ColourField label="Background" value={t.bg} onChange={(v) => onTheme({ bg: v })} />
          <ColourField label="Text" value={t.text} onChange={(v) => onTheme({ text: v })} />
          <ColourField label="Accent" value={t.accent} onChange={(v) => onTheme({ accent: v })} />
          <ColourField label="Cards" value={t.button} onChange={(v) => onTheme({ button: v })} />
          <ColourField label="Card text" value={t.buttonText} onChange={(v) => onTheme({ buttonText: v })} />
        </div>
      </DesignSection>

      <DesignSection title="Header" sub="how your name shows">
        <div className="grid grid-cols-3 gap-2.5">
          <Choice on={(t.header ?? "row") === "row"} onClick={() => onTheme({ header: "row" })} label="Row">
            <span className="flex w-full items-center gap-1.5"><i className="block h-4 w-4 shrink-0 rounded-full bg-accent" /><span className="flex-1 space-y-1">{bar("100%")}{bar("66%", false)}</span></span>
          </Choice>
          <Choice on={t.header === "stacked"} onClick={() => onTheme({ header: "stacked" })} label="Stacked">
            <span className="flex flex-col items-center gap-1"><i className="block h-3.5 w-3.5 rounded-full bg-accent" />{bar("34px")}{bar("24px", false)}</span>
          </Choice>
          <Choice on={t.header === "name"} onClick={() => onTheme({ header: "name" })} label="Name only">
            <span className="flex flex-col items-center gap-1">{bar("40px")}{bar("28px", false)}</span>
          </Choice>
        </div>
        <div className="mt-4"><HeaderColours t={t} onTheme={onTheme} /></div>
      </DesignSection>

      <DesignSection title="Profile picture" sub="its shape">
        <div className="grid grid-cols-3 gap-2.5">
          {([["circle", "Circle"], ["rounded", "Rounded"], ["none", "No picture"]] as const).map(([k, label]) => (
            <Choice key={k} on={(t.avatar ?? "circle") === k} onClick={() => onTheme({ avatar: k })} label={label}>
              {k === "none"
                ? <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-dashed border-line text-muted"><X size={12} /></span>
                : <i className={cx("block h-7 w-7 bg-accent", k === "circle" ? "rounded-full" : "rounded-lg")} />}
            </Choice>
          ))}
        </div>
      </DesignSection>

      <DesignSection title="Alignment" sub="where your name and icons sit">
        <SubLabel>Name</SubLabel>
        <div className="grid grid-cols-2 gap-2.5">
          {([["left", "Left"], ["centre", "Centre"]] as const).map(([k, label]) => (
            <Choice key={k} on={nameAlign === k} onClick={() => onTheme({ headerAlign: k })} label={label}>
              <span className={cx("flex w-full flex-col gap-1", k === "centre" ? "items-center" : "items-start")}>{bar("44%")}{bar("30%", false)}</span>
            </Choice>
          ))}
        </div>
        <SubLabel>Icons</SubLabel>
        <div className="grid grid-cols-3 gap-2.5">
          {([["left", "Left"], ["centre", "Centre"], ["right", "Right"]] as const).map(([k, label]) => (
            <Choice key={k} on={iconAlign === k} onClick={() => onTheme({ iconAlign: k })} label={label}>
              <span className={cx("flex w-full gap-1", k === "centre" ? "justify-center" : k === "right" ? "justify-end" : "justify-start")}>
                {[0, 1, 2].map((i) => <i key={i} className="block h-2.5 w-2.5 rounded-full bg-ink" />)}
              </span>
            </Choice>
          ))}
        </div>
      </DesignSection>

      <DesignSection title="Icons under your name" sub="how the round icons look">
        <div className="grid grid-cols-2 gap-2.5">
          <Choice on={(t.iconColor ?? "theme") === "theme"} onClick={() => onTheme({ iconColor: undefined })} label="Match my theme">
            <span className="flex gap-1.5">{["instagram", "tiktok", "youtube"].map((k) => <span key={k} className="grid h-6 w-6 place-items-center rounded-full" style={{ background: t.button }}><BrandGlyph k={k} size={12} color={t.buttonText} /></span>)}</span>
          </Choice>
          <Choice on={t.iconColor === "brand"} onClick={() => onTheme({ iconColor: "brand" })} label="Brand colours">
            <span className="flex gap-1.5">{["instagram", "tiktok", "youtube"].map((k) => <RealBrandIcon key={k} k={k} size={24} />)}</span>
          </Choice>
        </div>
      </DesignSection>

      <DesignSection title="Font" sub="for your whole page">
        <div className="grid grid-cols-3 gap-2.5">
          {FONT_ORDER.map((k) => {
            const f = FONTS[k];
            const lock = gate.lockFor(k, [t.font]);
            return (
              <Choice key={k} on={t.font === k} onClick={() => (lock ? gate.ask(k) : onTheme({ font: k }))}
                label={lock ? <span className="flex flex-col items-center gap-1">{f.label}<LockTag tag={lock} /></span> : f.label}>
                <span className="text-2xl leading-none" style={{ fontFamily: f.stack }}>Aa</span>
              </Choice>
            );
          })}
        </div>
        </DesignSection>

      <DesignSection title="Corners" sub="how round your cards are">
        <div className="grid grid-cols-4 gap-2">
          {([["Square", 0], ["Slight", 8], ["Round", 18], ["Pill", 32]] as const).map(([n, r]) => (
            <Choice key={n} on={t.radius === r} onClick={() => onTheme({ radius: r })} label={n}>
              <i className="block h-6 w-11 bg-line" style={{ borderRadius: Math.min(r, 13) }} />
            </Choice>
          ))}
        </div>
      </DesignSection>

      <DesignSection title="Cards" sub="how your cards look">
        <SubLabel>Style</SubLabel>
        <div className="grid grid-cols-3 gap-2.5">
          {([["solid", "Solid"], ["outline", "Outline"], ["soft", "Soft"]] as const).map(([k, n]) => (
            <Choice key={k} on={(t.btnStyle ?? "solid") === k} onClick={() => onTheme({ btnStyle: k })} label={n}>
              <span className="rounded-md px-2.5 py-1 text-xs font-semibold"
                style={k === "solid" ? { background: t.button, color: t.buttonText } : k === "outline" ? { border: `1.5px solid ${t.outlineColor ?? t.buttonText}`, color: t.buttonText } : { background: `color-mix(in srgb, ${t.buttonText} 11%, transparent)`, color: t.buttonText }}>Link</span>
            </Choice>
          ))}
        </div>
        {(t.btnStyle ?? "solid") === "outline" && (
          <div className="mt-3">
            <Swatches label="Outline colour" value={t.outlineColor ?? ""} options={SHADOW_COLOURS} onPick={(c) => onTheme({ outlineColor: c || undefined })} />
          </div>
        )}
        <SubLabel>Shadow</SubLabel>
        <div className="grid grid-cols-3 gap-2.5">
          {([["none", "None", undefined], ["soft", "Soft", "0 6px 14px rgba(0,0,0,0.18)"], ["hard", "Hard", "3px 3px 0 #14130F"]] as const).map(([k, n, sh]) => (
            <Choice key={k} on={(t.shadow ?? "none") === k} onClick={() => onTheme({ shadow: k })} label={n}>
              <span className="h-5 w-10 rounded-md border border-line bg-surface" style={sh ? { boxShadow: sh } : undefined} />
            </Choice>
          ))}
        </div>
        {(t.shadow ?? "none") !== "none" && (
          <div className="mt-3">
            <Swatches label="Shadow colour" value={t.shadowColor ?? ""} options={SHADOW_COLOURS} onPick={(c) => onTheme({ shadowColor: c || undefined })} />
          </div>
        )}
      </DesignSection>

      <DesignSection title="Themes" sub="a full look in one tap">
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-4">
          {VIBES.map((v) => {
            const eff = presetFont(v.theme, t.font, gate.access);
            const on = t.bg === eff.bg && t.button === eff.button && t.font === eff.font;
            return (
              <Choice key={v.key} on={on} onClick={() => onTheme(presetFont(v.theme, t.font, gate.access))} label={<span className="inline-flex items-center gap-1" style={{ fontFamily: FONTS[v.theme.font]?.stack }}>{v.name}</span>}>
                <span className="flex h-10 w-full flex-col items-center justify-center gap-1 rounded-lg px-1.5" style={{ background: v.theme.bg }}>
                  <i className="block h-2.5 w-2.5 rounded-full" style={{ background: v.theme.accent }} />
                  {[0, 1].map((i) => <i key={i} className="block h-1.5 w-full" style={{ background: v.theme.button, borderRadius: Math.min(v.theme.radius, 6) }} />)}
                </span>
              </Choice>
            );
          })}
        </div>
      </DesignSection>
    </div>
    </OnlySections.Provider>
  );
}

/** ↶ ↷ for the page editor's top bar (computer) and its bottom bar (phone). */
function UndoButtons({ undo, redo, canUndo, canRedo }: { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean }) {
  const btn = cx("grid place-items-center rounded-xl border border-line bg-surface text-ink hover:bg-subtle disabled:opacity-35", "h-11 w-11 md:h-10 md:w-10 lg:h-9 lg:w-9");
  return (
    <>
      <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (⌘Z)" className={btn}><Undo2 size={17} /></button>
      <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (⇧⌘Z)" className={btn}><Redo2 size={17} /></button>
    </>
  );
}

const formInput = "h-[42px] w-full rounded-xl border border-[#D5D7DA] bg-surface px-3.5 text-sm focus:border-ink";

/** A form card's Content tab (Figma G10b): which form, the card's words, where a tap goes. */
function FormCardContent({ b, forms, onPatch }: { b: BlockRow; forms: FormChoice[]; onPatch: (p: BlockPatch) => void }) {
  const f = forms.find((x) => x.id === b.data.form_id);
  const field = (label: string, el: ReactNode, optional?: boolean) => (
    <label className="block">
      <span className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold">{label}{optional && <span className="text-xs font-normal text-[#666C77]">optional</span>}</span>
      {el}
    </label>
  );
  return (
    <div className="space-y-[18px]">
      <div>
        <p className="mb-2 text-[13px] font-semibold">Which form</p>
        {/* the real list is a plain select laid over the box, so the box can show the form's status */}
        <div className="relative flex h-[42px] items-center gap-2 rounded-xl border border-[#D5D7DA] bg-surface px-3.5 text-sm focus-within:border-ink">
          <span className={cx("min-w-0 flex-1 truncate", !f && "text-[#666C77]")}>{f?.title ?? "Choose a form"}</span>
          {f && <StatusPill status={f.status} />}
          <ChevronDown size={16} className="shrink-0 text-muted" />
          <select aria-label="Which form" value={b.data.form_id ?? ""} className="absolute inset-0 cursor-pointer opacity-0 focus-visible:outline-none"
            onChange={(e) => { const n = forms.find((x) => x.id === e.target.value); onPatch({ data: { form_id: e.target.value, ...(n && !b.data.title ? { title: n.title } : {}) } }); }}>
            {!b.data.form_id && <option value="">Choose a form</option>}
            {forms.map((x) => <option key={x.id} value={x.id}>{x.title}{x.status === "closed" ? " (closed)" : x.status === "draft" ? " (draft)" : ""}</option>)}
          </select>
        </div>
      </div>
      {field("Title on your page", <input value={b.data.title ?? ""} maxLength={80} onChange={(e) => onPatch({ title: e.target.value })} placeholder={f?.title || "Contact me"} className={formInput} />)}
      {field("Small line under it", <input value={b.data.subtitle ?? ""} maxLength={80} onChange={(e) => onPatch({ data: { subtitle: e.target.value } })} placeholder="Tell me what you need" className={formInput} />, true)}
      {field("Button words", <input value={b.data.button ?? ""} maxLength={40} onChange={(e) => onPatch({ data: { button: e.target.value } })} placeholder="Open the form" className={formInput} />)}
      <div className="space-y-2 rounded-[14px] bg-app p-3.5">
        <p className="text-[13px] font-semibold">Tapping the card opens the form’s own page</p>
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-accent">{f ? `rinkbio.com/f/${f.slug}` : "Pick a form first"}</span>
          <Link href={f ? `/dashboard/forms/${f.id}` : "/dashboard/forms/new"} className="inline-flex h-9 shrink-0 items-center rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app">{f ? "Edit form" : "Make a form"}</Link>
        </div>
        {f && <p className="text-[12.5px] text-muted">{fmtNumber(f.answers ?? 0)} {(f.answers ?? 0) === 1 ? "answer" : "answers"} so far{(f.unread ?? 0) > 0 ? ` · ${fmtNumber(f.unread ?? 0)} new` : ""}</p>}
      </div>
    </div>
  );
}

/** A form card's Style tab (Figma G10c): colour, what shows, size and the button's look. */
function FormCardStyle({ b, onPatch }: { b: BlockRow; onPatch: (p: BlockPatch) => void }) {
  const set = (k: string, v: string) => onPatch({ data: { [k]: v } });
  const head = (title: string, sub?: string) => (
    <div className="mb-3"><p className="text-sm font-semibold leading-[17px]">{title}</p>{sub && <p className="mt-0.5 text-[12.5px] text-muted">{sub}</p>}</div>
  );
  const seg = (k: string, opts: [string, string][]) => (
    <div className="inline-flex gap-0.5 rounded-xl bg-subtle p-1" role="group">
      {opts.map(([v, label]) => {
        const on = (b.data[k] ?? "") === v;
        return <button key={v} type="button" aria-pressed={on} onClick={() => set(k, v)} className={cx("rounded-[9px] px-4 py-2 text-[13px] leading-4", on ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted hover:text-ink")}>{label}</button>;
      })}
    </div>
  );
  const row = (k: string, title: string, sub: string) => (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-[17px]">{title}</p><p className="mt-0.5 truncate text-[12.5px] text-muted">{sub}</p></div>
      <Toggle on={b.data[k] !== "0"} onChange={(v) => set(k, v ? "" : "0")} label={title} />
    </div>
  );
  const colours: [string, string][] = [["", "White"], ["#14130F", "Dark"], ["#FF5A36", "Orange"], ["#FFF1EC", "Peach"], ["#D1FADF", "Mint"]];
  return (
    <div className="space-y-6">
      <section>
        {head("Card colour", "Matches your page unless you pick one.")}
        <div className="flex gap-2.5">
          {colours.map(([v, label]) => {
            const on = (b.data.bg ?? "") === v;
            return (
              <button key={label} type="button" aria-label={label} aria-pressed={on} onClick={() => set("bg", v)}
                className={cx("grid h-9 w-9 place-items-center rounded-[10px] border-2", on ? "border-ink" : "border-transparent")}>
                <i className="block h-7 w-7 rounded-lg border border-line" style={{ background: v || "#FFFFFF" }} />
              </button>
            );
          })}
        </div>
      </section>
      <section className="space-y-3">
        <p className="text-sm font-semibold leading-[17px]">What shows on the card</p>
        {row("show_icon", "Form icon", "The small picture on the left.")}
        {row("show_line", "Small line", b.data.subtitle || "The line under the title.")}
        {row("show_button", "Button", b.data.button || "Open the form")}
      </section>
      <section>{head("Size")}{seg("density", [["compact", "Compact"], ["", "Regular"]])}</section>
      <section>{head("Button look")}{seg("btnlook", [["", "Filled"], ["outline", "Outline"], ["soft", "Soft"]])}</section>
      <p className="flex gap-2.5 rounded-xl bg-accent-soft px-3.5 py-3 text-[12.5px] leading-[15px] text-muted"><ClipboardList size={16} className="shrink-0 text-accent" /> Form cards sit in the list with your other cards, one to a row.</p>
    </div>
  );
}
