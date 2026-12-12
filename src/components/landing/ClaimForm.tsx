"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { checkUsername } from "@/app/onboarding/actions";
import { BRAND } from "@/lib/brand";
import { cx } from "@/lib/utils";

export const CLAIM_KEY = "rink:claim";

type State =
  | { k: "idle" }
  | { k: "checking" }
  | { k: "ok" }
  | { k: "bad"; reason?: string; ideas: string[] };

/** A few free names to offer when the one they typed is taken. */
function ideasFor(name: string) {
  const base = name.replace(/[^a-z0-9]/g, "");
  if (base.length < 3) return [];
  return [`${base}hq`, `its${base}`, `${base}.official`, `the${base}`];
}

/** "rinkbio.com/[yourname]" with a live check, then carries the name through sign-up. */
export function ClaimForm({ dark, className }: { dark?: boolean; className?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [state, setState] = useState<State>({ k: "idle" });
  // accents are turned into plain letters (Ọlá → ola), spaces into nothing, other characters dropped
  const clean = (v: string) => v.trim().replace(/^(https?:\/\/)?(www\.)?rinkbio\.com\//i, "").split(/[?#\/]/)[0].toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9._-]/g, "").slice(0, 30);

  // check as they type, after a short pause
  useEffect(() => {
    const v = name.trim();
    if (!v) { setState({ k: "idle" }); return; }
    setState({ k: "checking" });
    let stop = false;
    const t = setTimeout(async () => {
      const r = await checkUsername(v);
      if (stop) return;
      if (r.ok) { setState({ k: "ok" }); return; }
      const ideas: string[] = [];
      for (const s of ideasFor(v)) {
        if ((await checkUsername(s)).ok) ideas.push(s);
        if (ideas.length === 3) break;
      }
      if (!stop) setState({ k: "bad", reason: r.reason, ideas });
    }, 400);
    return () => { stop = true; clearTimeout(t); };
  }, [name]);

  const [nudge, setNudge] = useState(false);
  const [hint, setHint] = useState("");
  const [going, setGoing] = useState(false);
  const go = async () => {
    const n = clean(name);
    if (!n) { router.push("/signup"); return; }
    // always ask the server on submit, so pressing Enter before the live check finishes can't let a taken name through
    setGoing(true);
    const r = await checkUsername(n);
    if (!r.ok) {
      setGoing(false); setNudge(true);
      const ideas: string[] = [];
      for (const s of ideasFor(n)) { if ((await checkUsername(s)).ok) ideas.push(s); if (ideas.length === 3) break; }
      setState({ k: "bad", reason: r.reason, ideas });
      return;
    }
    try { localStorage.setItem(CLAIM_KEY, n); } catch {}
    router.push(`/signup?claim=${encodeURIComponent(n)}`);
  };

  const ring = state.k === "ok" ? "border-ok" : state.k === "bad" ? "border-danger" : dark ? "border-transparent" : "border-ink";

  return (
    <div className={cx("w-full max-w-[560px]", className)}>
      <form action="/signup" method="get"
        onSubmit={(e) => { e.preventDefault(); go(); }}
        className={cx("flex flex-col gap-2 rounded-2xl border-2 bg-surface p-2 shadow-[0_10px_28px_rgba(0,0,0,0.06)] sm:h-16 sm:flex-row sm:items-center sm:pl-5", ring)}
      >
        <label className="flex min-w-0 flex-1 flex-wrap rounded-xl focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 items-center gap-x-0.5 px-2.5 py-2.5 text-base max-[389px]:px-1.5 sm:px-0 sm:text-lg">
          <span className="shrink-0 font-medium text-muted">{BRAND.host}/</span>
          {/* on a very narrow screen the box drops under "rinkbio.com/" so it keeps at least 150px to type in */}
          <span className="flex min-w-[150px] flex-1 items-center gap-1 sm:min-w-0">
          <input
            name="claim" value={name}
            onChange={(e) => {
              const raw = e.target.value.trim();
              const c = clean(e.target.value);
              setName(c); setNudge(false);
              setHint(raw && !c ? "Use letters a-z, numbers, dots, dashes or underscores." : c.length >= 30 ? "30 characters at most." : "");
            }}
            placeholder="yourname"
            aria-label="Your name for your link"
            autoCapitalize="none" autoCorrect="off" spellCheck={false}
            className="min-w-0 flex-1 bg-transparent font-semibold text-ink outline-none placeholder:text-[#666C77]"
          />
          {state.k === "checking" && <Loader2 size={18} className="shrink-0 animate-spin text-muted" />}
          {state.k === "ok" && <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={14} strokeWidth={3} /></span>}
          {state.k === "bad" && <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FDE7E6] text-danger"><X size={14} strokeWidth={3} /></span>}
          </span>
        </label>
        <button type="submit" disabled={going} className={cx("inline-flex items-center justify-center gap-2 rounded-xl px-5 py-[13px] text-sm font-semibold text-white transition active:scale-[0.97] hover:brightness-95 disabled:opacity-70 sm:py-3.5", dark ? "bg-ink" : "bg-accent")}>
          {going ? <><Loader2 size={18} className="animate-spin" /> Checking…</> : <>Claim your link <ArrowRight size={16} /></>}
        </button>
      </form>

      {hint && <p role="status" className={cx("mt-2 text-sm", dark ? "text-white/85" : "text-muted")}>{hint}</p>}
      {state.k === "ok" && (
        <p role="status" className={cx("mt-2 text-sm font-semibold", dark ? "text-white" : "text-ok-ink")}>{BRAND.host}/{name} is free. Grab it.</p>
      )}
      {state.k === "bad" && (
        <div className="mt-2">
          <p role="status" className={cx("text-sm font-medium", dark ? "text-white" : "text-danger", nudge && "font-bold")}>{state.reason ?? "That name isn't available."}{nudge && !/too many/i.test(state.reason ?? "") && " Pick another to continue."}</p>
          {state.ideas.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className={cx("text-sm", dark ? "text-white/80" : "text-muted")}>Try:</span>
              {state.ideas.map((s) => (
                <button key={s} type="button" onClick={() => setName(s)}
                  className="rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-semibold hover:bg-subtle">{s}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
