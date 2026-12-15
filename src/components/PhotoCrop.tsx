"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Minus, Plus, RotateCw, X } from "lucide-react";
import { cx } from "@/lib/utils";
import { useModal } from "@/components/useModal";
import { useInertBehind } from "@/components/Dialog";

/**
 * Crop a photo before it is uploaded (Figma B10). Drag to choose which part
 * shows, the slider zooms. The picture is then made smaller in the browser
 * (up to 1200px on its long side), so big phone photos upload quickly and fit
 * under the upload limit.
 *
 *   const [cropDialog, crop] = useCrop();
 *   const file = await crop(picked, { shape: "circle" });   // null if cancelled
 *   ...render {cropDialog} somewhere in the component
 */

export type CropShape = "circle" | "square" | "tall" | "wide" | "banner";
// "banner" is the 3 : 1 strip over a form (1200 × 400)
const RATIO: Record<CropShape, number> = { circle: 1, square: 1, tall: 4 / 5, wide: 16 / 9, banner: 3 };
const SHAPE_LABEL: Partial<Record<CropShape, string>> = { wide: "Wide", square: "Square", circle: "Round", tall: "Tall" };

export interface CropOptions {
  shape: CropShape;
  /** shapes the person can switch between (card photos); none for a profile photo */
  shapes?: CropShape[];
  title?: string;
  /** longest side of the result, in px */
  max?: number;
  /** told which shape they ended on, e.g. so a photo card can match it */
  onShape?: (shape: CropShape) => void;
}

interface Job { id: number; file: File; opts: CropOptions; done: (f: File | null) => void }

export function useCrop(): [ReactNode, (file: File, opts: CropOptions) => Promise<File | null>] {
  const [job, setJob] = useState<Job | null>(null);
  const crop = useCallback((file: File, opts: CropOptions) => new Promise<File | null>((resolve) => {
    // animated GIFs are kept as they are
    if (file.type === "image/gif") { resolve(file); return; }
    setJob({ id: Date.now(), file, opts, done: resolve });
  }), []);
  const finish = (f: File | null) => {
    if (!job) return;
    job.done(f);
    setJob(null);
  };
  return [job ? <CropDialog key={job.id} job={job} onDone={finish} /> : null, crop];
}

/** The same picture turned a quarter turn to the right (a phone photo that came in sideways). */
async function turnRight(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const c = document.createElement("canvas");
    c.width = bitmap.height; c.height = bitmap.width;
    const g = c.getContext("2d");
    if (!g) return file;
    g.translate(c.width, 0); g.rotate(Math.PI / 2);
    g.drawImage(bitmap, 0, 0);
    bitmap.close?.();
    const png = file.type === "image/png";
    const blob: Blob | null = await new Promise((res) => c.toBlob(res, png ? "image/png" : "image/jpeg", 0.92));
    return blob ? new File([blob], file.name, { type: blob.type }) : file;
  } catch { return file; }
}

function CropDialog({ job, onDone }: { job: Job; onDone: (f: File | null) => void }) {
  const [shape, setShape] = useState<CropShape>(job.opts.shape);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [stage, setStage] = useState(432);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  // fingers on the photo: one drags, two pinch to zoom
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const spread = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const pick = useRef<HTMLInputElement>(null);
  const outer = useRef<HTMLDivElement>(null);
  // focus moves in, Tab and Escape stay in the window, and the page behind can't be reached until it closes
  useModal(true, outer, () => onDone(null));
  useInertBehind(true, outer);
  // the photo being cropped; "Choose another" swaps it here
  const [file, setFile] = useState(job.file);
  const [url, setUrl] = useState("");
  const [bad, setBad] = useState(false);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u); setImg(null); setBad(false); setOff({ x: 0, y: 0 }); setZoom(1);
    const i = new Image();
    i.onload = () => setImg(i);
    i.onerror = () => setBad(true);
    i.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);
  useEffect(() => {
    const fit = () => setStage(Math.min(432, (box.current?.clientWidth ?? 432)));
    fit(); window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => { setOff({ x: 0, y: 0 }); setZoom(1); }, [shape]);

  // the cut-out: as big as fits with a margin, in the shape's ratio
  const r = RATIO[shape];
  const room = stage * (shape === "banner" ? 0.92 : 0.79);
  const cw = r >= 1 ? room : room * r, ch = r >= 1 ? room / r : room;
  const base = img ? Math.max(cw / img.naturalWidth, ch / img.naturalHeight) : 1;
  const dw = img ? img.naturalWidth * base * zoom : 0, dh = img ? img.naturalHeight * base * zoom : 0;
  const clamp = (o: { x: number; y: number }) => ({
    x: Math.max(-(dw - cw) / 2, Math.min((dw - cw) / 2, o.x)),
    y: Math.max(-(dh - ch) / 2, Math.min((dh - ch) / 2, o.y)),
  });
  const pos = clamp(off);

  const use = async () => {
    if (!img) return;
    const scale = base * zoom;
    const sx = (img.naturalWidth / 2) - (pos.x + cw / 2) / scale;
    const sy = (img.naturalHeight / 2) - (pos.y + ch / 2) / scale;
    const sw = cw / scale, sh = ch / scale;
    const max = job.opts.max ?? (shape === "circle" ? 640 : 1200);
    const k = Math.min(1, max / Math.max(sw, sh));
    const c = document.createElement("canvas");
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const g = c.getContext("2d");
    if (!g) return onDone(file);
    g.imageSmoothingQuality = "high";
    g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const png = file.type === "image/png";
    const blob: Blob | null = await new Promise((res) => c.toBlob(res, png ? "image/png" : "image/jpeg", 0.88));
    if (!blob) return onDone(file);
    const name = file.name.replace(/\.[^.]+$/, "") + (png ? ".png" : ".jpg");
    job.opts.onShape?.(shape);
    onDone(new File([blob], name, { type: blob.type }));
  };

  const shapes = job.opts.shapes ?? [];
  return (
    <div ref={outer} className="fixed inset-0 z-[60] grid place-items-end p-0 sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label={job.opts.title ?? "Crop your photo"}>
      <button type="button" aria-label="Cancel" onClick={() => onDone(null)} className="absolute inset-0 bg-ink/45" />
      <div className="relative flex w-full flex-col gap-4 rounded-t-3xl bg-surface p-5 shadow-[0_16px_40px_rgba(0,0,0,0.14)] sm:max-w-[480px] sm:rounded-3xl sm:p-6">
        <div className="flex items-center gap-3">
          <h2 className="min-w-0 flex-1 font-display text-xl font-bold">{job.opts.title ?? (shape === "circle" && (job.opts.shapes ?? []).length < 2 ? "Crop your photo" : "Crop the card photo")}</h2>
          <button type="button" onClick={() => onDone(null)} aria-label="Cancel" className="-mr-1.5 grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-app hover:text-ink"><X size={20} /></button>
        </div>
        {shapes.length > 1 && (
          <div className="flex gap-1.5">
            {shapes.map((s) => (
              <button key={s} type="button" onClick={() => setShape(s)} aria-pressed={shape === s}
                className={cx("min-h-10 flex-1 rounded-full px-3 text-[13px] font-semibold sm:min-h-0 sm:flex-none sm:py-1.5 sm:text-xs", shape === s ? "bg-ink text-white" : "border border-line hover:bg-app")}>{SHAPE_LABEL[s]}</button>
            ))}
          </div>
        )}
        <div ref={box} className="w-full">
          <div className="relative mx-auto touch-none select-none overflow-hidden rounded-2xl bg-ink" style={{ width: stage, height: stage }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (fingers.current.size === 2) { drag.current = null; pinch.current = { d: spread(), z: zoom }; }
              else drag.current = { x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y };
            }}
            onPointerMove={(e) => {
              if (!fingers.current.has(e.pointerId)) return;
              fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              const p = pinch.current;
              if (p && fingers.current.size === 2) { setZoom(Math.max(1, Math.min(4, p.z * (spread() / (p.d || 1))))); return; }
              const d = drag.current; if (d) setOff(clamp({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y }));
            }}
            onPointerUp={(e) => { fingers.current.delete(e.pointerId); pinch.current = null; drag.current = null; }}
            onPointerCancel={(e) => { fingers.current.delete(e.pointerId); pinch.current = null; drag.current = null; }}
            onWheel={(e) => setZoom((z) => Math.max(1, Math.min(4, z - e.deltaY * 0.002)))}>
            {img && (
               
              <img src={url} alt="" draggable={false} className="pointer-events-none absolute max-w-none cursor-grab"
                style={{ width: dw, height: dh, left: stage / 2 - dw / 2 + pos.x, top: stage / 2 - dh / 2 + pos.y }} />
            )}
            {/* the shade outside the cut-out, and its white edge */}
            <div className={cx("pointer-events-none absolute border-2 border-white", shape === "circle" ? "rounded-full" : "rounded-[14px]")}
              style={{ width: cw, height: ch, left: (stage - cw) / 2, top: (stage - ch) / 2, boxShadow: "0 0 0 9999px rgba(20,19,15,0.55)" }} />
            <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink/85 px-2.5 py-1.5 text-xs font-semibold text-white">{shape === "banner" ? "Drag to choose the part you want" : "Drag to move"}<span className="hidden [@media(pointer:coarse)]:inline"> · pinch to zoom</span></span>
          </div>
        </div>
        <label className="flex items-center gap-3 text-muted">
          <Minus size={16} />
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" className="h-1.5 flex-1 accent-ink" />
          <Plus size={16} />
          <button type="button" onClick={async () => setFile(await turnRight(file))} disabled={!img} aria-label="Turn the picture to the right" title="Turn the picture to the right"
            className="hit ml-1 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-ink hover:bg-app disabled:opacity-50"><RotateCw size={16} /></button>
        </label>
        {bad && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">We can&apos;t open that photo. Please choose a different one (a JPG or PNG works best).</p>}
        {/* phone: one big "Use photo", "Choose another" under it; computer: a row */}
        <div className="flex flex-col-reverse items-stretch gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
          <button type="button" onClick={() => pick.current?.click()} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-muted hover:text-ink sm:min-h-0 sm:border sm:border-line sm:py-2.5 sm:text-ink sm:hover:bg-app">Choose another</button>
          <input ref={pick} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
            onChange={(e) => { const f = e.target.files?.[0]; if (f && f.type !== "image/gif") setFile(f); e.target.value = ""; }} />
          <span className="hidden flex-1 sm:block" />
          <button type="button" onClick={() => onDone(null)} className="hidden rounded-xl border border-line px-4 py-2.5 text-sm font-semibold hover:bg-app sm:block">Cancel</button>
          <button type="button" onClick={use} disabled={!img} className="h-12 rounded-xl bg-accent px-[18px] text-[15px] font-semibold text-white hover:brightness-95 disabled:opacity-50 sm:h-auto sm:py-2.5 sm:text-sm">Use photo</button>
        </div>
      </div>
    </div>
  );
}
