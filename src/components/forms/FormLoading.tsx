import { ArrowLeft, Eye, Share } from "lucide-react";

const bar = "block rounded-md bg-[#E9EAEB]";

/** What one form's screens show while they load (Figma G13): the bar and tabs, then grey cards where the questions will be. */
export function FormLoading() {
  return (
    <div aria-busy="true" aria-label="Loading the form" className="-mb-24 min-h-dvh bg-subtle pb-24 md:mb-0 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="flex h-14 items-center gap-2 px-4 md:h-16 md:gap-3 md:pl-5 md:pr-7">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] md:border md:border-line"><ArrowLeft size={18} /></span>
          <span className="h-[22px] w-[110px] rounded-md bg-[#F2F4F7]" />
          <nav className="ml-1 hidden gap-0.5 rounded-xl bg-subtle p-1 md:flex">
            {["Questions", "Responses", "Design", "Settings"].map((t, i) => (
              <span key={t} className={i === 0 ? "flex h-8 items-center rounded-[9px] bg-surface px-4 text-[13px] font-semibold" : "flex h-8 items-center rounded-[9px] px-4 text-[13px] font-medium text-muted"}>{t}</span>
            ))}
          </nav>
          <span className="flex-1" />
          <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-line md:w-[104px]"><Eye size={16} /></span>
          <span className="inline-flex h-[34px] items-center gap-[7px] rounded-[11px] bg-accent px-3.5 text-[13px] font-semibold text-white"><Share size={16} /> Share</span>
        </div>
      </header>
      <div className="skeleton-shimmer mx-auto flex max-w-[720px] flex-col gap-3.5 px-4 pb-10 pt-3.5 md:px-0 md:pt-6">
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-7 py-[26px]"><span className={bar} style={{ width: 154, height: 18 }} /><span className={bar} style={{ width: 250, height: 9 }} /></div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-[18px]">
            <div className="flex items-center gap-2.5"><span className="h-4 w-4 rounded bg-[#F2F4F7]" /><span className={bar} style={{ width: 166, height: 11 }} /><span className="flex-1" /><span className="h-[22px] w-[62px] rounded-full bg-[#F2F4F7]" /></div>
            <span className="block h-10 rounded-[10px] bg-[#F2F4F7]" />
          </div>
        ))}
      </div>
    </div>
  );
}
