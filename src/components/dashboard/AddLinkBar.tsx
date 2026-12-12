"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2 } from "lucide-react";

/** Phone Home: "Paste a link to add it to your page" and an orange Add button. */
export function AddLinkBar({ base = "/dashboard" }: { base?: string }) {
  const [v, setV] = useState("");
  const router = useRouter();
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const link = v.trim();
    router.push(link ? `${base}/editor?add=${encodeURIComponent(link)}` : `${base}/editor`);
  };
  return (
    <form onSubmit={go} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-2 pl-3.5 md:hidden">
      <Link2 size={18} className="shrink-0 text-muted" />
      <input value={v} onChange={(e) => setV(e.target.value)} inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
        aria-label="Paste a link to add it to your page" placeholder="Paste a link to add it"
        className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
      <button type="submit" className="inline-flex h-11 shrink-0 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-white hover:brightness-95">Add</button>
    </form>
  );
}
