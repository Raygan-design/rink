"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChartCard, rich_tip_h, RICH_TIP_W, useScrub, type TipRow } from "@/components/ChartTip";
import { dayRate, type DayCount } from "@/lib/insights";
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
export function Overview({ views, taps, people, tappers, rate: exactRate, change, days, before, initial = "views", gran = "day" }: {
  /** people who tapped a card in the period, when the database reports it */
  tappers?: number;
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
  const metrics: { key: Key; label: string; value: string; delta: number | null; unit: string; note: string; /** the short line under a number tile on a phone */ tile: string }[] = [
    { key: "views", label: "Page views", value: fmtNumber(views), delta: change?.views ?? null, unit: "%", note: "How many times your page was opened.", tile: "Times opened" },
    { key: "taps", label: "Card taps", value: fmtNumber(taps), delta: change?.taps ?? null, unit: "%", note: "How many times people tapped a card on your page.", tile: "Taps on cards" },
    { key: "rate", label: "Tap rate", value: rate === null ? "—" : `${rate}%`, delta: change?.rate ?? null, unit: " pts", note: "Out of everyone who visited, the share who tapped a card.", tile: "Share who tapped" },
    { key: "people", label: "People", value: fmtNumber(people), delta: null, unit: "", note: "How many different people opened your page. Someone who visits on two days counts twice.", tile: "Different people" },
  ];
  const series = days.map((d) => on === "views" ? d.visits : on === "taps" ? d.taps : on === "people" ? (d.people ?? 0) : dayRate(d));
  const cur = metrics.find((m) => m.key === on)!;

  return (
    <>
    {/* phone: four number tiles (tap one for its chart), then a chart card with only the chart */}
    <div className="flex flex-col gap-2 md:hidden">
      <div role="tablist" aria-label="What to show" className="grid grid-cols-2 gap-2">
        {metrics.map((m) => (
          <button key={m.key} type="button" role="tab" aria-selected={on === m.key} onClick={() => setOn(m.key)}
            className="flex min-w-0 flex-col items-start gap-[3px] rounded-2xl border bg-surface px-3.5 py-3 text-left transition active:scale-[0.98]"
            style={{ borderColor: on === m.key ? TONE[m.key].c : "#E9EAEB", boxShadow: on === m.key ? `inset 0 0 0 1px ${TONE[m.key].c}` : undefined }}>
            <span className="text-xs font-medium leading-[15px] text-muted">{m.label}</span>
            <span className="font-display text-2xl font-bold leading-[31px]">{m.value}</span>
            {m.delta !== null && (
              <span className={cx("text-xs font-semibold leading-[15px]", m.delta >= 0 ? "text-ok-ink" : "text-danger")}>
                {m.delta >= 0 ? "↑ +" : "↓ "}{Math.abs(m.delta)}{m.unit}
              </span>
            )}
            <span className="text-[11px] font-semibold leading-[13px] text-muted">{m.tile}</span>
          </button>
        ))}
      </div>
      <section className="flex min-w-0 flex-col gap-2 rounded-[20px] border border-line bg-surface p-4">
        <p className="text-xs font-semibold leading-[15px] text-[#535862]">{cur.label}</p>
        <AreaChart days={days} on={on} avg={on === "rate" ? rate : null} prefer="left" values={series} labels={days.map((d) => d.label)} titles={days.map((d) => d.title ?? d.label)} gran={gran} name={cur.label} unit={on === "rate" ? "%" : ""} color={TONE[on].c} />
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
        <AreaChart days={days} on={on} avg={on === "rate" ? rate : null} prefer="right" values={series} labels={days.map((d) => d.label)} titles={days.map((d) => d.title ?? d.label)} gran={gran} name={cur.label} unit={on === "rate" ? "%" : ""} color={TONE[on].c} />
        <p className="mt-2 text-xs text-muted">{cur.label}{cur.delta !== null ? `, ${cur.delta >= 0 ? "up" : "down"} ${Math.abs(cur.delta)}${cur.unit.trim() === "pts" ? " points" : "%"} on ${before}` : ""}.
          {on === "rate" && rate !== null ? ` Your average ${rate}%${tappers !== undefined && people > 0 ? ` · ${fmtNumber(tappers)} of ${fmtNumber(people)} people tapped a card` : ""}.` : ""}</p>
      </div>
    </section>
    </>
  );
}

const ROW_DOTS: { key: string; label: string; color: string; ring?: boolean }[] = [
  { key: "views", label: "Page views", color: "#FF5A36" },
  { key: "people", label: "People", color: "#FF8E70" },
  { key: "taps", label: "Card taps", color: "#D97F14" },
  { key: "tappers", label: "People who tapped", color: "#D97F14", ring: true },
  { key: "rate", label: "Tap rate", color: "#1F9D6B" },
];

/** Where the hover card goes: above the point with 10px clear, else below with 14px, else beside it; always inside the box. */
function placeTip(px: number, py: number, w: number, h: number, cardH: number) {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
  const left = clamp(px - RICH_TIP_W / 2, 0, w - RICH_TIP_W);
  if (py - 10 - cardH >= 0) return { left, top: py - 10 - cardH };
  if (py + 14 + cardH <= h) return { left, top: py + 14 };
  const right = w - px >= px;
  return { left: clamp(right ? px + 14 : px - 14 - RICH_TIP_W, 0, w - RICH_TIP_W), top: clamp(py - cardH / 2, 0, h - cardH) };
}

/** A soft area under a line, the latest day marked, light grid lines and day labels. Hover or drag across it for each day's numbers. */
function AreaChart({ values, labels, titles, gran = "day", name, unit, color, days, on, avg, prefer }: {
  color: string; values: number[]; labels: string[]; titles?: string[]; gran?: "day" | "week" | "month"; name: string; unit: string;
  days: DayCount[]; on: Key;
  /** the period's own tap rate, drawn as a dashed line (Tap rate only) */
  avg?: number | null;
  /** which end the "Your average" label likes best */
  prefer: "left" | "right";
}) {
  const gid = `ov-fill-${useId().replace(/:/g, "")}`;
  const W = 640, H = 200, pad = 6;
  const top = Math.max(1, ...values, avg ?? 0);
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
  // the box in px, so the card and the label can be placed exactly and kept inside
  const wrap = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0, all: 0 });
  useEffect(() => {
    const a = ref.current, b = wrap.current;
    if (!a || !b) return;
    const read = () => setBox({ w: a.clientWidth, h: a.clientHeight, all: b.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(a); ro.observe(b);
    return () => ro.disconnect();
  }, [ref]);
  const px = (i: number) => (x(i) / W) * box.w;
  const py = (v: number) => (y(v) / H) * box.h;

  // "Your average": a dashed line, and its label on the side of the line away from the data (the other end if it would touch)
  let avgLabel: { left?: number; right?: number; top: number; text: string } | null = null;
  const showAvg = avg !== null && avg !== undefined && box.w > 0 && values.length > 1;
  if (showAvg) {
    const text = `Your average ${avg}%`, tw = text.length * 6.4, ly = py(avg);
    const dataAt = (xp: number) => { const f = Math.max(0, Math.min(n, (xp / box.w) * n)); const i = Math.floor(f), j = Math.min(n, i + 1); return py(values[i] + (values[j] - values[i]) * (f - i)); };
    // one place for the label: which end, and above or below the line
    const tryAt = (end: "left" | "right", below: boolean) => {
      const x0 = end === "left" ? 4 : box.w - tw, x1 = x0 + tw;
      const sample = Array.from({ length: 9 }, (_, k) => dataAt(x0 + ((x1 - x0) * k) / 8));
      const top = below ? ly + 4 : ly - 19;
      const inside = top >= 0 && top + 15 <= box.h;
      const clear = sample.every((v) => v < top - 2 || v > top + 15 + 2);
      const mean = sample.reduce((s, v) => s + v, 0) / sample.length;
      return { end, top, inside, clear, away: below === mean < ly };
    };
    const order: ("left" | "right")[] = prefer === "right" ? ["right", "left"] : ["left", "right"];
    // the side away from the data first, then the other side; the preferred end first, then the other end
    const tries = order.flatMap((end) => [tryAt(end, true), tryAt(end, false)].sort((a, b) => Number(b.away) - Number(a.away)));
    const pick = tries.find((t) => t.inside && t.clear) ?? tries.find((t) => t.inside) ?? tries[0];
    avgLabel = { top: pick.top, text, ...(pick.end === "left" ? { left: 4 } : { right: 0 }) };
  }

  const rowValue = (d: DayCount, k: string) => k === "views" ? fmtNumber(d.visits) : k === "taps" ? fmtNumber(d.taps) : k === "people" ? (d.people === undefined ? "—" : fmtNumber(d.people)) : k === "tappers" ? (d.tappers === undefined ? "—" : fmtNumber(d.tappers)) : `${dayRate(d)}%`;
  const rows = (d: DayCount): TipRow[] => {
    const all = ROW_DOTS.map((r) => ({ label: r.label, value: rowValue(d, r.key), color: r.color, ring: r.ring, first: false, key: r.key }));
    const chosen = all.find((r) => r.key === on)!;
    return [{ ...chosen, first: true }, ...all.filter((r) => r.key !== on)];
  };
  const card = hot !== null && box.w > 0 ? placeTip(px(hot), py(values[hot]), box.w, box.all || box.h, rich_tip_h(5)) : null;

  return (
    <div ref={wrap} className="relative">
      <div ref={ref} {...bind} className="relative cursor-crosshair select-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[136px] w-full md:h-[220px]" role="img"
          aria-label={`${name} per ${gran}: ${values.map((v, i) => `${titles?.[i] ?? labels[i]} ${fmtNumber(v)}${unit}`).join(", ")}${showAvg ? `. Your average ${avg}%` : ""}`}>
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.22" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((k) => <line key={k} x1="0" x2={W} y1={y((nice / 4) * k)} y2={y((nice / 4) * k)} stroke="#F2F4F7" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          <path d={area} fill={`url(#${gid})`} />
          <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {showAvg && <line x1="0" x2={W} y1={y(avg!)} y2={y(avg!)} stroke="#1F9D6B" strokeOpacity="0.7" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
        </svg>
        {avgLabel && <span aria-hidden className="pointer-events-none absolute whitespace-nowrap text-xs leading-[15px] text-[#535862]" style={{ top: avgLabel.top, left: avgLabel.left, right: avgLabel.right }}>{avgLabel.text}</span>}
        {last >= 0 && hot !== last && (
          <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface shadow"
            style={{ background: color, left: `${lastX}%`, top: `${(y(values[last]) / H) * 100}%` }} />
        )}
        {hot !== null && (
          <>
            <i aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-ink/20" style={{ left: `${(x(hot) / W) * 100}%` }} />
            <span aria-hidden className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface shadow"
              style={{ background: color, left: `${(x(hot) / W) * 100}%`, top: `${(y(values[hot]) / H) * 100}%` }} />
          </>
        )}
        {/* the top number sits at the right, unless the latest point is up there (then it would hide the dot): left */}
        <span className={cx("pointer-events-none absolute top-0 rounded-md bg-surface/90 px-1.5 text-xs font-medium text-muted", last >= 0 && box.h > 0 && py(values[last]) < 24 ? "left-0" : "right-0")}>{fmtNumber(nice)}{unit}</span>
      </div>
      {hot !== null && card && days[hot] && <ChartCard left={card.left} top={card.top} title={titles?.[hot] ?? labels[hot]} rows={rows(days[hot])} />}
      <div className="mt-2 flex justify-between text-xs text-muted">
        {labels.map((l, i) => (i % step === 0 || i === last ? <span key={i} className={cx(i === last && "font-semibold text-ink")}>{l}</span> : null))}
      </div>
    </div>
  );
}
