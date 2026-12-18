"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Lightbulb, X } from "lucide-react";
import type { Idea } from "@/lib/insights";
import { LockTag, LockTrigger } from "@/components/plan/PlanLock";

const KEY = "rink_ideas_hidden";

/** Which ideas this person closed, kept in this browser only. "all" hides the whole area. */
function load(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}
function save(v: string[]) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window: it just comes back next time */ } }

/** "Ideas for you": each card can be closed with ×, the whole area can be hidden, and a small link brings them back. */
export function IdeasPanel({ ideas }: { ideas: Idea[] }) {
  const [hidden, setHidden] = useState<string[] | null>(null);
  useEffect(() => setHidden(load()), []);
  if (ideas.length === 0 || hidden === null) return null;

  const update = (v: string[]) => { setHidden(v); save(v); };
  const all = hidden.includes("all");
  const shown = ideas.filter((i) => !hidden.includes(i.id));

  if (all || shown.length === 0) {
    return (
      <div className="px-1">
        <button type="button" onClick={() => update([])} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
          <Lightbulb size={14} aria-hidden /> Show ideas for you
        </button>
      </div>
    );
  }

  return (
    <section aria-label="Ideas for you" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold"><Lightbulb size={16} className="text-accent" aria-hidden /> Ideas for you</h2>
        <button type="button" onClick={() => update(["all"])} className="hit text-[13px] font-medium text-muted hover:text-ink">Hide ideas</button>
      </div>
      <div className="swipe-row -mx-4 snap-x snap-mandatory scroll-px-4 gap-3 px-4 md:mx-0 md:grid md:snap-none md:grid-cols-3 md:px-0">
        {shown.map((i) => (
          <div key={i.id} className="relative flex w-[290px] snap-start flex-col gap-1.5 rounded-[20px] border border-line bg-surface p-4 md:w-auto md:px-5 md:py-[18px]">
            <button type="button" aria-label={`Close this idea: ${i.title}`} onClick={() => update([...hidden, i.id])} className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full text-muted before:absolute before:-inset-2 before:content-[''] hover:bg-app hover:text-ink">
              <X size={14} aria-hidden />
            </button>
            <p className="pr-7 text-[14px] font-semibold leading-5">{i.title}</p>
            <p className="text-[13px] leading-5 text-muted">{i.body}</p>
            {i.cta && <Link href={i.cta.href} className="hit mt-auto pt-2 text-[13px] font-semibold text-accent hover:underline">{i.cta.label} →</Link>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Free: the Ideas area is shown but locked. Tapping it opens the upgrade window. */
export function IdeasLocked() {
  return (
    <section aria-label="Ideas for you" className="flex flex-col gap-2.5">
      <h2 className="flex items-center gap-1.5 px-1 text-[15px] font-semibold"><Lightbulb size={16} className="text-accent" aria-hidden /> Ideas for you <LockTag tag="Starter" /></h2>
      <LockTrigger lock="insightIdeas" className="flex w-full flex-col gap-1 rounded-[20px] border border-line bg-surface px-5 py-[18px] text-left hover:bg-app">
        <span className="text-[14px] font-semibold leading-5">Get plain tips from your own numbers</span>
        <span className="text-[13px] leading-5 text-muted">See which card nobody taps and the best time to share your link.</span>
        <span className="pt-1.5 text-[13px] font-semibold text-accent">Upgrade to see ideas for your page →</span>
      </LockTrigger>
    </section>
  );
}
