"use client";

import { useEffect, useState } from "react";

export type CountdownStyle = "digital" | "flip" | "simple";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
const two = (n: number) => String(n).padStart(2, "0");

/** A live ticking countdown. Three looks: a digital watch, flip cards, or a quiet text line. */
export function Countdown({ at, label, title, accent, style = "digital" }: {
  at?: string; label?: string; title: string; accent: string; style?: CountdownStyle;
}) {
  const target = at ? new Date(at).getTime() : NaN;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const left = Number.isNaN(target) || now === null ? null : target - now;
  const p = left === null ? null : parts(left);
  const done = left !== null && left <= 0;
  // after a day it no longer says "Live now": the moment has passed
  const over = left !== null && left < -86_400_000;
  const units: [string, string][] = p ? [[two(p.d), "DAYS"], [two(p.h), "HRS"], [two(p.m), "MIN"], [two(p.s), "SEC"]] : [["--", "DAYS"], ["--", "HRS"], ["--", "MIN"], ["--", "SEC"]];

  const head = (
    <>
      <span className="text-[10px] font-semibold tracking-[0.14em] opacity-80">{(label || "COMING SOON").toUpperCase()}</span>
      <p className="mt-1 text-[19px] font-bold leading-tight" style={{ letterSpacing: "-0.03em" }}>{title}</p>
    </>
  );

  if (style === "simple") {
    return (
      <div className="flex h-full flex-col justify-between gap-3">
        <div>{head}</div>
        <p className="font-mono text-[15px] font-semibold tabular-nums">
          {done ? (over ? "Ended" : "Live now") : p ? `${p.d}d ${two(p.h)}h ${two(p.m)}m ${two(p.s)}s` : ""}
        </p>
      </div>
    );
  }

  if (done) {
    return <div className="flex h-full flex-col justify-between gap-3"><div>{head}</div><p className="text-lg font-bold">{over ? "Ended" : "Live now 🎉"}</p></div>;
  }

  return (
    <div className="@container flex h-full flex-col justify-between gap-3">
      <div>{head}</div>
      <div className="grid grid-cols-2 gap-1.5 @min-[250px]:grid-cols-4" aria-label="Time left" role="timer">
        {units.map(([v, u]) => (
          <div key={u} className="text-center">
            {style === "digital" ? (
              <div className="rounded-lg bg-black/35 px-1 py-2 font-mono text-[18px] font-bold leading-none tabular-nums @min-[250px]:text-[22px]" style={{ color: "#fff", textShadow: `0 0 12px ${accent}` }}>{v}</div>
            ) : (
              <div className="relative rounded-lg bg-white py-2 font-display text-[18px] font-bold leading-none tabular-nums text-[#14130F] @min-[250px]:text-[22px] shadow-md">
                {v}
                <i className="absolute inset-x-0 top-1/2 block h-px bg-black/15" />
              </div>
            )}
            <span className="mt-1 block text-[9px] font-semibold tracking-[0.12em] opacity-75">{u}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
