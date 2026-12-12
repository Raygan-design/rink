import { ChevronLeft } from "lucide-react";
import { cx } from "@/lib/utils";

/**
 * What a dashboard screen shows the moment you tap it (Figma Z · "Loading"):
 * the real top bar with the screen's name, and grey placeholder cards in the
 * same places as the real ones. The real screen replaces it when it's ready.
 * The sidebar and the tab bar stay as they are, with the tapped item already on.
 */
export type SkeletonKind = "home" | "list" | "links" | "invoices" | "clients" | "detail" | "editor" | "settings" | "insights" | "linkdata" | "forms" | "invoiceAnalytics";

/** Invoices, Clients, Analytics: how wide each real tab is (measured on the loaded screen). */
export const INVOICE_TAB_WIDTHS = [83, 75, 91];

const bar = "rounded-md bg-[#F2F4F7]";
const card = "rounded-[20px] border border-line bg-surface";

function Bar({ w, h = 10, className }: { w: string; h?: number; className?: string }) {
  return <span className={cx("block", bar, className)} style={{ width: w, height: h }} />;
}

function Tiles({ n = 4 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={cx(card, "flex h-[112px] flex-col justify-between p-3.5 md:h-[128px] md:px-5 md:py-[18px]")}>
          <Bar w="55%" h={9} />
          <span className="flex flex-col gap-1.5"><Bar w="70%" h={24} /><Bar w="48%" h={9} /></span>
        </div>
      ))}
    </div>
  );
}

function Rows({ n = 6, py = "py-3.5" }: { n?: number; py?: string }) {
  return (
    <div className={cx(card, "overflow-hidden")}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={cx("flex items-center gap-3 px-4", py, i > 0 && "border-t border-line")}>
          <span className="h-8 w-8 shrink-0 rounded-full bg-[#F2F4F7]" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5"><Bar w="48%" h={10} /><Bar w="30%" h={8} /></span>
          <Bar w="56px" h={12} />
        </div>
      ))}
    </div>
  );
}

/** The period chips, Filter and Download row that Insights and a link's page open with. */
function ControlsRow() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {[58, 78, 78, 70].map((w, i) => <span key={i} className="h-9 rounded-full border border-line bg-surface" style={{ width: w }} />)}
      <span className="ml-auto hidden h-9 w-[84px] rounded-xl border border-line bg-surface md:block" />
      <span className="hidden h-9 w-[132px] rounded-xl border border-line bg-surface md:block" />
    </div>
  );
}

function Block({ h, className }: { h: number; className?: string }) {
  return (
    <div className={cx(card, "flex flex-col gap-3 p-5", className)} style={{ minHeight: h }}>
      <Bar w="35%" h={11} />
      <span className={cx("mt-1 flex-1", bar, "opacity-60")} />
    </div>
  );
}

/** `widths` = the real tabs' widths in order, so the bar is exactly as wide as the real one and nothing shifts. */
function Tabs({ n = 2, active = 0, widths }: { n?: number; active?: number; widths?: number[] }) {
  const w = widths && widths.length === n ? widths : null;
  return (
    <div className="flex gap-1 rounded-xl bg-[#F2F4F7]/70 p-1" style={{ width: w ? w.reduce((a, b) => a + b, 0) + 12 : n * 104 }}>
      {Array.from({ length: n }, (_, i) => <span key={i} className={cx("h-8 rounded-lg", w ? "shrink-0" : "flex-1", i === active && "bg-surface")} style={w ? { width: w[i] } : undefined} />)}
    </div>
  );
}

function Chips({ search, thin, searchW = 240 }: { search?: boolean; thin?: boolean; searchW?: number }) {
  return (
    <div className="flex items-center gap-2">
      {[64, 120, 96, 84].map((w, i) => <span key={i} className={cx(thin ? "h-8" : "h-9", "rounded-full", i === 0 ? "bg-[#DDDAD1]" : "bg-[#F2F4F7]")} style={{ width: w }} />)}
      {search && <span className={cx("ml-auto hidden rounded-xl border border-line bg-surface md:block", thin ? "h-[34px]" : "h-10 w-[280px]")} style={thin ? { width: searchW } : undefined} />}
    </div>
  );
}


/**
 * The page editor while it loads (Figma "Loading · Page editor"): the same full-height layout as the loaded editor.
 * Top bar, the grey stage with the phone frame (340 wide, 8px frame), the 420px panel with its three tabs on a
 * computer; on a phone the page with the paste bar and the design tools under it. Nothing moves when it arrives.
 */
function EditorSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading Page" className="fixed inset-0 z-40 flex flex-col bg-surface md:relative md:inset-auto md:z-auto md:h-dvh">
      <header className="z-30 flex shrink-0 items-center gap-1 border-b border-line bg-surface py-1.5 pl-1.5 pr-3 md:gap-2 md:px-6 md:py-3 lg:h-16 lg:gap-3 lg:py-0">
        <span className="grid h-11 w-11 shrink-0 place-items-center md:hidden"><span className="h-5 w-5 rounded-md bg-[#F2F4F7]" /></span>
        <div className="flex min-w-0 flex-col md:flex-row md:items-center md:gap-3">
          <h1 className="truncate font-display text-[15px] font-bold leading-tight md:text-xl"><span className="md:hidden">Your page</span><span className="hidden md:inline">Page</span></h1>
          <Bar w="64px" h={9} className="hidden md:block" />
        </div>
        <span className="flex items-center gap-1 md:ml-1 lg:gap-1.5"><span className="h-9 w-9 rounded-lg bg-[#F2F4F7]/70" /><span className="h-9 w-9 rounded-lg bg-[#F2F4F7]/70" /></span>
        <span className="flex-1" />
        <span className="h-10 w-10 rounded-xl border border-line md:h-[38px] md:w-[112px]" />
        <span className="h-10 w-[84px] rounded-xl bg-[#FFD9CC] md:h-[38px] md:w-[96px]" />
        <span className="hidden h-9 w-9 rounded-[10px] bg-[#F2F4F7]/70 md:block" />
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="skeleton-shimmer relative min-h-0 flex-1 overflow-hidden bg-[#F2F4F7]">
          <div className="hidden items-center justify-center pt-9 lg:flex"><Bar w="260px" h={10} /></div>
          <div className="py-2.5 lg:pb-5 lg:pt-3.5">
            <div className="mx-auto w-[300px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink shadow-xl lg:w-[340px]">
              {/* the page itself, at the same height as the real one (847 shrunk to 704) */}
              <div className="flex h-[560px] flex-col gap-3 overflow-hidden rounded-[36px] bg-[#FFF1EC] p-5 lg:h-[704px] lg:rounded-[35px]">
                <div className="flex flex-col items-center gap-2.5 pt-4">
                  <span className="h-[72px] w-[72px] rounded-full bg-white/70" />
                  <Bar w="120px" h={14} className="bg-white/70" /><Bar w="180px" h={9} className="bg-white/70" />
                  <div className="mt-1 flex gap-2.5">{[0, 1, 2, 3].map((i) => <span key={i} className="h-8 w-8 rounded-full bg-white/70" />)}</div>
                </div>
                <span className="mt-2 h-[84px] rounded-2xl bg-ink/80" />
                <div className="grid grid-cols-2 gap-2.5">{[0, 1, 2, 3].map((i) => <span key={i} className={cx("h-[108px] rounded-2xl bg-white/70", i === 3 && "col-span-2 h-[72px]")} />)}</div>
              </div>
            </div>
          </div>
        </div>
        <aside className="skeleton-shimmer hidden w-[420px] shrink-0 flex-col border-l border-line bg-surface lg:flex">
          <div className="border-b border-line p-5 pb-4">
            <div className="flex gap-1 rounded-xl bg-[#F2F4F7]/70 p-1">{[0, 1, 2].map((i) => <span key={i} className={cx("h-9 flex-1 rounded-lg", i === 0 && "bg-surface")} />)}</div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-hidden p-5">
            <div className="flex items-center gap-3.5"><span className="h-16 w-16 shrink-0 rounded-full bg-[#F2F4F7]" /><span className="flex flex-1 flex-col gap-2.5"><span className="h-11 rounded-xl bg-[#F2F4F7]/70" /></span></div>
            <span className="h-[84px] rounded-xl bg-[#F2F4F7]/70" />
            <div className="flex flex-col gap-2.5"><Bar w="110px" h={11} /><div className="flex gap-2.5">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-10 w-10 rounded-full bg-[#F2F4F7]" />)}</div></div>
            <div className="flex flex-col gap-2.5">
              <Bar w="90px" h={11} />
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                  <span className="h-10 w-10 shrink-0 rounded-xl bg-[#F2F4F7]" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5"><Bar w="55%" h={10} /><Bar w="35%" h={8} /></span>
                  <span className="h-6 w-10 rounded-full bg-[#F2F4F7]" />
                </div>
              ))}
            </div>
          </div>
          <div className="border-t border-line p-4"><span className="block h-11 w-full rounded-xl bg-[#FFD9CC]" /></div>
        </aside>
      </div>
      {/* phones: the paste bar and the design tools under the page */}
      <div className="skeleton-shimmer border-t border-line bg-surface pb-[max(env(safe-area-inset-bottom),10px)] pt-2.5 lg:hidden">
        <div className="mx-3 flex items-center gap-1.5 rounded-2xl border border-line py-1 pl-3.5 pr-1">
          <Bar w="42%" h={10} className="flex-1" /><span className="h-11 w-[76px] rounded-xl bg-[#F2F4F7]" /><span className="h-11 w-[84px] rounded-xl bg-[#FFD9CC]" />
        </div>
        <div className="mt-1.5 flex gap-1 overflow-hidden px-2">
          {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="flex w-[66px] shrink-0 flex-col items-center gap-1 py-1"><span className="h-10 w-10 rounded-[13px] bg-[#F2F4F7]" /><Bar w="36px" h={8} /></span>)}
        </div>
      </div>
    </div>
  );
}

/**
 * The same widths and blocks as the real screens (all full width, like
 * Invoices), so nothing jumps when the real screen arrives.
 */
export function DashSkeleton({ title, kind = "list", tabs, activeTab = 0, tabWidths, action, back }: { title: string; kind?: SkeletonKind; tabs?: number; /** which tab is the current one (0 = the first) */ activeTab?: number; /** the real tabs' widths, when they are known */ tabWidths?: number[];
  /** a "‹ Link shortener" word in front of the title bar, for a screen inside another one */
  back?: string;
  /** a main button on the right of the bar (New invoice) */
  action?: boolean }) {
  // the editor has its own full-height layout (no padded page around it)
  if (kind === "editor") return <EditorSkeleton />;
  return (
    <div aria-busy="true" aria-label={`Loading ${title}`}>
      <header className="sticky top-0 z-[35] flex h-14 items-center gap-x-2 border-b border-line bg-surface pl-5 pr-4 md:h-16 md:gap-x-3 md:px-7">
        {/* tabs sit in the middle of the bar, like the real one */}
        {tabs && <span className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 md:block"><Tabs n={tabs} active={activeTab} widths={tabWidths} /></span>}
        {back
          ? <h1 className="flex min-w-0 flex-1 items-center gap-3"><span className="flex shrink-0 items-center gap-1 font-sans text-[13px] font-medium text-muted"><ChevronLeft size={16} /> {back}</span><span className="block h-5 w-[180px] max-w-[45%] rounded-md bg-[#F2F4F7]" /><span className="sr-only">{title}</span></h1>
          : kind === "home"
            ? <h1 className="min-w-0 flex-1"><span className="block h-5 w-[220px] max-w-[60%] rounded-md bg-[#F2F4F7]" /><span className="sr-only">{title}</span></h1>
            : <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold">{title}</h1>}
        {action && <span className="hidden h-10 w-[140px] rounded-xl bg-[#FFD9CC] md:block" />}
        <span className="h-9 w-9 rounded-[10px] bg-[#F2F4F7]/70" />
        <span className="h-8 w-8 rounded-full bg-[#F2F4F7] md:hidden" />
      </header>
      {tabs && <div className="px-5 pt-3 md:hidden"><Tabs n={tabs} active={activeTab} widths={tabWidths} /></div>}
      <div className="skeleton-shimmer px-5 pb-12 pt-5 md:px-7 md:pt-7">
        <div className={cx("mx-auto flex max-w-[1680px] flex-col gap-4", kind === "home" && "-mt-1")}>
          {kind === "home" && <>
            <Tiles />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"><Block h={292} /><Block h={292} className="hidden md:flex" /></div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"><Block h={300} /><Block h={300} /><Block h={300} className="md:col-span-2 lg:col-span-1" /></div>
          </>}
          {kind === "forms" && (<>
            {/* the "Your forms" heading and the count above the table (computer only), so the table starts where the real one does */}
            <div className="hidden h-[38px] flex-col justify-between md:flex"><Bar w="110px" h={18} /><Bar w="70px" h={9} /></div>
            <div className={cx(card, "overflow-hidden")}>
              <div className="flex items-center gap-3 px-[18px] pb-3 pt-4"><Bar w="70px" h={18} className="bg-[#E9EAEB]" /><span className="flex-1" /><span className="h-[34px] w-[240px] max-w-[55%] rounded-full bg-[#F2F4F7]" /></div>
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex h-[72px] items-center gap-3 border-t border-line px-[18px]">
                  <span className="h-10 w-10 shrink-0 rounded-xl bg-[#F2F4F7]" />
                  <span className="flex min-w-0 flex-1 flex-col gap-2"><Bar w="min(200px, 60%)" h={14} /><Bar w="min(120px, 40%)" h={10} /></span>
                  <span className="hidden items-center gap-3 md:flex"><span className="h-[22px] w-[70px] rounded-full bg-[#F2F4F7]" /><Bar w="90px" h={12} /><Bar w="110px" h={12} /><span className="h-7 w-7 rounded-lg bg-[#F2F4F7]" /></span>
                </div>
              ))}
            </div>
          </>)}
          {kind === "list" && <>
            <Tiles />
            <Chips search />
            <Rows />
          </>}
          {kind === "links" && <>
            {/* the subtitle and the paste box only show on a computer; a phone opens them from the bottom button */}
            <div className="-mt-1 hidden h-[21px] md:block"><Bar w="min(620px, 80%)" h={10} /></div>
            <div className={cx(card, "hidden flex-col gap-3 p-5 md:flex")}>
              <div className="flex gap-2.5"><span className="h-12 flex-1 rounded-xl bg-[#F2F4F7]/70" /><span className="h-12 w-[110px] rounded-xl bg-[#FFD9CC]" /></div>
              <div className="grid gap-2.5 md:grid-cols-2"><span className="h-[63px] rounded-xl bg-[#F2F4F7]/50" /><span className="h-[63px] rounded-xl bg-[#F2F4F7]/50" /></div>
            </div>
            <Chips search thin />
            {/* two separate cards, each with its heading above */}
            {[3, 2].map((n, g) => (
              <div key={g} className="flex flex-col gap-2.5">
                <div className="flex min-h-[18px] items-center gap-2.5 px-1"><Bar w={g === 0 ? "132px" : "112px"} h={12} /><Bar w="min(300px, 50%)" h={9} className="hidden sm:block" /></div>
                <Rows n={n} py="py-[13px]" />
              </div>
            ))}
          </>}
          {kind === "invoices" && <>
            <div className="flex items-center gap-3">
              <span className="flex flex-1 flex-col gap-2"><Bar w="180px" h={20} /><Bar w="120px" h={9} /></span>
              <span className="h-10 w-[148px] rounded-xl border border-line bg-surface" />
            </div>
            <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className={cx(card, "flex h-[112px] flex-col justify-between p-3.5 md:h-[128px] md:px-5 md:py-[18px]")}><Bar w="40%" h={9} /><span className="flex flex-col gap-1.5"><Bar w="55%" h={24} /><Bar w="45%" h={9} /></span></div>
              ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_328px]"><Block h={373} /><Block h={373} /></div>
            <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_328px]">
              <div className={cx(card, "overflow-hidden")}>
                <div className="flex items-center gap-3 border-b border-line px-5 py-4"><Bar w="120px" h={14} /><span className="ml-auto hidden h-10 w-[260px] rounded-xl border border-line md:block" /></div>
                <div className="px-5 py-3"><Chips /></div>
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="flex items-center gap-3 border-t border-line px-5 py-3.5">
                    <span className="h-8 w-8 shrink-0 rounded-full bg-[#F2F4F7]" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5"><Bar w="40%" h={10} /><Bar w="24%" h={8} /></span>
                    <Bar w="72px" h={12} /><Bar w="60px" h={20} className="hidden rounded-full sm:block" />
                  </div>
                ))}
              </div>
              <div className="grid gap-4 md:grid-cols-2 2xl:flex 2xl:flex-col"><Block h={150} /><Block h={180} className="bg-[#2A2925]" /></div>
            </div>
          </>}
          {kind === "invoiceAnalytics" && <>
            <div className="flex items-center gap-3">
              <span className="flex flex-1 flex-col gap-2"><Bar w="180px" h={20} /></span>
              <span className="h-10 w-[96px] rounded-xl border border-line bg-surface" />
              <span className="hidden h-10 w-[150px] rounded-xl border border-line bg-surface md:block" />
            </div>
            <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className={cx(card, "flex h-[112px] flex-col justify-between p-3.5 md:h-[182px] md:px-5 md:py-[18px]")}><Bar w="40%" h={9} /><span className="flex flex-col gap-1.5"><Bar w="55%" h={24} /><Bar w="45%" h={9} /></span></div>
              ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_328px]"><Block h={360} /><Block h={360} /></div>
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_328px]"><Block h={230} /><Block h={190} className="bg-[#2A2925]" /></div>
          </>}
          {kind === "clients" && (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="flex flex-col gap-3"><Chips search thin searchW={224} /><Rows n={6} /></div>
              <div className="flex flex-col gap-4"><Block h={200} /><Block h={160} /></div>
            </div>
          )}
          {kind === "insights" && <>
            {/* heights measured on the loaded screen (headline 66, controls row 65, then the panels), so nothing moves */}
            <div className="flex h-[66px] flex-col justify-center gap-2 md:flex-row md:items-end md:justify-between"><span className="flex flex-col gap-2"><Bar w="260px" h={20} /><Bar w="min(520px, 80%)" h={9} /></span><span className="hidden h-10 w-[260px] rounded-xl bg-[#F2F4F7]/70 md:block" /></div>
            <div className="flex h-[65px] items-center"><div className="w-full"><ControlsRow /></div></div>
            <Block h={307} />
            <Block h={462} />
            <Block h={203} />
            <div className="grid gap-4 lg:grid-cols-2"><Block h={200} /><Block h={200} /></div>
          </>}
          {kind === "detail" && (
            <div className="mx-auto grid w-full max-w-[1180px] gap-4 lg:grid-cols-[minmax(0,1fr)_336px]">
              <div className="flex flex-col gap-4"><Block h={170} /><Block h={300} /></div>
              <div className="flex flex-col gap-4"><Block h={150} /><Block h={180} /></div>
            </div>
          )}
          {kind === "linkdata" && <>
            <div className={cx(card, "flex items-center gap-3.5 p-5")} style={{ minHeight: 89 }}>
              <span className="h-11 w-11 shrink-0 rounded-xl bg-[#F2F4F7]" />
              <span className="flex flex-1 flex-col gap-2"><Bar w="min(240px, 60%)" h={16} /><Bar w="min(320px, 80%)" h={9} /></span>
              <span className="hidden h-10 w-[110px] rounded-xl bg-[#E4E7EC] md:block" /><span className="hidden h-10 w-[96px] rounded-xl bg-[#F2F4F7]/70 md:block" />
            </div>
            <ControlsRow />
            <Tiles />
            <Block h={236} />
            <div className="grid gap-4 lg:grid-cols-3"><Block h={190} /><Block h={190} /><Block h={190} /></div>
            <Block h={300} />
            <div className="grid gap-4 lg:grid-cols-2"><Block h={200} /><Block h={200} /></div>
          </>}
          {kind === "settings" && (
            <div className="flex flex-col gap-4 md:flex-row md:gap-6">
              <div className="hidden w-[200px] shrink-0 flex-col gap-2 md:flex">{[0, 1, 2, 3].map((i) => <Bar key={i} w="100%" h={36} className="rounded-xl" />)}</div>
              <div className="flex w-full max-w-[700px] flex-col gap-4"><Block h={330} /><Block h={120} /></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
