"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { copyOrThrow } from "@/lib/copy";

/** A button that copies text and says so for a moment. Styled by the caller. */
export function CopyBtn({ text, label = "Copy", done = "Copied", className, icon = true, children }: { text: string; label?: string; done?: string; className?: string; icon?: boolean; children?: ReactNode }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={className}
      onClick={async () => { try { await copyOrThrow(text); setOk(true); setTimeout(() => setOk(false), 1400); } catch { /* blocked */ } }}>
      {icon && (ok ? <Check size={15} className={/\b(bg-accent|bg-ink|text-white)\b/.test(className ?? "") ? "" : "text-ok-ink"} /> : <Copy size={15} />)}
      {children ?? (ok ? done : label)}
    </button>
  );
}
