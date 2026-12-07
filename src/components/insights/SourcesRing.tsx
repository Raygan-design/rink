"use client";

import { useState } from "react";
import { BrandTile } from "@/components/BrandIcon";
import { DIRECT, DIRECT_SHORT, type BarRow } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";

const RING = ["#FF5A36", "#D97F14", "#666C77", "#FFA48C", "#E9EAEB"];

/** Where visits came from, as a ring with its legend. Hover or tap a slice or a line: it lights up and the middle shows its number. */
export function SourcesRing({ rows, visits }: { rows: BarRow[]; visits: number }) {
  const [on, setOn] = useState<number | null>(null);
  const r = 46, C = 2 * Math.PI * r;
  let at = 0;
  const total = rows.reduce((s, x) => s + x.pct, 0) || 1;
  const pick = on !== null ? rows[on] : null;
  const count = (x: BarRow) => x.n ?? Math.round((x.pct / 100) * visits);
  const name = (x: BarRow) => (x.label === DIRECT ? DIRECT_SHORT : x.label);
  return (
    <div className="flex items-center gap-[26px] py-[3px] md:py-2.5" onMouseLeave={() => setOn(null)}>
      <svg viewBox="0 0 120 120" className="h-[124px] w-[124px] shrink-0 md:h-[150px] md:w-[150px]" role="img"
        aria-label={`Where visits came from: ${rows.map((x) => `${name(x)} ${x.pct}%`).join(", ")}`}>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#F2F4F7" strokeWidth="16" />
        {rows.map((x, i) => {
          const len = (x.pct / total) * C;
          const el = (
            <circle key={x.label} cx="60" cy="60" r={r} fill="none" stroke={RING[i % RING.length]} strokeWidth={on === i ? 20 : 16}
              strokeDasharray={`${Math.max(0, len - (rows.length > 1 ? 2 : 0))} ${C}`} strokeDashoffset={-at} transform="rotate(-90 60 60)"
              opacity={on === null || on === i ? 1 : 0.35} className="cursor-pointer transition-[opacity,stroke-width]"
              onMouseEnter={() => setOn(i)} onClick={() => setOn(i)} />
          );
          at += len;
          return el;
        })}
        {pick ? (
          <>
            <text x="60" y="56" textAnchor="middle" className="font-display" fontWeight="700" fontSize="20" fill="#181D27">{pick.pct}%</text>
            <text x="60" y="71" textAnchor="middle" fontSize="9" fill="#535862">{fmtNumber(count(pick))} {count(pick) === 1 ? "visit" : "visits"}</text>
          </>
        ) : (
          <>
            <text x="60" y="64" textAnchor="middle" className="font-display" fontWeight="700" fontSize="16" fill="#181D27">{fmtNumber(visits)}</text>
            <text x="60" y="79" textAnchor="middle" fontSize="9.6" fill="#535862" className="hidden md:inline">visits</text>
          </>
        )}
      </svg>
      <ul className="flex min-w-0 flex-1 flex-col gap-[7px] md:gap-[9px]">
        {rows.map((x, i) => (
          <li key={x.label}>
            <button type="button" onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)}
              className={cx("-mx-1.5 flex w-[calc(100%+12px)] min-w-0 items-center gap-2 rounded-lg px-1.5 text-left text-xs leading-[15px] transition md:text-[13px] md:leading-4", on === i ? "bg-app" : "", on !== null && on !== i && "opacity-50")}>
              <i className="block h-2 w-2 shrink-0 rounded-full" style={{ background: RING[i % RING.length] }} />
              {x.tile && <BrandTile k={x.tile} size={18} radius={5} />}
              {/* a phone says "Instagram  52%" in one line; a computer puts the share a little further on, in bold */}
              <span className="flex min-w-0 items-baseline gap-1.5 md:gap-[26px]">
                <span className="min-w-0 truncate font-medium" title={x.note}>{name(x)}</span>
                <span className="shrink-0 font-medium md:font-semibold">{on === i ? `${fmtNumber(count(x))} · ${x.pct}%` : `${x.pct}%`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
