"use client";

import { forwardRef } from "react";
import { isFullLink, type LinkPlatform } from "@/lib/platforms";
import { cx } from "@/lib/utils";

interface Props {
  platform: LinkPlatform;
  value: string;
  onValue: (v: string) => void;
  /** a pasted link belongs to a different platform: switch to it */
  onDetect?: (key: string) => void;
  left?: React.ReactNode;
  className?: string;
  size?: "md" | "lg";
}

/**
 * One text box for a handle or a whole link.
 * Click anywhere in it and you can type. The platform prefix is only a hint:
 * it hides as soon as a full link is typed or pasted.
 */
export const HandleInput = forwardRef<HTMLInputElement, Props>(function HandleInput({ platform: p, value, onValue, onDetect, left, className, size = "md" }, ref) {
  const full = isFullLink(value);
  return (
    <label className={cx("flex min-w-0 cursor-text items-center gap-1.5 rounded-xl border border-line bg-app px-3 focus-within:border-ink focus-within:bg-surface", className)}>
      {left}
      {p.prefix && !full && <span className="shrink-0 select-none text-sm text-muted">{p.prefix}</span>}
      <input
        ref={ref} value={value} autoComplete="off" autoCapitalize="off" spellCheck={false}
        inputMode={p.key === "whatsapp" ? "tel" : p.key === "email" ? "email" : "url"} aria-label={`${p.label} handle or link`}
        placeholder={p.prefix || p.key === "email" ? p.placeholder : "Paste a link"}
        onChange={(e) => onValue(e.target.value)}
        onPaste={(e) => {
          // a pasted link replaces whatever was typed, so the prefix is never doubled up
          const text = e.clipboardData.getData("text").trim();
          if (isFullLink(text)) { e.preventDefault(); onValue(text); }
        }}
        className={cx("min-w-0 flex-1 bg-transparent font-medium outline-none", size === "lg" ? "py-3.5 text-[15px]" : "py-2.5 text-sm")}
      />
    </label>
  );
});
