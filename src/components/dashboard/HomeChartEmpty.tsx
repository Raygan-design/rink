import { CopyBtn } from "@/components/dashboard/CopyBtn";

/** The visits chart before anyone has visited (Figma D1 · Home · First time): ghost lines and one clear next step. */
export function HomeChartEmpty({ url }: { url: string }) {
  return (
    <>
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold">Visits and taps</h2>
        <div className="ml-auto hidden gap-0.5 rounded-[10px] bg-subtle p-[3px] sm:flex" aria-hidden>
          {["7 days", "14 days", "30 days"].map((r) => <span key={r} className={`rounded-lg px-2.5 py-[5px] text-xs ${r === "14 days" ? "bg-surface font-semibold" : "font-medium text-muted"}`}>{r}</span>)}
        </div>
      </div>
      <p className="mt-2 flex gap-3.5 text-xs font-medium text-muted" aria-hidden>
        <span className="flex items-center gap-1.5"><i className="block size-2 rounded-full bg-accent" /> Visits</span>
        <span className="flex items-center gap-1.5"><i className="block size-2 rounded-full bg-ink" /> Taps</span>
      </p>
      <div className="relative mt-3 min-h-0 flex-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/illustrations/ghost-lines.svg" alt="" aria-hidden className="absolute inset-0 h-full w-full select-none object-fill" draggable={false} />
        <div className="absolute inset-x-3 top-1/2 mx-auto flex max-w-[420px] -translate-y-1/2 flex-col items-center gap-2.5 rounded-2xl border border-line bg-surface px-5 py-[18px] text-center shadow-[0_8px_24px_rgba(20,19,15,0.1)]">
          <p className="font-display text-base font-bold">Share your link to see visits here</p>
          <p className="text-xs text-muted">Visits and taps show up here as soon as someone opens your page.</p>
          <CopyBtn text={url} label="Copy my link" className="hit inline-flex h-11 items-center justify-center gap-[7px] rounded-[10px] bg-accent px-4 text-[13px] font-semibold text-white hover:brightness-95 md:h-9 [&_svg]:text-white" />
        </div>
      </div>
    </>
  );
}
