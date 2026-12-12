"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { copyOrThrow } from "@/lib/copy";

export function CopyButton({ text, label, className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${text}`}
      className={className ?? "hit inline-flex items-center gap-1.5 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink"}
      onClick={async () => {
        try {
          await copyOrThrow(text);
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      {done ? <Check size={15} className="text-ok-ink" /> : <Copy size={15} strokeWidth={1.8} />}
      {label && <span className="text-xs font-semibold">{done ? "Copied" : label}</span>}
    </button>
  );
}
