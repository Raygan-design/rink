"use client";

import { useId, useState } from "react";
import { ChartTip, useScrub } from "@/components/ChartTip";
import type { DayCount } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";

type Key = "views" | "taps" | "rate" | "people";

/** the brand orange for the main numbers, lighter shades for the others, kente green for the rate */
const TONE: Record<Key, { c: string; soft: string }> = {
  views: { c: "#FF5A36", soft: "#FFF1EC" },
  taps: { c: "#D97F14", soft: "#FFF4E8" },
  rate: { c: "#1F9D6B", soft: "#E3F4EC" },
  people: { c: "#FF8E70", soft: "#FFF1EC" },
};

/**
 * Insights · Overview (Figma D4): four numbers you can tap, each with how it
 * moved against the period before, and one big chart for whichever is chosen.
 */
export function Overview({ views, taps, people, rate: exactRate, change, days, before, initial = "views", gran = "day" }: {
  /** the size of each bar: a day, a week or a month */
  gran?: "day" | "week" | "month";
  /** the exact tap rate, when the database has worked it out */
  rate?: number | null;
  /** which number is chosen when the screen opens (Home's cards link here) */
  initial?: Key;
  views: number; taps: number; people: number;
  change?: { views: number | null; taps: number | null; rate: number | null };
  days: DayCount[];
  /** "last week" */
  before: string;
}) {
  const [on, setOn] = useState<Key>(initial);
  const rate = exactRate !== undefined ? exactRate : views ? Math.min(100, Math.round((taps / views) * 100)) : null;
  const metrics: { key: Key; label: string; value: string; delta: number | null; unit: string; note: string }[] = [
    { key: "views", label: "Page views", value: fmtNumber(views), delta: change?.views ?? null, unit: "%", note: "How many times your page was opened." },
    { key: "taps", label: "Card taps", value: fmtNumber(taps), delta: change?.taps ?? null, unit: "%", note: "How many times people tapped a card on your page." },
    { key: "rate", label: "Tap rate", value: rate === null ? "—" : `${rate}%`, delta: change?.rate ?? null, unit: " pts", note: "Out of everyone who visited, the share who tapped a card." },
    { key: "people", label: "People", value: fmtNumber(people), delta: null, unit: "", note: "How many different people opened your page. Someone who visits on two days counts twice." },
  ];
  const series = days.map((d) => on === "views" ? d.visits : on === "taps" ? d.taps : on === "people" ? (d.people ?? 0) : d.visits ? Math.round((d.taps / d.visits) * 100) : 0);
  const cur = metrics.find((m) => m.key === on)!;

  const changeLine = `${cur.delta !== null ? `${cur.delta >= 0 ? "Up" : "Down"} ${Math.abs(cur.delta)}${cur.unit.trim() === "pts" ? " points" : "%"} on ${before}` : cur.note}`;

  return (
    <>
    {/* phone: four number tiles (tap one for its chart), then a chart card with only the chart */}
    <div className="flex flex-col gap-3 md:hidden">
      <div role="tablist" aria-label="What to show" className="grid grid-cols-2 gap-2.5">
        {metrics.map((m) => (
          <button key={m.key} type="button" role="tab" aria-selected={on === m.key} onClick={() => setOn(m.key)}
            className="flex min-h-[92px] min-w-0 flex-col items-start gap-0.5 rounded-2xl border bg-surface p-3.5 text-left transition active:scale-[0.98]"
            style={{ borderColor: on === m.key ? TONE[m.key].c : "#E9EAEB", boxShadow: on === m.key ? `inset 0 0 0 1px ${TONE[m.key].c}` : undefined }}>
            <span className="text-xs font-medium text-muted">{m.label}</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-display text-2xl font-bold leading-8">{m.value}</span>
              {m.delta !== null && (
                <span className={cx("rounded-full px-[7px] py-0.5 text-xs font-semibold", m.delta >= 0 ? "bg-ok-soft text-ok-ink" : "bg-[#FEF3F2] text-danger")}>
                  {m.delta >= 0 ? "↑" : "↓"} {Math.abs(m.delta)}{m.unit}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
      <section className="min-w-0 rounded-[20px] border border-line bg-surface p-4">
        <p className="text-[13px] font-semibold">{cur.label}</p>
        <p className="mt-0.5 text-xs leading-[18px] text-muted">{cur.note}</p>
        <div className="pt-3"><AreaChart values={series} labels={days.map((d) => d.label)} titles={days.map((d) => d.title ?? d.label)} gran={gran} name={cur.label} unit={on === "rate" ? "%" : ""} color={TONE[on].c} /></div>
        {cur.delta !== null && <p className="mt-2 text-xs text-muted">{changeLine}.</p>}
      </section>
    </div>
    <section className="hidden min-w-0 rounded-[20px] border border-line bg-surface md:block">
      <div className="flex items-center gap-2 px-5 pt-[18px]">
        <h2 className="text-[15px] font-semibold">Overview</h2>
        <span className="text-xs text-muted">tap a number to see it by day</span>
      </div>
      {/* phone: two by two; computer: one row with the chosen one underlined */}
      <div role="tablist" aria-label="What to show" className="grid grid-cols-2 gap-2 px-5 pt-4 md:grid-cols-4 md:gap-0 md:border-b md:border-line md:px-2 md:pt-2">
        {metrics.map((m) => (
          <button key={m.key} type="button" role="tab" aria-selected={on === m.key} onClick={() => setOn(m.key)}
            className={cx("relative flex flex-col items-start gap-1 rounded-2xl px-3.5 py-3 text-left transition md:rounded-none md:px-3 md:pb-4 md:pt-3",
              on === m.key ? "md:bg-transparent" : "bg-app hover:bg-subtle md:bg-transparent md:hover:bg-app")}>
            <span className="text-xs font-medium text-muted">{m.label}</span>
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-display text-2xl font-bold leading-8 md:text-[28px]">{m.value}</span>
              {m.delta !== null && (
                <span className={cx("rounded-full px-[7px] py-0.5 text-xs font-semibold", m.delta >= 0 ? "bg-ok-soft text-ok-ink" : "bg-[#FEF3F2] text-danger")}>
                  {m.delta >= 0 ? "↑" : "↓"} {Math.abs(m.delta)}{m.unit}
                </span>
              )}
            </span>
            <span className="hidden text-xs text-muted md:block">{m.note}</span>
            {on === m.key && <i aria-hidden className="absolute inset-x-3 -bottom-px hidden h-[3px] rounded-full md:block" style={{ background: TONE[m.key].c }} />}
          </button>
        ))}
      </div>
      <div className="px-5 pb-5 pt-4">
        <AreaChart values={series} labels={days.map((d) => d.label)} titles={days.map((d) => d.title ?? d.label)} gran={gran} name={cur.label} unit={on === "rate" ? "%" : ""} color={TONE[on].c} />
        <p className="mt-2 text-xs text-muted">{cur.label}{cur.delta !== null ? `, ${cur.delta >= 0 ? "up" : "down"} ${Math.abs(cur.delta)}${cur.unit.trim() === "pts" ? " points" : "%"} on ${before}` : ""}.</p>
      </div>
    </section>
    </>
  );
}

/** A soft area under a line, the latest day marked, light grid lines and day labels. Hover or drag across it for each day's number. */
function AreaChart({ values, labels, titles, gran = "day", name, unit, color }: { color: string; values: number[]; labels: string[]; titles?: string[]; gran?: "day" | "week" | "month"; name: string; unit: string }) {
  const gid = `ov-fill-${useId().replace(/:/g, "")}`;
  const W = 640, H = 200, pad = 6;
  const top = Math.max(1, ...values);
  const nice = Math.ceil(top / 4) * 4 || 4;
  const n = Math.max(1, values.length - 1);
  const x = (i: number) => (i / n) * W;
  const y = (v: number) => H - pad - (v / nice) * (H - pad * 2);
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const step = Math.max(1, Math.ceil(labels.length / 7));
  const last = values.length - 1;
  const { index: hot, ref, bind } = useScrub(values.length, `${name} per ${gran}`);
  const lastX = (x(last) / W) * 100;
  return (
    <div>
      <div ref={ref} {...bind} className="relative cursor-crosshair select-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[180px] w-full md:h-[220px]" role="img"
          aria-label={`${name} per ${gran}: ${values.map((v, i) => `${titles?.[i] ?? labels[i]} ${fmtNumber(v)}${unit}`).join(", ")}`}>
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.22" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((k) => <line key={k} x1="0" x2={W} y1={y((nice / 4) * k)} y2={y((nice / 4) * k)} stroke="#F2F4F7" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          <path d={area} fill={`url(#${gid})`} />
          <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {last >= 0 && hot !== last && (
          <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface shadow"
            style={{ background: color, left: `${lastX}%`, top: `${(y(values[last]) / H) * 100}%` }} />
        )}
        {hot !== null && (
          <>
            <i aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-ink/20" style={{ left: `${(x(hot) / W) * 100}%` }} />
            <span aria-hidden className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface shadow"
              style={{ background: color, left: `${(x(hot) / W) * 100}%`, top: `${(y(values[hot]) / H) * 100}%` }} />
            <ChartTip x={(x(hot) / W) * 100} yPct={(y(values[hot]) / H) * 100}>
              <span className="font-normal text-white/70">{titles?.[hot] ?? labels[hot]}</span> · {fmtNumber(values[hot])}{unit} {name.toLowerCase()}
            </ChartTip>
          </>
        )}
        <span className="pointer-events-none absolute right-0 top-0 rounded-md bg-surface/90 px-1.5 text-xs font-medium text-muted">{fmtNumber(nice)}{unit}</span>
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted">
        {labels.map((l, i) => (i % step === 0 || i === last ? <span key={i} className={cx(i === last && "font-semibold text-ink")}>{l}</span> : null))}
      </div>
    </div>
  );
}
