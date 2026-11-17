import { headers } from "next/headers";
import Link from "next/link";
import { ArrowUpRight, Check, Copy, Eye, Menu, Minus, Plus, Sparkles, Trash2, Undo2 } from "lucide-react";
import { PublicPage } from "@/components/public/PublicPage";
import { BrandTile } from "@/components/BrandIcon";
import { Logo } from "@/components/Logo";
import { ClaimForm } from "@/components/landing/ClaimForm";
import { Shortener } from "@/components/landing/Shortener";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { currencyForCountry, parseCurrency } from "@/lib/currency";
import { demoBlocks, demoPage } from "@/lib/demo";
import { BillingPlans } from "@/components/settings/BillingPlans";
import { cx } from "@/lib/utils";

const FAQ: [string, string][] = [
  ["Is it really free?", "Yes. The Free plan has unlimited links, every layout, short links with click tracking and a QR code. No card needed."],
  ["When do paid plans start?", "Soon. Until then everything is free, and we will tell you before anything changes."],
  ["How will I pay?", "Mobile money, card or bank transfer, in your own currency. Cancel any time."],
  ["What is a tracked click?", "Each time someone taps one of your short links we count it, with where, when and on what phone. Visits to your page itself are not counted."],
  ["What if I go over my clicks?", "Your links keep working. We email you first, and you can upgrade in one tap."],
  ["Can I use my own domain?", `It is coming to Pro. For now every page lives at ${BRAND.host}/yourname.`],
];

const COMPARE: [string, string[][]][] = [
  ["Your page", [["Links and cards", "Unlimited", "Unlimited", "Unlimited", "Unlimited"], ["Layouts, themes and fonts", "✓", "✓", "✓", "✓"], ["Pages", "1", "1", "1", "5"]]],
  ["Short links", [["Tracked clicks a month", "1,000", "10,000", "100,000", "Unlimited"], ["QR code for every link", "✓", "✓", "✓", "✓"], ["Password and end date", "—", "✓", "✓", "✓"]]],
  ["Insights and Smart", [["Insights history", "7 days", "30 days", "12 months", "All time"], ["Bio links (where you share)", "3", "10", "Unlimited", "Unlimited"], ["Smart page rules", "1", "3", "Unlimited", "Unlimited"]]],
];

const tag = "text-xs font-bold uppercase tracking-[0.06em] text-accent";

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
  const sample = demoPage("bento");

  return (
    <main className="overflow-x-clip">
      <header className="mx-auto flex max-w-[1440px] items-center gap-4 px-5 py-4 md:gap-8 md:px-20 md:py-6">
        <Logo />
        <nav className="ml-auto flex items-center gap-4 md:gap-8">
          {[["#features", "Features"], ["#how", "How it works"], ["#pricing", "Pricing"], ["#faq", "Questions"]].map(([h, l]) => (
            <Link key={h} href={h} className="hidden text-[15px] font-medium text-muted hover:text-ink lg:block">{l}</Link>
          ))}
          <Link href="/login" className="text-sm font-semibold md:text-[15px]">Log in</Link>
          <LinkButton href="/signup" kind="accent"><span className="md:hidden">Start free</span><span className="hidden md:inline">Create your page</span></LinkButton>
          <details className="relative lg:hidden">
            <summary className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-lg hover:bg-subtle [&::-webkit-details-marker]:hidden" aria-label="Menu"><Menu size={20} /></summary>
            <div className="absolute right-0 top-11 z-30 w-48 rounded-2xl border border-line bg-surface p-2 shadow-xl">
              {[["#features", "Features"], ["#how", "How it works"], ["#pricing", "Pricing"], ["#faq", "Questions"]].map(([h, l]) => (
                <a key={h} href={h} className="block rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-subtle">{l}</a>
              ))}
            </div>
          </details>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-[1440px] items-center gap-10 px-5 pb-12 pt-4 md:px-20 md:pb-16 md:pt-10 lg:grid-cols-[1fr_600px]">
        <div className="flex flex-col items-start gap-5 md:gap-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3.5 py-1.5 text-xs font-semibold text-[#C2371A] md:text-[13px]">
            <span className="h-2 w-2 rounded-full bg-accent" /> Made for creators and small businesses in Africa
          </span>
          <h1 className="font-display text-[46px] font-bold leading-none tracking-[-0.02em] md:text-[84px] md:leading-[0.98]">One link for everything you do.</h1>
          <p className="max-w-[560px] text-base leading-relaxed text-muted md:text-xl">A page that looks like you, short links that count every tap, and insights in plain words. Live in two minutes, free.</p>
          <ClaimForm />
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-muted md:text-sm">
            {["Free forever plan", "No card needed", "Prices in your currency"].map((t) => (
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

      {/* Free short link — no account */}
      <section className="bg-ink py-14 md:py-20">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center gap-5 px-5 text-center md:px-20 md:gap-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#24231F] px-3.5 py-1.5 text-[13px] font-semibold text-[#A9A79E]">
            <span className="h-[7px] w-[7px] rounded-full bg-ok" /> No account needed
          </span>
          <h2 className="font-display text-[32px] font-bold leading-[1.08] tracking-[-0.02em] text-white md:text-[46px]">Just need a quick short link?</h2>
          <p className="max-w-[660px] text-base leading-relaxed text-[#A9A79E] md:text-[18px]">
            Paste any link and get a short {BRAND.host} link in one tap. Nothing to set up. Make a free account only if you want to see the clicks.
          </p>
          <Shortener />
          <p className="max-w-[620px] text-[13px] text-[#A9A79E]">Free short links keep working. We check every link and block scams.</p>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 py-14 md:px-20 md:py-24">
        <Heading title="Live in three steps" sub="No design skills, no developer. Most people are done before their tea gets cold." />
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
          <Heading title="Everything one link should do" sub="A page that looks like you, links that count, and tools that help you grow. All in one place." />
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

      {/* Made for Africa */}
      <section className="bg-accent-soft py-14 md:py-20">
        <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-5 md:px-20 lg:grid-cols-[1fr_420px]">
          <div className="flex flex-col items-start gap-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-[13px] font-semibold text-[#C2371A]">Built in Africa, for Africa</span>
            <h2 className="font-display text-[32px] font-bold leading-[1.08] tracking-[-0.02em] md:text-[44px]">Made for African creators and businesses.</h2>
            <p className="max-w-[560px] text-base leading-relaxed text-[#5a4a45] md:text-[18px]">
              Prices in your own money, WhatsApp-first sharing, and pages that open fast on mobile data. We are starting with your link in bio — invoicing and social connections are on the way.
            </p>
            <ul className="flex flex-wrap gap-2">
              {["Prices in GH₵, ₦ or US$", "WhatsApp-first", "Light on data", "Invoicing — soon", "Social connections — soon"].map((s) => (
                <li key={s} className="rounded-full bg-surface px-3.5 py-2 text-[13px] font-semibold">{s}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col items-center gap-4 rounded-[28px] bg-ink p-8 text-center">
            <p className="text-[32px] leading-none">🇬🇭 🇳🇬 🇰🇪 🇿🇦</p>
            <p className="text-[17px] font-semibold leading-snug text-white">Creators from Accra to Lagos to Nairobi share with Rink.</p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 pb-6 pt-14 md:px-20 md:pt-24">
        <Heading title="Simple prices. Start free." sub="Everything you need to share your links and count the clicks is free. Upgrade only when you grow." />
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
          <h2 className="font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] text-white md:text-[56px]">Your page is two minutes away</h2>
          <p className="max-w-xl text-base text-accent-soft md:text-[19px]">Claim your name before someone else does. Free, no card.</p>
          <ClaimForm dark className="mt-2 border-0" />
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:px-20 md:py-12">
        <div>
          <Logo />
          <p className="mt-2 text-[13px] text-muted">© {new Date().getFullYear()} Rink · {BRAND.host}</p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-muted md:ml-auto md:gap-7">
          <Link href="#pricing" className="hover:text-ink">Pricing</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/report" className="hover:text-ink">Report a link</Link>
          <a href={`mailto:support@${BRAND.host}`} className="hover:text-ink">Support</a>
        </nav>
      </footer>
    </main>
  );
}
