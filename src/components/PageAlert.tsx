"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cx } from "@/lib/utils";

const TONES = {
  // the same boxes as a plan notice (PlanNotice in PlanBits): 1px border, rounded-xl, the one amber / red / green
  error: "border border-[#FDA29B] bg-[#FEF3F2] text-danger rounded-xl",
  notice: "border border-[#FEDF89] bg-[#FFFAEB] text-[#93370D] rounded-xl",
  ok: "border border-[#ABEFC6] bg-ok-soft text-ok-ink rounded-xl",
};

/** every message has a small drawing in front of it, so it is not only a colour: a red warning, a yellow info, a green tick */
const ICONS = { error: AlertCircle, notice: Info, ok: CheckCircle2 } as const;

/**
 * A message banner at the top of a screen (an error from the last action, a notice) that you can close.
 * Closing hides it and takes its part (?error=, ?notice=) out of the address, so it stays gone without a refresh.
 * A new message shows again.
 */
export function PageAlert({ message, tone = "error", param = "error", className, children }: {
  /** the words, also used to tell a new message from the one you closed */
  message: string; tone?: keyof typeof TONES; param?: string; className?: string; children?: ReactNode;
}) {
  const [closed, setClosed] = useState<string | null>(null);
  if (closed === message) return null;
  const close = () => {
    setClosed(message);
    const u = new URL(window.location.href);
    if (u.searchParams.has(param)) {
      u.searchParams.delete(param);
      window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    }
  };
  const Icon = ICONS[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex items-start gap-3 px-4 py-3 text-sm font-medium", TONES[tone], className)}>
      <Icon size={18} strokeWidth={2.2} aria-hidden className="mt-px shrink-0" />
      <span className="min-w-0 flex-1">{children ?? message}</span>
      <button type="button" onClick={close} aria-label="Close message" className="hit -mr-1.5 -mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg opacity-70 hover:bg-black/5 hover:opacity-100"><X size={16} /></button>
    </div>
  );
}
