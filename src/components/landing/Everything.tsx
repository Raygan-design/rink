import Link from "next/link";
import { CalendarDays, Camera, GraduationCap, Music, PenTool, Sparkles, Store, Trophy, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { CountUp, Reveal } from "@/components/landing/motion";
import { Eyebrow, Pill } from "@/components/landing/parts";
import { cx } from "@/lib/utils";

/** "Built for" strip and "Everything in one place" (Figma L1/L2). */

const ROLES: [string, string, LucideIcon][] = [
  ["Musicians", "#E1306C", Music], ["Photographers", "#2563EB", Camera], ["Designers", "#8B5CF6", PenTool], ["Makeup artists", "#DB2777", Sparkles],
  ["Caterers", "#C2410C", UtensilsCrossed], ["Tutors", "#0F766E", GraduationCap], ["Coaches", "#1F9D6B", Trophy], ["Small shops", "#FF5A36", Store], ["Event planners", "#0891B2", CalendarDays],
];

/**
 * The role strip: two copies of the chips in one track, moved by exactly -50%,
 * so it loops with no gap or jump. Both edges fade with a mask. Pauses on hover;
 * with reduced motion it doesn't move and the chips simply wrap.
 */
export function BuiltFor() {
  const group = (copy: number) => (
    <ul aria-hidden={copy > 0 || undefined} className={cx("rk-marquee-group flex shrink-0 gap-3 pr-3", copy > 0 && "rk-marquee-copy")}>
      {ROLES.map(([r, c, Icon]) => (
        <li key={r} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-app py-2 pl-2 pr-4 text-sm font-semibold">
          <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: `${c}1F`, color: c }}><Icon size={13} strokeWidth={2.3} /></span>{r}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="border-y border-line bg-surface py-6 lg:py-7">
      <p className="px-6 text-[11px] font-bold uppercase tracking-[0.08em] text-muted lg:text-center">
        Built for independent work<span className="hidden lg:inline"> · creators, freelancers and small businesses</span>
      </p>
      <div className="rk-marquee-window mt-4 overflow-hidden lg:mt-5">
        <div className="rk-marquee flex w-max">{group(0)}{group(1)}</div>
      </div>
    </section>
  );
}

const STATUS: Record<string, string> = { Sent: "bg-accent-soft text-accent", Overdue: "bg-[#FEF3F2] text-danger", Paid: "bg-ok-soft text-ok-ink" };

export function Everything() {
  return (
    <section className="mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-6 py-14 lg:gap-12 lg:px-[120px] lg:py-28">
      <Reveal className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-0">
        <div className="flex flex-col gap-3 lg:w-[640px] lg:gap-4">
          <Eyebrow>One place for your work</Eyebrow>
          <h2 className="font-display text-[34px] font-bold leading-[37px] tracking-[-0.02em] lg:text-[52px] lg:leading-[56px]">Everything you need <br className="hidden lg:block" />to run your work.</h2>
        </div>
        <p className="text-base leading-6 text-muted lg:ml-auto lg:w-[440px] lg:text-lg lg:leading-7">Build a page for everything you do, send invoices, and collect answers with forms, all in one place.</p>
      </Reveal>

      <Reveal className="grid gap-7 lg:grid-cols-2 lg:gap-6">
        {/* link in bio */}
        <div className="rk-lift flex flex-col gap-3.5 rounded-[22px] border border-line bg-surface p-5 lg:gap-5 lg:rounded-3xl lg:p-7">
          <Top tag="01 · Link in bio" />
          <h3 className="font-display text-2xl font-bold leading-7 tracking-[-0.01em] lg:text-[30px] lg:leading-[34px]">One link. All of your world.</h3>
          <p className="text-sm leading-[21px] text-muted lg:text-[15px] lg:leading-[23px]">Your links, videos, music, bookings and socials on one page that looks like you.<span className="hidden lg:inline"> See what people tap.</span></p>
          <div className="flex items-center gap-4 rounded-2xl bg-accent-soft p-3.5 lg:h-[236px] lg:rounded-[18px] lg:p-[22px]">
            <div className="flex w-full flex-col gap-2 lg:w-[250px]">
              <div className="flex flex-col gap-1.5 rounded-xl bg-ink px-3.5 py-3 lg:rounded-[14px]">
                <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#A4A7AE]">New single</p>
                <p className="font-display text-[15px] font-bold tracking-[-0.01em] text-white lg:text-base">Midnight in Lagos</p>
                <div className="hidden gap-1.5 lg:flex">{["02", "13", "59", "50"].map((v) => <span key={v} className="rounded-[7px] bg-[#252B37] px-[9px] py-[5px] font-display text-[13px] font-bold text-white">{v}</span>)}</div>
              </div>
              <div className="flex gap-2 lg:flex-col">
                <span className="flex flex-1 flex-col gap-2 rounded-xl bg-[#1ED760] p-2.5 text-[11px] font-semibold lg:flex-row lg:items-center lg:rounded-[14px] lg:px-3 lg:py-[11px] lg:text-xs"><BrandTile k="spotify" size={20} radius={10} />Listen on Spotify</span>
                <span className="flex flex-1 flex-col gap-2 rounded-xl bg-[#252B37] p-2.5 text-[11px] font-semibold text-white lg:hidden"><BrandTile k="youtube" size={20} radius={6} />Watch the video</span>
                <span className="hidden items-center gap-2 rounded-[14px] bg-surface px-3 py-[11px] text-xs font-semibold lg:flex"><BrandTile k="whatsapp" size={22} radius={11} />Book me for shows</span>
              </div>
            </div>
            <div className="hidden w-[220px] flex-col gap-2.5 lg:flex">
              <div className="rounded-[14px] bg-surface px-3.5 py-3">
                <p className="text-[11px] font-medium text-muted">Visits this week</p>
                <CountUp value={1284} className="block font-display text-2xl font-bold tracking-[-0.01em]" />
                <div className="mt-1 flex h-[34px] items-end gap-1">{[12, 18, 15, 24, 20, 28, 34].map((h, i) => <i key={i} className={cx("block w-4 rounded-[3px]", i === 6 ? "bg-accent" : "bg-[#FFC7B8]")} style={{ height: h }} />)}</div>
              </div>
              <div className="rounded-[14px] bg-ink px-3.5 py-3">
                <p className="text-[11px] font-medium text-[#A4A7AE]">Smart greeting</p>
                <p className="mt-1 text-xs font-semibold leading-[17px] text-white">From TikTok → “Hey TikTok fam, the new single is out”</p>
              </div>
            </div>
          </div>
          <ExploreLink id="link-in-bio">Explore link in bio</ExploreLink>
        </div>

        {/* invoices */}
        <div className="rk-lift flex flex-col gap-3.5 rounded-[22px] border border-line bg-surface p-5 lg:gap-5 lg:rounded-3xl lg:p-7">
          <Top tag="02 · Invoices" />
          <h3 className="font-display text-2xl font-bold leading-7 tracking-[-0.01em] lg:text-[30px] lg:leading-[34px]">Invoices, made and tracked.</h3>
          <p className="text-sm leading-[21px] text-muted lg:text-[15px] lg:leading-[23px]">Make a branded invoice in a minute, send it as a link or PDF, and see where every one stands.</p>
          <div className="flex flex-col justify-center rounded-2xl bg-app px-3 py-1 lg:h-[236px] lg:rounded-[18px] lg:px-[18px] lg:py-2">
            {[["Kwame Studios", "#FF5A36", "GH₵1,800", "Sent", "Due in 6 days"], ["Zenith Media", "#D92D20", "GH₵600", "Overdue", "4 days late"], ["Lagos Beats", "#2563EB", "₦220,000", "Paid", "Paid this week"], ["Ama Boateng", "#1F9D6B", "GH₵450", "Paid", "Paid this week"]].map(([n, c, a, s, sub], i) => (
              <div key={n} className={cx("flex items-center gap-2 py-[9px] lg:gap-2.5 lg:py-2.5", i === 3 && "hidden lg:flex")}>
                <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full font-display text-[11px] font-bold text-white lg:h-[30px] lg:w-[30px] lg:text-[13px]" style={{ background: c }}>{n[0]}</span>
                <span className="min-w-0"><span className="block text-xs font-semibold lg:text-[13px]">{n}</span><span className={cx("hidden text-[11px] lg:block", s === "Overdue" ? "text-danger" : "text-muted")}>{sub}</span></span>
                <span className="ml-auto font-display text-xs font-bold lg:text-[15px]">{a}</span>
                <span className={cx("rounded-full px-[9px] py-1 text-[11px] font-semibold", STATUS[s])}>{s}</span>
              </div>
            ))}
          </div>
          <ExploreLink id="invoices">Explore invoices</ExploreLink>
        </div>
      </Reveal>

      {/* forms: a wide card on a computer, a third card on a phone */}
      <Reveal>
        <div className="rk-lift flex flex-col gap-3.5 rounded-[22px] border border-line bg-surface p-5 lg:flex-row lg:items-center lg:gap-12 lg:rounded-3xl lg:p-7">
          <div className="flex flex-col gap-3.5 lg:flex-1 lg:gap-5">
            <Top tag="03 · Forms" />
            <h3 className="font-display text-2xl font-bold leading-7 tracking-[-0.01em] lg:text-[30px] lg:leading-[34px]">Forms that fill your inbox.</h3>
            <p className="text-sm leading-[21px] text-muted lg:text-[15px] lg:leading-[23px]">Ask for bookings, orders, sign-ups or feedback<span className="lg:hidden">, and read every answer in one place.</span><span className="hidden lg:inline">. Share the form anywhere and read every answer in one place.</span></p>
            <ExploreLink id="forms" className="hidden lg:block">Explore forms</ExploreLink>
          </div>
          <div className="flex flex-col rounded-2xl bg-app px-3 py-1 lg:w-[640px] lg:shrink-0 lg:rounded-[18px] lg:px-[18px] lg:py-2">
            {[["Ama Boateng", "#1F9D6B", "Booking request · wants a session on 14 Dec", "2 min ago", true], ["Kofi Mensah", "#2563EB", "Order request · 3 cakes for Saturday", "1 h ago", true], ["Serwaa Events", "#8B5CF6", "Contact me · asking about wedding prices", "Yesterday", false], ["Tobi Adeyemi", "#C2410C", "Feedback · ★★★★★ “Loved it”", "2 days ago", false]].map(([n, c, sub, at, isNew], i) => (
              <div key={n as string} className={cx("flex items-center gap-2 py-[9px] lg:gap-2.5 lg:py-2.5", i === 3 && "hidden lg:flex")}>
                <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full font-display text-[11px] font-bold text-white lg:h-[30px] lg:w-[30px] lg:text-[13px]" style={{ background: c as string }}>{(n as string)[0]}</span>
                <span className="min-w-0"><span className="block text-xs font-semibold leading-[15px] lg:text-[13px] lg:leading-4">{n}</span><span className="mt-px hidden truncate text-[11px] leading-[13px] text-muted lg:block">{sub}</span></span>
                <span className="ml-auto shrink-0 text-[11px] font-medium text-muted lg:text-xs">{at}</span>
                {isNew && <span className="rounded-full bg-accent-soft px-[9px] py-1 text-[11px] font-semibold text-accent">New</span>}
              </div>
            ))}
          </div>
          <ExploreLink id="forms" className="lg:hidden">Explore forms</ExploreLink>
        </div>
      </Reveal>
    </section>
  );
}

function Top({ tag }: { tag: string }) {
  return (
    <div className="flex items-center">
      <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted lg:text-xs">{tag}</span>
      <Pill className="ml-auto bg-ok-soft !py-[3px] text-[11px] text-ok-ink" dot="#1F9D6B">Live</Pill>
    </div>
  );
}

function ExploreLink({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  return <Link href={`#${id}`} data-scroll={id} className={cx("-my-3 w-fit py-3 text-sm font-semibold text-accent hover:underline", className)}>{children}  →</Link>;
}
