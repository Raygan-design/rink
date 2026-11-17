"use client";

import { useRef, useState } from "react";
import { Eye, EyeOff, GripVertical, Palette, Pencil, Trash2 } from "lucide-react";
import { pageBackground, SPAN, Tile } from "@/components/public/PublicPage";
import { FONTS } from "@/lib/font-stacks";
import { blockLabel } from "@/lib/smart";
import type { BlockRow, BlockSize, Layout, PageRow } from "@/lib/types";
import { cx, readableOn } from "@/lib/utils";

type PlayPage = Pick<PageRow, "display_name" | "bio" | "avatar_url" | "username" | "theme"> & { layout: Layout; socials?: PageRow["socials"] };

const SIZES: { v: BlockSize; label: string; w: number; h: number }[] = [
  { v: "s", label: "Small", w: 12, h: 12 }, { v: "w", label: "Wide", w: 26, h: 12 }, { v: "t", label: "Tall", w: 12, h: 24 }, { v: "l", label: "Large", w: 24, h: 24 },
];
const dims = (s: BlockSize) => ({ cols: s === "w" || s === "l" || s === "full" ? 2 : 1, rows: s === "t" || s === "l" ? 2 : 1 });
const SIZE_NAME: Record<BlockSize, string> = { s: "Small · 1×1", w: "Wide · 2×1", t: "Tall · 1×2", l: "Large · 2×2", full: "Full" };

/**
 * A free-feeling place to arrange tiles: drag them around, pull a corner to
 * resize, tap one for its controls. It edits the same blocks as the Links tab.
 */
export function Playground({
  page, blocks, onPatch, onDelete, onReorder, onMove, onEdit, onLayout, customise,
}: {
  page: PlayPage;
  blocks: BlockRow[];
  onPatch: (id: string, patch: { size?: BlockSize; visible?: boolean }) => void;
  onDelete: (id: string) => void;
  onReorder: (next: BlockRow[]) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onEdit: (id: string) => void;
  onLayout: (l: Layout) => void;
  customise: (b: BlockRow) => React.ReactNode;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const sizeRef = useRef<BlockSize>("s");
  const t = page.theme;
  const selected = blocks.find((b) => b.id === sel) ?? null;
  const sorted = [...blocks].sort((a, b) => a.position - b.position);

  const drop = (targetId: string) => {
    const from = dragId;
    setDragId(null); setOver(null);
    if (!from || from === targetId) return;
    const list = sorted.filter((b) => b.id !== from);
    const at = list.findIndex((b) => b.id === targetId);
    const item = sorted.find((b) => b.id === from);
    if (at < 0 || !item) return;
    const fromIdx = sorted.findIndex((b) => b.id === from), toIdx = sorted.findIndex((b) => b.id === targetId);
    list.splice(fromIdx < toIdx ? at + 1 : at, 0, item);
    onReorder(list.map((b, i) => ({ ...b, position: i })));
  };

  const startResize = (e: React.PointerEvent, b: BlockRow) => {
    e.stopPropagation(); e.preventDefault();
    const cell = (e.currentTarget as HTMLElement).closest("[data-cell]") as HTMLElement | null;
    const grid = cell?.parentElement;
    if (!cell || !grid) return;
    const r = cell.getBoundingClientRect(), g = grid.getBoundingClientRect();
    const colW = (g.width - 10) / 2, rowH = 148;
    const x0 = e.clientX, y0 = e.clientY;
    sizeRef.current = b.size;
    const move = (ev: PointerEvent) => {
      const w = r.width + (ev.clientX - x0), h = r.height + (ev.clientY - y0);
      const cols = w > colW * 1.45 ? 2 : 1, rows = h > rowH * 1.6 ? 2 : 1;
      const size: BlockSize = cols === 2 ? (rows === 2 ? "l" : "w") : rows === 2 ? "t" : "s";
      if (size !== sizeRef.current) { sizeRef.current = size; onPatch(b.id, { size }); }
    };
    const up = () => window.removeEventListener("pointermove", move);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };

  const bento = page.layout === "bento";
  const fg = t.text || readableOn(t.bg);

  return (
    <div className="space-y-4">
      {!bento && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm">
          <span className="min-w-0 flex-1">Tile sizes only show on the <b>Bento</b> layout. Your page uses {page.layout === "list" ? "List" : "Featured"} right now.</span>
          <button type="button" onClick={() => onLayout("bento")} className="rounded-xl bg-ink px-4 py-2 text-[13px] font-semibold text-white">Switch to Bento</button>
        </div>
      )}
      <p className="text-[13px] text-muted">Drag tiles to move them. Pull a corner to resize. Tap one to change it. Everything here is also in the Links tab.</p>

      <div
        className="relative rounded-[28px] border border-line p-4 pb-5 sm:p-6"
        style={{ background: pageBackground(t), color: fg, fontFamily: FONTS[t.font]?.stack }}
        onClick={() => { setSel(null); setPanel(false); }}
      >
        {sorted.length === 0 && <p className="py-16 text-center text-sm opacity-70">Nothing here yet. Add links in the Links tab and they land here.</p>}
        <div className="mx-auto grid max-w-[520px] grid-cols-2 gap-2.5" style={{ gridAutoRows: "minmax(148px, auto)" }}>
          {sorted.map((b) => {
            if (b.kind === "heading") {
              return (
                <h2 key={b.id} data-cell onClick={(e) => { e.stopPropagation(); setSel(b.id); }}
                  className={cx("col-span-2 mt-2 cursor-pointer rounded-xl px-2 py-1 text-lg font-bold", sel === b.id && "ring-2 ring-accent")}>{b.data.title || b.data.text || "Heading"}</h2>
              );
            }
            const on = sel === b.id;
            return (
              <div
                key={b.id} data-cell draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDragId(b.id); setSel(b.id); }}
                onDragEnd={() => { setDragId(null); setOver(null); }}
                onDragOver={(e) => { e.preventDefault(); if (dragId && dragId !== b.id) setOver(b.id); }}
                onDrop={(e) => { e.preventDefault(); drop(b.id); }}
                onClick={(e) => { e.stopPropagation(); setSel(b.id); }}
                className={cx(SPAN[b.size], "relative cursor-grab select-none transition active:cursor-grabbing", dragId === b.id && "opacity-40", !b.visible && "opacity-45")}
              >
                <div className="pointer-events-none h-full [&>*]:h-full [&>*]:min-h-0"><Tile b={b} variant="bento" page={page} preview /></div>
                {over === b.id && <span className="pointer-events-none absolute inset-0 rounded-[24px] border-[3px] border-accent bg-accent/15" />}
                {on && (
                  <>
                    <span className="pointer-events-none absolute -inset-[3px] rounded-[26px] border-[3px] border-accent" />
                    <span className="absolute -top-3 left-3 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-white">{SIZE_NAME[b.size]}</span>
                    <span role="presentation" onPointerDown={(e) => startResize(e, b)} title="Drag to resize"
                      className="absolute -bottom-2 -right-2 h-[18px] w-[18px] cursor-nwse-resize rounded-full border-[3px] border-accent bg-white touch-none" />
                    <span className="pointer-events-none absolute -left-2 -top-2 h-[18px] w-[18px] rounded-full border-[3px] border-accent bg-white" />
                    <span className="pointer-events-none absolute -right-2 -top-2 h-[18px] w-[18px] rounded-full border-[3px] border-accent bg-white" />
                    <span className="pointer-events-none absolute -bottom-2 -left-2 h-[18px] w-[18px] rounded-full border-[3px] border-accent bg-white" />
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* floating bar: sits at the bottom of the canvas while you scroll */}
        <div className="sticky bottom-4 z-10 mt-6 flex justify-center" onClick={(e) => e.stopPropagation()}>
          {selected ? (
            <div className="flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-[26px] bg-ink px-3 py-2 text-white shadow-2xl">
              {selected.kind !== "heading" && (
                <div className="flex items-center gap-0.5" role="group" aria-label="Tile size">
                  <span className="mr-1 hidden text-[9px] font-semibold tracking-wide text-white/50 sm:block">SIZE</span>
                  {SIZES.map((s) => {
                    const cur = dims(selected.size), d = dims(s.v);
                    const active = cur.cols === d.cols && cur.rows === d.rows;
                    return (
                      <button key={s.v} type="button" onClick={() => onPatch(selected.id, { size: s.v })} aria-pressed={active}
                        className={cx("flex flex-col items-center gap-1 rounded-xl px-2.5 pb-1 pt-1.5 text-[10px] font-semibold", active ? "bg-white text-ink" : "text-white/80 hover:bg-white/10")}>
                        <span className="grid h-6 w-7 place-items-center"><i className="block rounded-[3px]" style={{ width: s.w, height: s.h, background: active ? "#14130F" : "#fff" }} /></span>{s.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <span className="hidden h-8 w-px bg-white/15 sm:block" />
              <div className="flex items-center gap-0.5">
                <button type="button" aria-label="Move earlier" onClick={() => onMove(selected.id, -1)} className="rounded-xl px-2.5 py-2 text-sm hover:bg-white/10">◀</button>
                <button type="button" aria-label="Move later" onClick={() => onMove(selected.id, 1)} className="rounded-xl px-2.5 py-2 text-sm hover:bg-white/10">▶</button>
                {selected.kind !== "heading" && (
                  <button type="button" onClick={() => setPanel(!panel)} className={cx("flex flex-col items-center gap-0.5 rounded-xl px-2.5 pb-1 pt-1.5 text-[10px] font-semibold", panel ? "bg-white text-ink" : "hover:bg-white/10")}><Palette size={16} />Customise</button>
                )}
                <button type="button" onClick={() => onEdit(selected.id)} className="flex flex-col items-center gap-0.5 rounded-xl px-2.5 pb-1 pt-1.5 text-[10px] font-semibold hover:bg-white/10"><Pencil size={16} />Edit</button>
                <button type="button" onClick={() => onPatch(selected.id, { visible: !selected.visible })} className="flex flex-col items-center gap-0.5 rounded-xl px-2.5 pb-1 pt-1.5 text-[10px] font-semibold hover:bg-white/10">
                  {selected.visible ? <Eye size={16} /> : <EyeOff size={16} />}{selected.visible ? "Hide" : "Show"}
                </button>
                <button type="button" onClick={() => { onDelete(selected.id); setSel(null); setPanel(false); }} className="flex flex-col items-center gap-0.5 rounded-xl px-2.5 pb-1 pt-1.5 text-[10px] font-semibold text-[#FF8A80] hover:bg-white/10"><Trash2 size={16} />Delete</button>
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl"><GripVertical size={14} /> Tap a tile to see its controls</p>
          )}
        </div>
      </div>

      {selected && panel && selected.kind !== "heading" && (
        <section className="rounded-[20px] border border-line bg-surface">
          <h3 className="border-b border-line px-5 py-3 text-sm font-semibold">Customise “{blockLabel(selected)}”</h3>
          <div className="[&>div]:pl-5">{customise(selected)}</div>
        </section>
      )}
    </div>
  );
}
