import { FONTS } from "@/lib/font-stacks";
import type { Theme } from "@/lib/types";
import { isOwnImage } from "@/lib/utils";

const HEX = /^#[0-9a-fA-F]{6}$/;

/** The one set of checks for a page's look, used when it is saved from the editor and when a page is first made. */
export function checkTheme(t: Theme): { theme: Theme } | { error: string } {
  if (!t || typeof t !== "object") return { error: "We couldn't use that look. Pick another one, or refresh the page." };
  // a look is a handful of short settings: anything bigger is not from the editor
  if (JSON.stringify(t).length > 3000) return { error: "We couldn't use that look. Pick another one, or refresh the page." };
  const colours = [t.bg, t.text, t.accent, t.button, t.buttonText];
  if (!colours.every((c) => typeof c === "string" && HEX.test(c))) return { error: "We can't use that colour. Pick it again." };
  if (t.bg2 && !HEX.test(t.bg2)) return { error: "We can't use that colour. Pick it again." };
  if (t.bgImage && !isOwnImage(t.bgImage)) return { error: "That background photo isn't valid. Upload it again." };
  // only the settings we know are kept: anything else in the saved look is dropped
  const theme: Theme = {
    bg: t.bg, text: t.text, accent: t.accent, button: t.button, buttonText: t.buttonText,
    bg2: t.bg2 || undefined,
    bgImage: t.bgImage || undefined,
    iconAlign: ["left", "centre", "right"].includes(t.iconAlign ?? "") ? t.iconAlign : undefined,
    radius: Math.min(40, Math.max(0, Math.round(Number(t.radius) || 0))),
    font: typeof t.font === "string" && Object.hasOwn(FONTS, t.font) ? t.font : "space-grotesk",
    bgMode: ["solid", "gradient", "image"].includes(t.bgMode ?? "") ? t.bgMode : "solid",
    btnStyle: ["solid", "outline", "soft"].includes(t.btnStyle ?? "") ? t.btnStyle : "solid",
    shadow: ["none", "soft", "hard"].includes(t.shadow ?? "") ? t.shadow : "none",
    header: ["row", "stacked", "name"].includes(t.header ?? "") ? t.header : "row",
    avatar: ["circle", "rounded", "none"].includes(t.avatar ?? "") ? t.avatar : "circle",
    headerAlign: ["left", "centre"].includes(t.headerAlign ?? "") ? t.headerAlign : undefined,
    iconColor: t.iconColor === "brand" ? "brand" : undefined,
    shadowColor: t.shadowColor && HEX.test(t.shadowColor) ? t.shadowColor : undefined,
    outlineColor: t.outlineColor && HEX.test(t.outlineColor) ? t.outlineColor : undefined,
    nameColor: t.nameColor && HEX.test(t.nameColor) ? t.nameColor : undefined,
    bioColor: t.bioColor && HEX.test(t.bioColor) ? t.bioColor : undefined,
    bgBlur: Math.min(20, Math.max(0, Math.round(Number(t.bgBlur) || 0))) || undefined,
    bgDim: Math.min(0.7, Math.max(0, Number(t.bgDim) || 0)) || undefined,
  };
  return { theme };
}
