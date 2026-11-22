"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

/** A button that copies text and says so for a moment. Styled by the caller. */
export function CopyBtn({ text, label = "Copy", done = "Copied", className, icon = true, children }: { text: string; label?: string; done?: string; className?: string; icon?: boolean; children?: ReactNode }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={className}
      onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1400); } catch { /* blocked */ } }}>
      {icon && (ok ? <Check size={15} className="text-ok-ink" /> : <Copy size={15} />)}
      {children ?? (ok ? done : label)}
    </button>
  );
}
