"use client";

import { useLayoutEffect, useRef } from "react";
import { AlignLeft, Banknote, Calendar, Clock, Hash, Link2, Mail, Phone, SquareCheck, SquareChevronDown, Star, ToggleLeft, Type, Upload, CircleDot } from "lucide-react";
import type { QType } from "@/lib/forms";
import { cx } from "@/lib/utils";

/** The picture for each kind of question (Figma G6a). */
export const TYPE_ICON: Record<QType, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>> = {
  short: Type, long: AlignLeft, email: Mail, phone: Phone, url: Link2, amount: Banknote, number: Hash, choice: CircleDot, ticks: SquareCheck, dropdown: SquareChevronDown,
  yesno: ToggleLeft, rating: Star, date: Calendar, time: Clock, file: Upload,
};

/** The three groups in the "pick a question type" menu. */
export const TYPE_GROUPS: { label: string; types: QType[] }[] = [
  { label: "TEXT", types: ["short", "long", "email", "phone", "url", "amount", "number"] },
  { label: "CHOICE", types: ["choice", "ticks", "dropdown", "yesno"] },
  { label: "MORE", types: ["rating", "date", "time", "file"] },
];

/** The on/off switch (Figma Toggle 38 x 22). */
export function Switch({ on, onChange, label, className }: { on: boolean; onChange: (v: boolean) => void; label: string; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors motion-reduce:transition-none after:absolute after:-inset-x-1 after:-inset-y-[11px] after:content-[''] forced-colors:border-2 forced-colors:border-[ButtonText]", on ? "bg-accent forced-colors:bg-[Highlight]" : "bg-[#D5D7DA] forced-colors:bg-[Canvas]", className)}>
      <i className={cx("absolute top-[2px] block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-all motion-reduce:transition-none forced-colors:bg-[ButtonText]", on ? "left-[18px]" : "left-[2px]")} />
    </button>
  );
}

/** A small rounded status chip beside a title (Open, Selected, New). */
export const card = "rounded-2xl border border-line bg-surface";

/** A text box that grows with what is typed in it (no scroll bar, no fixed number of lines). */
export function AutoText({ value, onChange, className, ...rest }: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} onChange={(e) => onChange(e.target.value)} className={cx("overflow-hidden", className)} {...rest} />;
}
