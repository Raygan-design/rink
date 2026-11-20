import type { CSSProperties } from "react";
import { FONTS } from "@/lib/font-stacks";
import type { MsgStyle } from "@/lib/smart";
import type { FontKey, PageRow } from "@/lib/types";
import { readableOn } from "@/lib/utils";

/**
 * The message a Smart rule shows at the top of a page (Figma "Smart message ·
 * looks"). Anything not chosen follows the page's theme, so the message always
 * belongs to the page it's on. Used on the page and in the rule editor's preview.
 */
export function SmartMessage({ text, s = {}, theme: t, className }: { text: string; s?: MsgStyle; theme: PageRow["theme"]; className?: string }) {
  const onBg = t.text || readableOn(t.bg);
  const look = s.look ?? "soft";
  const style: CSSProperties = { borderRadius: Math.min(t.radius, 22) };
  if (look === "soft") { style.background = `color-mix(in srgb, ${t.accent} 18%, ${t.bg})`; style.color = onBg; }
  else if (look === "solid") { style.background = t.accent; style.color = readableOn(t.accent); }
  else if (look === "outline") { style.background = "transparent"; style.border = `2px solid ${t.accent}`; style.color = onBg; }
  else if (look === "dark") { style.background = "#14130F"; style.color = "#FFFFFF"; }
  else { style.background = "transparent"; style.color = onBg; }
  if (s.bg && look !== "plain") style.background = s.bg;
  if (s.fg) style.color = s.fg;
  else if (s.bg && look !== "plain") style.color = readableOn(s.bg);
  const font = s.font ? FONTS[s.font as FontKey]?.stack : undefined;
  if (font) style.fontFamily = font;
  const size = s.size ?? "m";
  return (
    <div
      className={[
        "leading-snug",
        look === "plain" ? "py-1" : "px-4 py-3.5",
        size === "s" ? "text-[13px] font-semibold" : size === "l" ? "text-[19px] font-bold tracking-[-0.01em]" : "text-[14px] font-semibold",
        s.align === "centre" ? "text-center" : "",
        className ?? "",
      ].join(" ")}
      style={style}
    >
      {text}
    </div>
  );
}
