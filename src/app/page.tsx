import { headers } from "next/headers";
import Link from "next/link";
import { ArrowUpRight, BarChart3, Check, Copy, Eye, Link2, Minus, ReceiptText, Smartphone, Plus, Sparkles, Trash2, Undo2 } from "lucide-react";
import { PublicPage } from "@/components/public/PublicPage";
import { BrandTile } from "@/components/BrandIcon";
import { ClaimForm } from "@/components/landing/ClaimForm";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { currencyForCountry, parseCurrency } from "@/lib/currency";
import { demoBlocks, demoPage } from "@/lib/demo";
import { BillingPlans } from "@/components/settings/BillingPlans";
import { cx } from "@/lib/utils";

const FAQ: [string, string][] = [
  ["Is it really free?", "Yes. The Free plan has unlimited links, themes, invoices, short links with click tracking and a QR code. No card needed."],
  ["When do paid plans start?", "Soon. Until then everything is free, and we will tell you before anything changes."],
  ["How will I pay?", "Mobile money, card or bank transfer, in your own currency. Cancel any time."],
  ["What is a tracked click?", "Each time someone taps one of your short links we count it, with where, when and on what phone. Visits to your page itself are not counted."],
  ["What if I go over my clicks?", "Your links keep working. We email you first, and you can upgrade in one tap."],
  ["Is Rink only a link in bio?", "No. Your page is where it starts. Rink already does short links with tracking and invoices, and analytics for all your social accounts is next. New tools join your account as they launch."],
  ["Can I use my own domain?", `It is coming to Pro. For now every page lives at ${BRAND.host}/yourname.`],
];

const COMPARE: [string, string[][]][] = [
  ["Your page", [["Links and cards", "Unlimited", "Unlimited", "Unlimited", "Unlimited"], ["Layouts, themes and fonts", "✓", "✓", "✓", "✓"], ["Pages", "1", "1", "1", "5"]]],
  ["Short links", [["Tracked clicks a month", "1,000", "10,000", "100,000", "Unlimited"], ["QR code for every link", "✓", "✓", "✓", "✓"], ["Password and end date", "—", "✓", "✓", "✓"]]],
  ["Insights and Smart", [["Insights history", "7 days", "30 days", "12 months", "All time"], ["Bio links (where you share)", "3", "10", "Unlimited", "Unlimited"], ["Smart page rules", "1", "3", "Unlimited", "Unlimited"]]],
];

const tag = "text-xs font-bold uppercase tracking-[0.06em] text-accent";

/** What Rink does today, and what is next. Keep "live" true only for tools people can use now. */
const TOOLS = [
  [Smartphone, "Link-in-bio page", "A page that looks like your brand, with your work, services, music and videos in one place.", true, "/signup"],
  [Link2, "Short links and QR codes", "Every link gets a short version and a QR code. See who tapped, from where and on what phone.", true, "/shorten"],
  [ReceiptText, "Invoices", "Branded invoices you can track from sent to paid, with reminders and mobile money built in.", true, "/#invoices"],
  [BarChart3, "Analytics", "All your numbers from Instagram, TikTok and YouTube in one dashboard, in plain words.", false, ""],
] as const;

function Heading({ title, sub, dark }: { title: string; sub?: string; dark?: boolean }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className={cx("font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] md:text-[52px]", dark && "text-white")}>{title}</h2>
      {sub && <p className={cx("mt-3 text-base leading-relaxed md:text-[19px]", dark ? "text-[#A9A79E]" : "text-muted")}>{sub}</p>}
    </div>
  );
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("flex flex-col gap-3 rounded-[28px] p-7 md:p-8", className ?? "bg-surface")}>{children}</div>;
}

export default async function Landing({ searchParams }: { searchParams: Promise<{ cur?: string }> }) {
  // Prices follow the visitor's country. ?cur= only works locally, for testing.
  const dev = process.env.NODE_ENV !== "production";
  const currency = (dev && parseCurrency((await searchParams).cur)) || currencyForCountry((await headers()).get("x-vercel-ip-country"));
  const sample = demoPage("list");

  return (
    <main className="overflow-x-clip">
      <SiteHeader />

      {/* Hero */}
      <section className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] items-center gap-10 px-5 pb-12 pt-4 md:px-20 md:pb-16 md:pt-10 lg:grid-cols-[minmax(0,1fr)_600px]">
        <div className="flex flex-col items-start gap-5 md:gap-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3.5 py-1.5 text-xs font-semibold text-[#C2371A] md:text-[13px]">
            <span className="h-2 w-2 rounded-full bg-accent" /> For creators and small businesses across Africa
          </span>
          <h1 className="font-display text-[46px] font-bold leading-none tracking-[-0.02em] md:text-[84px] md:leading-[0.98]">Get found. Get paid. Grow.</h1>
          <p className="max-w-[560px] text-base leading-relaxed text-muted md:text-xl">Rink brings the tools your business runs on into one place: a page that shows off your work, short links that count every tap, and invoices your clients actually pay. Free to start.</p>
          <ClaimForm />
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-muted md:text-sm">
            {["Free forever plan", "No card needed", "Mobile money ready"].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-ok-soft text-ok"><Check size={11} strokeWidth={3} /></span>{t}</li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto h-[640px] w-full max-w-[600px] md:h-[700px]">
          <div className="absolute left-1/2 top-0 w-[300px] -translate-x-1/2 overflow-hidden rounded-[48px] border-[9px] border-ink bg-ink shadow-xl md:left-[280px] md:w-[320px] md:translate-x-0">
            <div className="h-[580px] overflow-hidden rounded-[39px] md:h-[650px]">
              <PublicPage page={sample} blocks={demoBlocks()} greeting="Hey TikTok fam, the new single is out" preview />
            </div>
          </div>
          <div className="absolute left-0 top-[90px] hidden items-center gap-3 rounded-[18px] bg-surface p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)] md:flex">
            <span className="grid h-[42px] w-[42px] place-items-center rounded-xl bg-accent-soft text-accent"><ArrowUpRight size={20} /></span>
            <div><p className="text-[15px] font-bold">1,284 taps this week</p><p className="text-xs text-muted">Up 32% · most from Accra and Lagos</p></div>
          </div>
          <div className="absolute left-0 top-[420px] hidden w-[250px] rounded-[18px] bg-surface p-4 shadow-[0_12px_32px_rgba(0,0,0,0.12)] md:block">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-accent"><Sparkles size={12} /> Smart rule</p>
            <p className="mt-2 text-[13px] font-medium leading-snug">When someone comes from TikTok, say hello and pin your new video.</p>
          </div>
          <div className="absolute bottom-6 right-0 flex items-center gap-2.5 rounded-[14px] bg-ink px-4 py-3 text-[13px] font-semibold text-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
            <span className="h-2 w-2 rounded-full bg-[#1ed760]" /> {BRAND.host}/l/ayo-tour <span className="text-accent">962 clicks</span>
          </div>
        </div>
      </section>


      {/* Every tool */}
      <section id="tools" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 pb-6 pt-10 md:px-20 md:pt-16">
        <div className="mx-auto max-w-[760px] text-center">
          <p className={tag}>One account. Every tool.</p>
          <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] md:text-[52px]">More than a link in bio</h2>
          <p className="mt-3 text-base leading-relaxed text-muted md:text-[19px]">Rink is growing into the toolkit that runs your business. Start with what you need today, and new tools join your account as they launch.</p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 md:mt-12 lg:grid-cols-4">
          {TOOLS.map(([Icon, name, desc, live, href]) => {
            const I = Icon as typeof Link2;
            const inner = (
              <>
                <div className="flex items-center justify-between">
                  <span className={cx("grid h-10 w-10 place-items-center rounded-xl", live ? "bg-accent-soft text-accent" : "bg-subtle text-muted")}><I size={20} /></span>
                  <span className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", live ? "bg-ok-soft text-ok" : "bg-subtle text-muted")}>{live ? "Live" : "Coming soon"}</span>
                </div>
                <p className="mt-4 font-display text-xl font-bold md:text-2xl">{name as string}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{desc as string}</p>
              </>
            );
            return href
              ? <Link key={name as string} href={href as string} className="flex flex-col rounded-[24px] border border-line bg-surface p-6 transition hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.06)]">{inner}</Link>
              : <div key={name as string} className="flex flex-col rounded-[24px] bg-[#EFEDE6] p-6">{inner}</div>;
          })}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 py-14 md:px-20 md:py-24">
        <Heading title="Live in three steps" sub="No designer, no developer. Most people are live in under two minutes." />
        <div className="mt-8 grid gap-4 md:mt-12 md:grid-cols-3 md:gap-5">
          {[
            ["1", "Claim your link", "Pick your name. We suggest free ones if yours is taken.",
              <div key="v" className="space-y-2.5">
                <div className="flex items-center rounded-xl border-2 border-accent bg-surface px-3.5 py-3 text-[13px]"><span className="text-muted">{BRAND.host}/</span><b className="font-semibold">ayorivers</b><span className="ml-auto flex items-center gap-1 text-xs font-bold text-ok"><Check size={13} /> Free</span></div>
                <div className="flex flex-wrap gap-1.5">{["ayo.rivers", "ayosings", "ayorivers_"].map((s) => <span key={s} className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium">{s}</span>)}</div>
              </div>],
            ["2", "Add your profiles", "Tap the apps you use and type your name. Real logos, right links.",
              <div key="v" className="space-y-2.5">
                <div className="flex gap-2">{["instagram", "tiktok", "youtube", "spotify", "whatsapp"].map((k) => <BrandTile key={k} k={k} size={40} radius={11} />)}</div>
                <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-[13px] font-semibold"><BrandTile k="tiktok" size={22} radius={6} /> @ayorivers</div>
              </div>],
            ["3", "Pick a look, share", "Choose a theme and layout, then put your link in every bio.",
              <div key="v" className="grid grid-cols-4 gap-2">
                {[["#FFF1E8", "#FF5A36"], ["#14130F", "#FFFFFF"], ["#E9F7EE", "#1F9D6B"], ["#EEF0FF", "#4F46E5"]].map(([bg, b]) => (
                  <div key={bg} className="flex h-24 flex-col gap-1.5 rounded-xl border border-line p-2" style={{ background: bg }}>{[0, 1, 2].map((i) => <i key={i} className="block h-2.5 rounded" style={{ background: b }} />)}</div>
                ))}
              </div>],
          ].map(([n, t, b, v]) => (
            <div key={n as string} className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface p-7">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-accent-soft font-display text-[19px] font-bold text-accent">{n}</span>
              <h3 className="font-display text-[26px] font-bold">{t}</h3>
              <p className="text-[15px] leading-relaxed text-muted">{b}</p>
              <div className="mt-auto rounded-[18px] bg-app p-4">{v}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-4 bg-[#efede6] py-14 md:py-24">
        <div className="mx-auto max-w-[1440px] px-5 md:px-20">
          <Heading title="A page that works as hard as you do" sub="Show your work, sell your services and see what brings people in. All from the link in your bio." />
          <div className="mt-8 grid gap-4 md:mt-12 md:gap-5 lg:grid-cols-3">
            <Card className="bg-surface lg:col-span-2">
              <p className={tag}>Edit right on your page</p>
              <h3 className="font-display text-[26px] font-bold leading-tight tracking-[-0.01em] md:text-[34px]">Tap a card. Change it. Done.</h3>
              <p className="max-w-[620px] text-[15px] leading-relaxed text-muted md:text-base">No forms and no guessing. Your page is the editor: tap any card to change its words, picture, size or style. Slip up? Undo is one tap away.</p>
              <div className="mt-2 flex gap-5 overflow-hidden rounded-[20px] bg-[#ECEAE3] p-4 md:h-[300px] md:p-[22px] md:pb-0">
                <div className="hidden w-[240px] shrink-0 flex-col gap-2.5 rounded-t-[24px] border-[6px] border-b-0 border-ink bg-[#FFF1E8] p-3.5 md:flex">
                  <span className="rounded-xl bg-surface px-3 py-2.5 text-xs font-semibold">Stream the new single</span>
                  <span className="flex w-fit gap-2.5 rounded-lg bg-ink px-2.5 py-1.5 text-white">{[ArrowUpRight, Copy, Eye, Trash2].map((I, i) => <I key={i} size={12} />)}</span>
                  <span className="rounded-xl bg-surface px-3 py-2.5 text-xs font-semibold outline outline-2 outline-accent">Book me for shows</span>
                  <span className="rounded-xl bg-surface px-3 py-2.5 text-xs font-semibold">Shop my merch</span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-[18px] bg-surface p-4 md:rounded-b-none">
                  <p className="text-[15px] font-bold">Book me for shows</p>
                  <div className="flex rounded-[10px] bg-subtle p-[3px] text-xs">{["Content", "Style", "Visibility"].map((s, i) => <span key={s} className={cx("flex-1 rounded-lg py-1.5 text-center", i === 0 ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>{s}</span>)}</div>
                  {[["Title", "Book me for shows"], ["Link", "wa.me/233201234567"]].map(([l, v]) => (
                    <div key={l}><p className="mb-1 text-[11px] font-semibold text-muted">{l}</p><p className="rounded-[10px] border border-line px-3 py-2 text-xs font-medium">{v}</p></div>
                  ))}
                  <p className="flex w-fit items-center gap-3 rounded-xl bg-ink px-3 py-2 text-xs font-medium text-white">“Shop my merch” deleted <span className="flex items-center gap-1 font-bold text-[#FFB4A3]"><Undo2 size={12} /> Undo</span></p>
                </div>
              </div>
            </Card>

            <Card className="bg-ink">
              <p className={tag}>Short links</p>
              <h3 className="font-display text-[26px] font-bold leading-tight text-white md:text-[30px]">Links that count every tap</h3>
              <p className="text-[15px] leading-relaxed text-[#A9A79E]">Every link gets a short link and a QR code. See where, when and on what phone people tapped.</p>
              <ul className="mt-1 space-y-2.5">
                {[["spotify", "new-single", "1,284"], ["youtube", "video", "962"], ["whatsapp", "book", "341"]].map(([k, s, n]) => (
                  <li key={s} className="flex items-center gap-2.5 rounded-[14px] bg-[#2a2926] px-3 py-2.5 text-xs">
                    <BrandTile k={k} size={26} radius={7} /><span className="min-w-0 flex-1 truncate font-medium text-white">{BRAND.host}/l/{s}</span><span className="text-[13px] font-bold text-accent">{n}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-auto text-xs text-[#A9A79E]">Paid plans add a password or an end date.</p>
            </Card>

            <Card>
              <p className={tag}>Insights</p>
              <h3 className="font-display text-[26px] font-bold leading-tight">Numbers in plain words</h3>
              <p className="rounded-2xl bg-accent-soft p-4 text-sm font-semibold leading-relaxed">In the last 7 days, 2,340 people opened your page and 812 tapped a link. Most came from TikTok.</p>
              <div className="mt-auto flex h-[70px] items-end gap-[7px]">{[30, 44, 36, 52, 40, 66, 58].map((h, i) => <span key={i} className={cx("flex-1 rounded-[5px]", i === 5 ? "bg-accent" : "bg-[#FFC9BB]")} style={{ height: h }} />)}</div>
            </Card>
            <Card className="bg-accent-soft">
              <p className={tag}>Smart page</p>
              <h3 className="font-display text-[26px] font-bold leading-tight">A page that reacts</h3>
              <p className="text-sm leading-relaxed text-[#5a4a45]">Show different things to different visitors. Greet TikTok fans, pin a link for Ghana, welcome people back.</p>
              <div className="mt-auto space-y-1.5 rounded-2xl bg-surface p-3.5 text-[13px] font-medium">
                <p>When someone <span className="rounded-md bg-ink px-1.5 py-0.5 text-xs font-semibold text-white">comes from TikTok</span></p>
                <p>then pin “Watch the video” to the top</p>
              </div>
            </Card>
            <Card>
              <p className={tag}>Where you share</p>
              <h3 className="font-display text-[26px] font-bold leading-tight">Know which bio works</h3>
              <p className="text-sm leading-relaxed text-muted">A different link for each place you post, so you can see which one brings people.</p>
              <div className="mt-auto space-y-3">
                {[["tiktok", "1,036", 100], ["instagram", "412", 40], ["youtube", "188", 18]].map(([k, n, w]) => (
                  <div key={k as string} className="flex items-center gap-2.5"><BrandTile k={k as string} size={24} radius={7} /><span className="h-2 flex-1 rounded-full bg-subtle"><i className="block h-full rounded-full bg-accent" style={{ width: `${w}%` }} /></span><span className="w-11 text-right text-xs font-bold">{n}</span></div>
                ))}
              </div>
            </Card>

            <Card>
              <p className={tag}>Video and music</p>
              <h3 className="font-display text-[22px] font-bold">Plays right on your page</h3>
              <p className="text-sm leading-relaxed text-muted">YouTube videos and Spotify songs play without leaving your page. Countdowns count down to your drop.</p>
            </Card>
            <Card className="bg-[#e4f6ea]">
              <p className="text-xs font-bold uppercase tracking-[0.06em] text-ok">Share</p>
              <h3 className="font-display text-[22px] font-bold">WhatsApp first</h3>
              <p className="text-sm leading-relaxed text-[#3e5a48]">Share your page to WhatsApp, X or Facebook in a tap, or print the QR code on a flyer.</p>
              <div className="flex gap-2">{["whatsapp", "x", "facebook"].map((k) => <BrandTile key={k} k={k} size={32} radius={9} />)}</div>
            </Card>
            <Card>
              <p className={tag}>Safe</p>
              <h3 className="font-display text-[22px] font-bold">Safe for your fans</h3>
              <p className="text-sm leading-relaxed text-muted">We check every link and block scams, so a short link from Rink is one people can trust.</p>
            </Card>
          </div>
        </div>
      </section>

      {/* Invoices */}
      <section id="invoices" className="mx-auto grid max-w-[1440px] scroll-mt-4 grid-cols-[minmax(0,1fr)] items-center gap-10 px-5 py-14 md:px-20 md:py-24 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col items-start gap-5">
          <span className={tag}>Invoices</span>
          <h2 className="font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] md:text-[52px]">Invoices that look as good as your work.</h2>
          <p className="max-w-[560px] text-base leading-relaxed text-muted md:text-[19px]">Design branded invoices in minutes, see where every one stands, and nudge clients who forget. Get paid sooner, without the awkward chasing.</p>
          <ul className="space-y-3 text-[15px] font-medium">
            {["Your brand, not a template: your logo, colours and every way you get paid", "Track each one from sent to opened to paid, with a running total of what you are owed", "Friendly reminders in one tap. Clients open it like any link, no app or account"].map((t) => (
              <li key={t} className="flex items-start gap-2.5"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ok-soft text-ok"><Check size={12} strokeWidth={3} /></span>{t}</li>
            ))}
          </ul>
          <LinkButton href="/signup" kind="accent" className="mt-1">Create your first invoice</LinkButton>
        </div>
        <div className="relative mx-auto w-full max-w-[460px]">
          <div className="rounded-[28px] border border-line bg-surface p-6 shadow-[0_24px_60px_rgba(0,0,0,0.10)] md:p-8">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-accent font-bold text-white">A</span>
              <div className="min-w-0 flex-1"><p className="font-semibold">Ayo Rivers</p><p className="text-xs text-muted">Photographer · Accra</p></div>
              <span className="text-xs font-bold tracking-[0.08em] text-muted">INVOICE</span>
            </div>
            <p className="mt-6 text-xs text-muted">Billed to</p>
            <p className="font-semibold">Serwaa Events</p>
            <div className="mt-5 space-y-2.5 border-y border-line py-4 text-sm">
              {[["Birthday shoot · full day", "GH₵500"], ["Edited photos × 20", "GH₵200"], ["Printed album", "GH₵200"]].map(([a, b]) => (
                <p key={a} className="flex justify-between gap-4"><span className="text-muted">{a}</span><span className="font-semibold">{b}</span></p>
              ))}
            </div>
            <p className="mt-4 flex items-baseline justify-between"><span className="font-semibold">Total</span><span className="font-display text-3xl font-bold">GH₵900</span></p>
            <div className="mt-5 rounded-2xl bg-app p-3.5 text-sm">
              <p className="text-xs font-semibold text-muted">How to pay</p>
              <p className="mt-1 font-semibold">MTN Mobile Money · 024 123 4567</p>
            </div>
          </div>
          <div className="absolute -right-2 -top-4 rotate-6 rounded-xl border-2 border-ok bg-surface px-3 py-1.5 font-display text-lg font-bold text-ok md:-right-6">PAID</div>
          <div className="absolute -bottom-5 left-4 flex items-center gap-2.5 rounded-[14px] bg-ink px-4 py-3 text-[13px] font-semibold text-white shadow-[0_12px_32px_rgba(0,0,0,0.15)]">
            <Eye size={16} className="text-accent" /> Serwaa opened it · 2 min ago
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 pb-6 pt-14 md:px-20 md:pt-24">
        <Heading title="Simple prices. Start free." sub="Your page, short links and invoices are free to start. Upgrade when your business grows." />
        <div className="mt-8"><BillingPlans mode="public" currency={currency} /></div>
        <p className="mx-auto mt-5 max-w-xl text-center text-sm text-muted">Prices show in your local currency: GH₵ in Ghana, ₦ in Nigeria, US$ everywhere else. Paid plans are coming soon; until then everything is free.</p>
      </section>

      {/* Compare */}
      <section className="mx-auto max-w-[1440px] px-5 py-12 md:px-20 md:py-20">
        <h2 className="mb-6 text-center font-display text-[30px] font-bold md:mb-8 md:text-[40px]">Compare plans</h2>
        <div className="overflow-hidden rounded-[22px] border border-line bg-surface">
          <table className="w-full table-fixed text-xs md:text-sm">
            <thead>
              <tr className="bg-subtle text-muted"><th className="w-[30%] px-3 py-3.5 md:w-[34%] md:px-6" />{["Free", "Starter", "Pro", "Studio"].map((n) => <th key={n} className="px-1 py-3.5 text-center font-semibold">{n}</th>)}</tr>
            </thead>
            {COMPARE.map(([g, rows]) => (
              <tbody key={g}>
                <tr className="bg-[#FAF9F6]"><td colSpan={5} className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-accent md:px-6 md:text-xs">{g}</td></tr>
                {rows.map(([label, ...vals]) => (
                  <tr key={label} className="border-t border-line">
                    <td className="px-3 py-3.5 font-medium md:px-6 md:py-4">{label}</td>
                    {vals.map((v, i) => <td key={i} className={cx("px-1 py-3.5 text-center font-semibold md:py-4", v === "—" && "text-[#B5B3AA]")}>
                      {v === "✓" ? <Check size={16} className="mx-auto" /> : v === "Unlimited" ? <><span className="md:hidden">No limit</span><span className="hidden md:inline">Unlimited</span></> : v}
                    </td>)}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      {/* Questions */}
      <section id="faq" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 pb-14 md:px-20 md:pb-24">
        <h2 className="mb-6 text-center font-display text-[30px] font-bold md:mb-8 md:text-[40px]">Questions</h2>
        <div className="grid items-start gap-3 md:grid-cols-2 md:gap-4">
          {[0, 1].map((col) => (
            <div key={col} className="space-y-3">
              {FAQ.filter((_, i) => i % 2 === col).map(([q, a], i) => (
                <details key={q} open={col === 0 && i === 0} className="group rounded-[18px] border border-line bg-surface px-5 py-4 md:px-6">
                  <summary className="flex cursor-pointer list-none items-center gap-3 text-[15px] font-semibold md:text-base [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">{q}</span><Plus size={18} className="text-muted group-open:hidden" /><Minus size={18} className="hidden text-muted group-open:block" />
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* Final call */}
      <section className="mx-auto max-w-[1440px] px-5 pb-6 md:px-20 md:pb-10">
        <div className="flex flex-col items-center gap-4 rounded-[28px] bg-accent px-5 py-10 text-center md:rounded-[36px] md:p-16">
          <h2 className="font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] text-white md:text-[56px]">Your business, one link away</h2>
          <p className="max-w-xl text-base text-accent-soft md:text-[19px]">Claim your name, then set up your page, links and invoices in minutes. Free, no card.</p>
          <ClaimForm dark className="mt-2 border-0" />
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
