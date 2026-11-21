import { FONTS } from "@/lib/font-stacks";
import type { BlockRow, FontKey, ShadowKind, Theme } from "@/lib/types";

/**
 * Styles one card can have on its own, on top of the page's theme.
 * They live in the card's data, so older cards simply follow the theme.
 *
 *   data.bg / data.fg   background and text colour (#hex)
 *   data.font           one of FONTS, or empty for the theme font
 *   data.shadow         none | soft | hard, or empty for the theme shadow
 *   data.hsize          headings only: s | m | l
 *   data.align          headings only: left | centre
 */
export const safeColour = (v?: string) => (v && /^#[0-9a-f]{3,8}$/i.test(v) ? v : undefined);

export const cardFont = (b: BlockRow) => {
  const k = b.data.font as FontKey | undefined;
  return k && FONTS[k] ? FONTS[k].stack : undefined;
};

/** The card's shadow; its colour is the card's own, else the page's, else a sensible one. */
export const cardShadow = (b: BlockRow, t: Theme): string | undefined => {
  const s = (["none", "soft", "hard"].includes(b.data.shadow) ? b.data.shadow : t.shadow ?? "none") as ShadowKind;
  const c = safeColour(b.data.shadowColor) ?? safeColour(t.shadowColor);
  if (s === "soft") return `0 8px 22px ${c ? `color-mix(in srgb, ${c} 35%, transparent)` : "rgba(0,0,0,0.14)"}`;
  if (s === "hard") return `4px 4px 0 ${c ?? t.buttonText}`;
  return undefined;
};

export const HEADING_SIZE: Record<string, string> = { s: "text-base", m: "text-lg", l: "text-2xl" };
