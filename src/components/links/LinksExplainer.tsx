import Link from "next/link";
import type { ReactNode } from "react";
import { Link2, Target } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";

/**
 * The card at the top of each Links tab (Figma D2, D3), saying in one line what
 * the tab is for and pointing to the other one. Link tracking also shows how it
 * works: a link for each place → the same page → you see which place works.
 */
export function LinksExplainer({ kind, base, pageHost, action }: {
  kind: "short" | "track"; base: string;
  /** "rinkbio.com/zuribloom", for the example links */
  pageHost?: string;
  /** Link tracking: the Add a place button */
  action?: ReactNode;
}) {
  const short = kind === "short";
  const head = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-3.5">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-accent ${short ? "bg-accent-soft" : "bg-surface"}`}>
        {short ? <Link2 size={20} /> : <Target size={20} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">{short ? "Short links" : "Link tracking"}</p>
        <p className={`mt-0.5 text-[13px] ${short ? "text-muted" : "text-[#5A4A45]"}`}>
          {short
            ? "Turn any long link into a short one, like rinkbio.com/l/3uegqv. Share it anywhere and see every click: when, where from, and on what."
            : "Use a different link to your page in each place you share it. Everyone lands on the same page, and you see which place brings people in."}
        </p>
      </div>
      {action ?? (
        <Link href={short ? `${base}/bio-links` : `${base}/links`} className="-my-3.5 shrink-0 py-3.5 text-xs font-semibold text-[#FF5A36] hover:underline">
          {short ? "Which bio brings people? Link tracking →" : "Need a short link for something else? Short links →"}
        </Link>
      )}
    </div>
  );
  if (short) return <section className="rounded-[18px] border border-line bg-surface px-[18px] py-4">{head}</section>;
  const page = pageHost ?? "rinkbio.com/yourname";
  const places: [string, string, string][] = [["instagram", "Instagram bio", "ig"], ["tiktok", "TikTok bio", "tt"], ["whatsapp", "WhatsApp status", "wa"]];
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] bg-accent-soft px-5 py-[18px]">
      {head}
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center" aria-label="How link tracking works">
        <ul className="flex flex-col gap-1.5">
          {places.map(([k, label, tag]) => (
            <li key={k} className="flex min-w-0 items-center gap-2 rounded-[10px] bg-surface py-[7px] pl-2 pr-2.5 text-xs">
              <BrandTile k={k} size={18} radius={5} />
              {/* on a phone the link sits under the name, so neither gets squashed */}
              <span className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2">
                <span className="whitespace-nowrap font-semibold">{label}</span>
                <span className="truncate font-medium text-[#FF5A36]">{page}/{tag}</span>
              </span>
            </li>
          ))}
        </ul>
        <span aria-hidden className="-my-1 text-center text-base font-semibold text-[#FF5A36] md:my-0 md:text-xl"><span className="md:hidden">↓</span><span className="hidden md:inline">→</span></span>
        <div className="rounded-xl bg-surface px-3.5 py-2.5">
          <p className="text-[13px] font-semibold">Same page</p>
          <p className="text-xs text-muted">{page}</p>
        </div>
        <span aria-hidden className="-my-1 text-center text-base font-semibold text-[#FF5A36] md:my-0 md:text-xl"><span className="md:hidden">↓</span><span className="hidden md:inline">→</span></span>
        <div className="rounded-xl bg-ink px-3.5 py-2.5 text-white">
          <p className="text-[13px] font-semibold">You see which place works</p>
          <p className="text-xs text-[#A4A7AE]">Visits, taps and tap rate for each</p>
        </div>
      </div>
    </section>
  );
}
