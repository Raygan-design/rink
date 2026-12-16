"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cleanNumberText, typingNumber } from "@/lib/invoices";
import { cx } from "@/lib/utils";

/**
 * A text box that grows taller as you type, so you can always see all of it (a one-line box hides what runs past its edge).
 * Stops at `maxLength` and shows "108 / 120" once you are close. Enter moves on (or adds a new line when `multiline`).
 */
export function GrowBox({
  value, onChange, maxLength, placeholder, className, ariaLabel, dataField, multiline = false, minRows = 1, onEnter, countFrom = 0.8,
}: {
  value: string; onChange: (v: string) => void; maxLength: number; placeholder?: string; className?: string; ariaLabel?: string; dataField?: string;
  multiline?: boolean; minRows?: number; onEnter?: () => void; countFrom?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + (el.offsetHeight - el.clientHeight)}px`;
  };
  useLayoutEffect(fit, [value]);
  // the width can change (a panel opens, the window resizes), and so how many lines the words need
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; fit(); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const near = value.length >= Math.floor(maxLength * countFrom);
  return (
    <span className="block min-w-0">
      <textarea ref={ref} rows={minRows} value={value} maxLength={maxLength} placeholder={placeholder} aria-label={ariaLabel} data-field={dataField}
        onChange={(e) => onChange(multiline ? e.target.value : e.target.value.replace(/\s*\n+\s*/g, " "))}
        onKeyDown={(e) => { if (e.key === "Enter" && !multiline) { e.preventDefault(); onEnter?.(); } }}
        className={cx("resize-none overflow-hidden", className)} />
      {near && <span className={cx("mt-1 block text-right text-[11px]", value.length >= maxLength ? "font-semibold text-danger" : "text-muted")} aria-live="polite">
        {value.length >= maxLength ? `That is the most it can hold (${maxLength})` : `${value.length} / ${maxLength}`}
      </span>}
    </span>
  );
}

/**
 * A number box you can type decimals into ("12." stays "12." while you type 12.50). It keeps what you typed as text and hands the
 * number up. `onValue` may answer false to refuse a number (too big), and then the box keeps what it had.
 */
export function NumField({
  value, onValue, max, decimals = 2, className, ariaLabel, placeholder, dataField, autoFocus, onBlurValue, tooBig, belowZero,
}: {
  /** said when a minus sign is typed, e.g. "Quantity can't be below 0." (a minus is never taken: the box keeps the number without it) */
  belowZero?: string;
  /** said when a number is refused, e.g. "A discount can't be more than the subtotal." */
  tooBig?: string;
  value: number; onValue: (n: number) => boolean | void; max?: number; decimals?: number; className?: string; ariaLabel?: string; placeholder?: string;
  dataField?: string; autoFocus?: boolean; onBlurValue?: (n: number) => void;
}) {
  const show = (n: number) => (n ? String(n) : "");
  const [text, setText] = useState(show(value));
  const [msg, setMsg] = useState("");
  // the number changed from outside (undo, redo, another step): show it, unless it is just what we typed
  useEffect(() => { setText((t) => ((Number(cleanNumberText(t, decimals)) || 0) === value ? t : show(value))); }, [value]);
  return (
    <>
    <input inputMode="decimal" min={0} autoComplete="off" value={text} placeholder={placeholder} aria-label={ariaLabel} data-field={dataField} autoFocus={autoFocus}
      onChange={(e) => {
        const box = e.currentTarget;
        const t = typingNumber(box.value);
        const n = Number(cleanNumberText(t, decimals)) || 0;
        // a minus sign: say so instead of quietly dropping it
        if (/-|\u2212/.test(box.value)) { setMsg(belowZero ?? "This can’t be below 0."); if (onValue(n) !== false) setText(t); return; }
        // a refused number: say why, next to the box, instead of quietly ignoring the key
        // shown under the box (a browser tooltip hides under the footer on a phone)
        const refuse = () => setMsg(tooBig ?? (max !== undefined ? `That is more than ${max.toLocaleString("en-GB")}.` : "That number is too big."));
        // a number over the limit is not taken at all, so what is on screen is always what gets saved
        if (max !== undefined && n > max) { refuse(); return; }
        if (onValue(n) === false) { refuse(); return; }
        setMsg("");
        setText(t);
      }}
      onBlur={() => { setText(show(value)); setMsg(""); onBlurValue?.(value); }}
      className={className} />
    {msg && <span role="alert" className="mt-1 block text-[11px] font-medium text-danger">{msg}</span>}
    </>
  );
}
