import { cx } from "@/lib/utils";

/**
 * What a dashboard screen shows the moment you tap it (Figma Z · "Loading"):
 * the real top bar with the screen's name, and grey placeholder cards in the
 * same places as the real ones. The real screen replaces it when it's ready.
 * The sidebar and the tab bar stay as they are, with the tapped item already on.
 */
export type SkeletonKind = "home" | "list" | "detail" | "editor" | "settings" | "insights";

const bar = "rounded-md bg-[#ECEAE3]";
const card = "rounded-[20px] border border-line bg-surface";

function Bar({ w, h = 10, className }: { w: string; h?: number; className?: string }) {
  return <span className={cx("block", bar, className)} style={{ width: w, height: h }} />;
}

function Tiles({ n = 4 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={cx(card, "flex h-[104px] flex-col justify-between p-4 lg:h-28")}>
          <Bar w="55%" h={9} />
          <Bar w="70%" h={22} />
          <Bar w="45%" h={8} />
        </div>
      ))}
    </div>
  );
}

function Rows({ n = 6 }: { n?: number }) {
  return (
    <div className={cx(card, "overflow-hidden")}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={cx("flex items-center gap-3 px-4 py-3.5", i > 0 && "border-t border-line")}>
          <span className="h-8 w-8 shrink-0 rounded-full bg-[#ECEAE3]" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5"><Bar w="48%" h={10} /><Bar w="30%" h={8} /></span>
          <Bar w="56px" h={12} />
        </div>
      ))}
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

function Tabs({ n = 2 }: { n?: number }) {
  return (
    <div className="flex gap-1 rounded-xl bg-[#ECEAE3]/70 p-1" style={{ width: n * 104 }}>
      {Array.from({ length: n }, (_, i) => <span key={i} className={cx("h-8 flex-1 rounded-lg", i === 0 && "bg-surface")} />)}
    </div>
  );
}

export function DashSkeleton({ title, kind = "list", tabs }: { title: string; kind?: SkeletonKind; tabs?: number }) {
  return (
    <div aria-busy="true" aria-label={`Loading ${title}`}>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-x-2 border-b border-line bg-surface pl-5 pr-4 md:h-16 md:gap-x-3 md:px-7">
        <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold">{title}</h1>
        {tabs && <span className="hidden md:block"><Tabs n={tabs} /></span>}
        <span className="h-9 w-9 rounded-[10px] bg-[#ECEAE3]/70" />
        <span className="h-8 w-8 rounded-full bg-[#ECEAE3] md:hidden" />
      </header>
      {tabs && <div className="px-5 pt-3 md:hidden"><Tabs n={tabs} /></div>}
      <div className="skeleton-shimmer px-5 pb-12 pt-5 md:px-7 md:pt-7">
        <div className="mx-auto flex max-w-6xl flex-col gap-4">
          {kind === "home" && <>
            <Tiles />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]"><Block h={280} /><Block h={280} /></div>
            <div className="grid gap-4 lg:grid-cols-3"><Block h={220} /><Block h={220} /><Block h={220} /></div>
          </>}
          {kind === "list" && <>
            <Tiles />
            <div className="flex gap-2">{[64, 108, 92, 80].map((w, i) => <span key={i} className="h-9 rounded-full bg-[#ECEAE3]" style={{ width: w }} />)}</div>
            <Rows />
          </>}
          {kind === "insights" && <>
            <Block h={96} />
            <Tiles />
            <div className="grid gap-4 lg:grid-cols-2"><Block h={240} /><Block h={240} /></div>
          </>}
          {kind === "detail" && (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_336px]">
              <div className="flex flex-col gap-4"><Block h={170} /><Block h={300} /></div>
              <div className="flex flex-col gap-4"><Block h={150} /><Block h={180} /></div>
            </div>
          )}
          {kind === "settings" && (
            <div className="grid gap-4 md:grid-cols-[200px_minmax(0,1fr)]">
              <div className="hidden flex-col gap-2 md:flex">{[0, 1, 2, 3].map((i) => <Bar key={i} w="80%" h={30} className="rounded-lg" />)}</div>
              <div className="flex flex-col gap-4"><Rows n={5} /><Block h={120} /></div>
            </div>
          )}
          {kind === "editor" && (
            <div className="flex justify-center gap-6">
              <div className="h-[640px] w-full max-w-[360px] rounded-[44px] border-8 border-[#E2E0D8] bg-[#ECEAE3]/50 p-5">
                <div className="flex items-center gap-3"><span className="h-14 w-14 rounded-full bg-[#ECEAE3]" /><span className="flex flex-1 flex-col gap-2"><Bar w="60%" h={14} /><Bar w="80%" h={9} /></span></div>
                <div className="mt-6 grid grid-cols-2 gap-2.5">{[2, 1, 1, 2, 1, 1].map((s, i) => <span key={i} className={cx("h-28 rounded-2xl bg-[#ECEAE3]", s === 2 && "col-span-2")} />)}</div>
              </div>
              <div className="hidden w-[380px] flex-col gap-4 lg:flex"><Block h={180} /><Rows n={5} /></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
