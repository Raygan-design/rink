"use client";

import { useRef, useState } from "react";
import { ChevronDown, LayoutTemplate, Loader2, Palette, Paintbrush, Plus, RectangleHorizontal, Sparkles, UserRound } from "lucide-react";
import { cx } from "@/lib/utils";

/** The design tools under the page on a phone. Each one opens a panel from the bottom. */
export type ToolKey = "theme" | "header" | "background" | "font" | "buttons" | "colours" | "smart";

export const TOOLS: { key: ToolKey; label: string; title: string; sub: string; icon: React.ReactNode }[] = [
  { key: "theme", label: "Theme", title: "Themes", sub: "A full look in one tap", icon: <LayoutTemplate size={20} /> },
  { key: "header", label: "Header", title: "Header", sub: "How your name and photo show", icon: <UserRound size={20} /> },
  { key: "background", label: "Background", title: "Background", sub: "What is behind your page", icon: <Paintbrush size={20} /> },
  { key: "font", label: "Font", title: "Font", sub: "For your whole page", icon: <span className="font-display text-[17px] font-bold leading-none">Aa</span> },
  { key: "buttons", label: "Buttons", title: "Buttons", sub: "How your cards look", icon: <RectangleHorizontal size={20} /> },
  { key: "colours", label: "Colours", title: "Colours", sub: "Every colour on your page", icon: <Palette size={20} /> },
  { key: "smart", label: "Smart", title: "Smart rules", sub: "Show different cards to different people", icon: <Sparkles size={20} /> },
];

/**
 * The bar at the bottom of the page editor on a phone (Figma "Phone · Add · nothing selected"):
 * paste a link to add it, "More" for everything else you can add, and the design tools underneath.
 * Pasting a link puts the card on the page and opens its settings, so you set it up while you watch it.
 */
export function MobileDock({ onPaste, onMore, onTool }: { onPaste: (v: string) => Promise<string | null>; onMore: () => void; onTool: (k: ToolKey) => void }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const submit = async () => {
    const v = value.trim();
    if (busy) return;
    if (!v) { onMore(); return; }
    setBusy(true); setError("");
    const err = await onPaste(v);
    setBusy(false);
    if (err) setError(err); else setValue("");
  };

  return (
    <div className="shrink-0 border-t border-line bg-surface pb-[max(env(safe-area-inset-bottom),10px)] pt-2.5">
      <form className="px-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className={cx("flex items-center gap-1.5 rounded-2xl border bg-surface py-1 pl-3.5 pr-1", error ? "border-danger" : "border-line focus-within:border-ink")}>
          <input ref={input} value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} placeholder="Paste a link or add"
            inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Paste a link to add it"
            className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted" />
          <button type="button" onClick={onMore} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-subtle px-3 text-[13px] font-semibold">
            More <ChevronDown size={15} strokeWidth={2.4} />
          </button>
          <button type="submit" disabled={busy} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[14px] font-semibold text-white active:scale-[0.97] disabled:opacity-70">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} strokeWidth={2.6} />} Add
          </button>
        </div>
        {error && <p role="alert" className="mt-1.5 px-1 text-xs font-medium text-danger">{error}</p>}
      </form>
      <div className="relative mt-1.5">
        <div className="swipe-row flex gap-1 overflow-x-auto px-2 pb-0.5" role="toolbar" aria-label="Design tools">
          {TOOLS.map((t) => (
            <button key={t.key} type="button" onClick={() => onTool(t.key)} aria-label={t.title}
              className="flex w-[66px] shrink-0 flex-col items-center gap-1 rounded-xl py-1 text-[12px] font-medium text-muted active:bg-subtle">
              <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-subtle text-ink">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-surface to-transparent" />
      </div>
    </div>
  );
}
