import Link from "next/link";
import { ChevronLeft, Globe, TrendingDown, TrendingUp } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { DashPage } from "@/components/dashboard/DashPage";
import { Illustration } from "@/components/Illustration";
import { PageAlert } from "@/components/PageAlert";
import { RangeTabs } from "@/components/RangeTabs";
import { CopyBtn } from "@/components/dashboard/CopyBtn";
import { LinkDataButtons, RenameButton } from "@/components/links/LinkDataActions";
import type { LinkData, LinkDataRow } from "@/lib/insights";
import { cx, fmtNumber } from "@/lib/utils";

const STATUS = {
  Active: "bg-ok-soft text-ok-ink",
  Paused: "bg-subtle text-muted",
  Expired: "bg-[#FEF3F2] text-danger",
} as const;

/** One short link's own page (Figma "One link · data" and "One link · no clicks yet"). */
export function LinkDataScreen({ d, base = "/dashboard", error, demo }: { d: LinkData; base?: string; error?: string; demo?: boolean }) {
  const empty = d.clicks === 0;
  const back = `/dashboard/analytics/${d.id}`;
  const vs = d.range === 7 ? "last week" : `the ${d.range} days before`;
  return (
    <DashPage demo={demo}
      title={<span className="flex min-w-0 items-center gap-3">
        <Link href={`${base}/links`} className="-my-3 flex shrink-0 items-center gap-1 py-3 pr-1 font-sans text-[13px] font-medium text-muted hover:text-ink">
          <ChevronLeft size={16} /> Link shortener
        </Link>
        <span className="truncate">{d.title}</span>
        <RenameButton id={d.id} title={d.title} back={back} demo={demo} />
      </span>}>
      <div className="flex flex-col gap-4">
        {error && <PageAlert message={error} />}

        <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-5 xl:flex-row xl:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            {d.tile ? <BrandTile k={d.tile} size={44} radius={12} />
              : <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#3B82F6] text-white"><Globe size={22} /></span>}
            <div className="min-w-0">
              <p className="truncate font-display text-[22px] font-bold leading-tight sm:text-2xl">{d.short.replace(/^https?:\/\//, "")}</p>
              <p className="mt-0.5 truncate text-xs text-muted">{d.line}</p>
            </div>
            <span className={cx("ml-auto shrink-0 rounded-full px-2 py-[3px] text-xs font-semibold leading-[13px] xl:ml-4", STATUS[d.status])}>{d.status}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LinkDataButtons id={d.id} short={d.short} slug={d.slug} title={d.title} clicks={d.clicks} paused={d.status === "Paused"} back={back} demo={demo} />
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <StatCard label="Clicks" value={empty ? "—" : fmtNumber(d.clicks)} change={empty ? null : d.change} vs={`vs ${vs}`} fallback="Fills up when people click" />
          <StatCard label="Today" value={d.today ? fmtNumber(d.today) : "—"} change={d.today ? d.todayChange : null} vs="vs yesterday" fallback="Nothing yet today" />
          <StatCard label="Top source" value={d.topSource?.label ?? "—"} text small fallback="Shows where clicks come from" sub={d.topSource ? `${d.topSource.pct}% of clicks` : undefined} />
          <StatCard label="Top device" value={d.topDevice?.label ?? "—"} text small fallback="Phone, computer or tablet" sub={d.topDevice ? `${d.topDevice.pct}% of clicks` : undefined} />
        </div>

        <section className="rounded-[20px] border border-line bg-surface p-5">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold">Clicks over time</h2>
            <span className="ml-auto hidden sm:block"><RangeTabs base={`${base}/analytics/${d.id}`} current={d.range} maxDays={d.maxDays} /></span>
            <span className="ml-auto sm:hidden"><RangeTabs short base={`${base}/analytics/${d.id}`} current={d.range} maxDays={d.maxDays} /></span>
          </div>
          <Bars days={d.days} empty={empty} />
          {empty && <p className="mt-3 text-center text-[13px] text-muted">No clicks yet. Share your link and the days fill in here.</p>}
        </section>

        {empty ? (
          <section className="flex flex-col items-center rounded-[20px] border border-line bg-surface px-5 py-12 text-center">
            <Illustration name="links" className="w-[190px] md:w-[240px]" />
            <h2 className="mt-4 font-display text-[22px] font-bold leading-tight md:text-2xl">No clicks yet</h2>
            <p className="mt-2 max-w-[460px] text-sm leading-[21px] text-muted">Share your link and every click shows up here: when, where from and on what.</p>
            <CopyBtn text={d.short} icon={false} label="Copy link" className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 text-sm font-semibold text-white hover:brightness-125 active:scale-[0.97]" />
          </section>
        ) : (
          <>
            <div className="grid items-start gap-4 lg:grid-cols-3">
              <Panel title="Where from" rows={d.where} />
              <Panel title="How they got here" rows={d.how} />
              <Panel title="Devices" rows={d.devices} />
            </div>
            <section className="rounded-[20px] border border-line bg-surface p-5">
              <h2 className="text-sm font-semibold">Recent clicks</h2>
              <div className="mt-3 text-[13px]">
                <div className="hidden grid-cols-[110px_1fr_1fr_110px] gap-3 pb-2 text-xs font-medium text-muted sm:grid"><span>When</span><span>Where from</span><span>How they got here</span><span>Device</span></div>
                {d.recent.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-line py-3 sm:grid sm:grid-cols-[110px_1fr_1fr_110px]">
                    <span className="font-semibold sm:font-normal">{r.when}</span>
                    <span className="min-w-0 flex-1 truncate sm:flex-none">{r.where}</span>
                    <span className="w-full truncate text-xs text-muted sm:w-auto sm:text-[13px] sm:text-ink">{r.how}</span>
                    <span className="text-xs text-muted sm:text-[13px] sm:text-ink">{r.device}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </DashPage>
  );
}

function StatCard({ label, value, change, vs, fallback, sub, text, small }: {
  label: string; value: string; change?: number | null; vs?: string; fallback: string; sub?: string; text?: boolean; small?: boolean;
}) {
  const none = value === "—";
  return (
    <div className="flex min-h-[128px] min-w-0 flex-col justify-between rounded-[20px] border border-line bg-surface px-5 py-[18px]">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <div>
        <p className={cx("truncate font-display font-bold leading-none", text && !none ? "text-[22px] md:text-[26px]" : "text-[28px]", small && "")}>{value}</p>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
          {none ? fallback : change != null ? (
            <>
              <span className={cx("inline-flex items-center gap-1 font-semibold", change < 0 ? "text-danger" : "text-ok-ink")}>
                {change < 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}{change > 0 ? "+" : ""}{change}%
              </span> {vs}
            </>
          ) : (sub ?? "")}
        </p>
      </div>
    </div>
  );
}

function Bars({ days, empty }: { days: LinkData["days"]; empty: boolean }) {
  const values = days.map((x) => x.taps);
  const max = Math.max(1, ...values);
  const many = days.length > 7;
  const step = days.length > 31 ? 14 : days.length > 14 ? 5 : 1;
  const height = 150, tall = height - 28;
  return (
    <div className={cx("mt-4 flex items-end", many ? "gap-1" : "gap-2.5")} style={{ height }}>
      {days.map((x, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <i title={`${x.label}: ${fmtNumber(values[i])} ${values[i] === 1 ? "click" : "clicks"}`}
            className={cx("block w-full", many ? "rounded-[3px]" : "rounded-md", empty ? "bg-subtle" : i === days.length - 1 ? "bg-accent" : "bg-[#FFC7B8]")}
            style={{ height: empty ? 8 : Math.max(4, Math.round((values[i] / max) * tall)) }} />
          <span className={cx("whitespace-nowrap text-xs text-muted", i % step !== (days.length - 1) % step && "invisible")}>{x.label}</span>
        </div>
      ))}
    </div>
  );
}

function Panel({ title, rows }: { title: string; rows: LinkDataRow[] }) {
  const top = Math.max(1, ...rows.map((r) => r.pct));
  return (
    <section className="min-w-0 rounded-[20px] border border-line bg-surface p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-3 flex flex-col gap-3">
        {rows.length === 0 && <p className="text-[13px] text-muted">Nothing yet.</p>}
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-2 text-[13px]">
              <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
              <span className="shrink-0 text-muted">{fmtNumber(r.n)} · {r.pct}%</span>
            </div>
            <span className="block h-1.5 rounded-[3px] bg-subtle"><i className="block h-full rounded-[3px] bg-accent" style={{ width: `${Math.max(2, (r.pct / top) * 100)}%` }} /></span>
          </div>
        ))}
      </div>
    </section>
  );
}
