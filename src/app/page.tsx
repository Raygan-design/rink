import { headers } from "next/headers";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicPage } from "@/components/public/PublicPage";
import { Logo } from "@/components/Logo";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { CURRENCIES, CURRENCY_LIST, currencyForCountry, parseCurrency } from "@/lib/currency";
import { demoBlocks, demoPage } from "@/lib/demo";
import { BillingPlans } from "@/components/settings/BillingPlans";
import { cx } from "@/lib/utils";

const STEPS = [
  { n: "1", title: "Pick a look", body: "Choose a list, bento or featured layout, then set colours, fonts and shapes in a tap." },
  { n: "2", title: "Add your links", body: "Pick a platform, type your handle, done. Every link also gets a short link that counts clicks." },
  { n: "3", title: "Share and watch", body: "Put one link in your Instagram, TikTok and YouTube bios and see which one brings people." },
];

const FAQ = [
  ["Is it really free?", "Yes. The Free plan has unlimited links, every layout, short links with click tracking and a QR code. No card needed."],
  ["When do paid plans start?", "Paid plans are coming soon. Until then everything is free. We'll tell you before anything changes."],
  ["How will I pay?", "Mobile money, card or bank transfer, in your local currency. Every paid plan starts with a 7-day free trial and you can cancel any time."],
  ["What are tracked clicks?", "Each time someone taps one of your short links, we count it and record where, when and on what device. Visits to your page itself are not counted."],
  ["What happens if I go over my clicks?", "Your links keep working. We'll email you before anything changes and you can upgrade in one tap."],
  ["Can I cancel?", "Any time, in two taps. Your page stays up on the Free plan."],
];

const COMPARE: string[][] = [
  ["Tracked clicks / month", "1,000", "10,000", "100,000", "Unlimited"],
  ["Bio links", "3", "10", "Unlimited", "Unlimited"],
  ["Smart page rules", "1", "3", "Unlimited", "Unlimited"],
  ["Analytics history", "7 days", "30 days", "12 months", "All time"],
  ["Pages", "1", "1", "1", "5"],
];

const SHORT_LINKS: [string, string][] = [
  [`${BRAND.host}/l/ayo-tour`, "1,284"],
  [`${BRAND.host}/l/new-single`, "962"],
  [`${BRAND.host}/l/book`, "341"],
];

function Heading({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className="font-display text-[32px] font-bold leading-[1.1] md:text-5xl">{title}</h2>
      {sub && <p className="mt-3 text-base text-muted md:text-lg">{sub}</p>}
    </div>
  );
}

export default async function Landing({ searchParams }: { searchParams: Promise<{ cur?: string }> }) {
  // prices follow the visitor's country unless they pick a currency
  const currency = parseCurrency((await searchParams).cur) ?? currencyForCountry((await headers()).get("x-vercel-ip-country"));
  return (
    <main>
      <header className="mx-auto flex max-w-[1440px] items-center gap-6 px-5 py-4 md:px-20 md:py-6">
        <Logo />
        <nav className="ml-auto flex items-center gap-5 md:gap-8">
          <Link href="#features" className="hidden text-[15px] font-medium text-muted hover:text-ink md:block">Features</Link>
          <Link href="#pricing" className="hidden text-[15px] font-medium text-muted hover:text-ink md:block">Pricing</Link>
          <Link href="/demo/bento" className="hidden text-[15px] font-medium text-muted hover:text-ink md:block">Demo</Link>
          <Link href="/login" className="hidden text-[15px] font-semibold md:block">Log in</Link>
          <LinkButton href="/signup" kind="accent"><span className="md:hidden">Start free</span><span className="hidden md:inline">Create your page</span></LinkButton>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-[1440px] items-center gap-10 px-5 pb-16 pt-6 md:grid-cols-2 md:gap-12 md:px-20 md:pb-24 md:pt-14">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3.5 py-1.5 text-xs font-semibold text-[#c2371a] md:text-[13px]">
            <span className="h-2 w-2 rounded-full bg-accent" /> Made for creators and small businesses in Africa
          </span>
          <h1 className="font-display mt-5 text-[48px] font-bold leading-[1.02] md:mt-7 md:text-[80px] md:leading-[1]">Your link in bio, made yours.</h1>
          <p className="mt-5 max-w-[520px] text-[17px] leading-relaxed text-muted md:mt-7 md:text-xl">
            One link for everything you share. Short links that count clicks and a page you can really make your own, live in two minutes.
          </p>
          <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row">
            <LinkButton href="/signup" kind="accent" className="!px-6 !py-4 !text-base">Create your page, free</LinkButton>
            <LinkButton href="/demo/bento" kind="ghost" className="!px-6 !py-4 !text-base">See a live demo</LinkButton>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-muted md:text-sm">
            {["Free to start", "No card needed", "Prices in your currency"].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" />{t}</li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto h-[600px] w-full max-w-[560px]">
          <div className="absolute left-1/2 top-0 w-[300px] -translate-x-1/2 overflow-hidden rounded-[44px] border-[8px] border-ink bg-ink md:left-auto md:right-0 md:translate-x-0">
            <div className="h-[584px] overflow-hidden rounded-[36px]">
              <PublicPage page={demoPage("bento")} blocks={demoBlocks()} preview />
            </div>
          </div>
          <div className="absolute left-0 top-[300px] hidden items-center gap-3 rounded-[18px] bg-surface p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)] md:flex">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent"><ArrowUpRight size={18} /></span>
            <div>
              <p className="text-sm font-semibold">1,284 clicks today</p>
              <p className="text-xs text-muted">Most from Accra, Lagos, Nairobi</p>
            </div>
          </div>
          <div className="absolute bottom-[60px] right-0 hidden items-center gap-2 rounded-[14px] bg-ink px-4 py-3 text-[13px] font-semibold text-white shadow-[0_12px_32px_rgba(0,0,0,0.12)] md:flex">
            <span className="h-2 w-2 rounded-full bg-[#1ed760]" /> {BRAND.host}/l/ayo
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-20 md:py-24">
        <Heading title="Live in three steps" sub="No design skills, no developer, no stress." />
        <div className="mt-8 grid gap-4 md:mt-12 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-3xl border border-line bg-surface p-7">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-accent-soft font-display text-xl font-bold text-accent">{s.n}</span>
              <h3 className="font-display mt-4 text-2xl font-bold">{s.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-[#efede6] py-14 md:py-24">
        <div className="mx-auto max-w-[1440px] px-5 md:px-20">
          <Heading title="Everything one link should do" sub="A page that looks like you, short links that count, and tools that help you grow." />
          <div className="mt-8 grid gap-4 md:mt-12 md:grid-cols-3">
            <div className="rounded-[28px] bg-surface p-8 md:col-span-2">
              <h3 className="font-display text-[26px] font-bold leading-tight md:text-[32px]">A page that looks like you</h3>
              <p className="mt-4 max-w-md text-base leading-relaxed text-muted">Bento tiles, a simple list, or one big highlight. Change colours, fonts and shapes whenever you like.</p>
              <div className="mt-6 grid grid-cols-4 gap-3">
                {[["bg-accent-soft", "Bento"], ["bg-[#1ed760]", "Listen"], ["bg-ink text-white", "Watch"], ["bg-[#25d366]", "Chat"]].map(([c, l]) => (
                  <div key={l} className={cx("flex h-[120px] items-end rounded-[18px] p-2.5 text-xs font-semibold md:h-[150px] md:p-3.5 md:text-sm", c)}>{l}</div>
                ))}
              </div>
            </div>
            <div className="rounded-[28px] bg-ink p-8 text-white">
              <h3 className="font-display text-[26px] font-bold leading-tight md:text-[28px]">Short links that count</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#a9a79e]">Every link gets a short link. See clicks, countries, devices and the exact time.</p>
              <ul className="mt-5 space-y-2.5">
                {SHORT_LINKS.map(([u, n]) => (
                  <li key={u} className="flex items-center justify-between gap-2 rounded-xl bg-[#2a2926] px-3.5 py-3 text-[13px]">
                    <span className="truncate font-medium">{u}</span><span className="font-semibold text-accent">{n}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[28px] bg-accent-soft p-7">
              <h3 className="font-display text-2xl font-bold">A page that reacts</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#5a4a45]">Greet visitors from TikTok, pin a link for one country, or welcome people back.</p>
              <div className="mt-5 rounded-[14px] bg-surface p-3.5 text-[13px]">
                <p className="font-semibold text-accent">IF source is TikTok</p>
                <p className="font-medium">THEN pin “Watch the video”</p>
              </div>
            </div>
            <div className="rounded-[28px] bg-surface p-7">
              <h3 className="font-display text-2xl font-bold leading-tight">Know which bio link works</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">A different link for Instagram, TikTok and YouTube. See which one brings people.</p>
              <div className="mt-5 flex h-[70px] items-end gap-2.5">
                {[["h-7", "bg-accent-soft"], ["h-[46px]", "bg-accent-soft"], ["h-[34px]", "bg-accent-soft"], ["h-[66px]", "bg-accent"]].map(([h, c], i) => (
                  <span key={i} className={cx("flex-1 rounded-md", h, c)} />
                ))}
              </div>
            </div>
            <div className="rounded-[28px] bg-[#e4f6ea] p-7">
              <h3 className="font-display text-2xl font-bold leading-tight">A QR code for every link</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#3e5a48]">Print it, post it or put it on a flyer. People scan it and land on your link.</p>
              <div className="mt-5 flex items-center gap-3.5">
                <span className="grid h-16 w-16 place-items-center rounded-xl bg-ink text-sm font-semibold text-white">QR</span>
                <span className="text-[13px] text-[#3e5a48]">{BRAND.host}/l/ayo-tour</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing, compare and questions */}
      <section id="pricing" className="mx-auto flex max-w-[1440px] scroll-mt-4 flex-col items-center gap-4 px-5 pb-6 pt-14 text-center md:px-20 md:pb-8 md:pt-24">
        <h2 className="font-display text-[32px] font-bold leading-[1.1] md:text-5xl">Simple prices. Start free.</h2>
        <p className="max-w-[620px] text-base leading-relaxed text-muted md:text-[19px]">Everything you need to share your links, count the clicks and make your page your own. Upgrade only when you grow.</p>
      </section>
      <section className="mx-auto max-w-[1440px] px-5 pt-4 md:px-20"><BillingPlans mode="public" currency={currency} /></section>
      <div className="mx-auto flex flex-wrap items-center justify-center gap-2 px-5 pb-3 pt-1" role="group" aria-label="Currency">
        {CURRENCY_LIST.map((c) => (
          <Link key={c} href={`/?cur=${c}#pricing`} scroll={false} aria-current={c === currency}
            className={cx("rounded-full px-3.5 py-1.5 text-[13px] font-semibold", c === currency ? "bg-ink text-white" : "border border-line bg-surface text-ink hover:bg-subtle")}>
            {CURRENCIES[c].symbol} {CURRENCIES[c].where}
          </Link>
        ))}
      </div>
      <p className="mx-auto max-w-xl px-5 pb-14 pt-2 text-center text-sm text-muted md:pb-20">We pick the currency for your country, and you can change it above. Paid plans are coming soon. Until then everything is free, and we will tell you before anything changes.</p>

      <section className="mx-auto max-w-[1440px] px-5 pb-14 md:px-20 md:pb-20">
        <h2 className="mb-6 text-center font-display text-[30px] font-bold md:mb-8 md:text-[40px]">Compare plans</h2>
        <div className="overflow-x-auto rounded-[20px] border border-line bg-surface">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="bg-subtle text-[13px] text-muted">
                <th className="px-5 py-3.5 text-left font-semibold" />
                {["Free", "Starter", "Pro", "Studio"].map((n) => <th key={n} className="px-3 py-3.5 text-center font-semibold">{n}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {COMPARE.map(([label, ...vals]) => (
                <tr key={label}>
                  <td className="px-5 py-4 font-medium">{label}</td>
                  {vals.map((v, i) => <td key={i} className="px-3 py-4 text-center font-semibold">{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-[760px] scroll-mt-4 px-5 pb-14 md:pb-24">
        <h2 className="mb-6 text-center font-display text-[30px] font-bold md:mb-8 md:text-[40px]">Questions</h2>
        <div className="divide-y divide-line rounded-[20px] border border-line bg-surface">
          {FAQ.map(([q, a]) => (
            <div key={q} className="px-6 py-5"><h3 className="text-[15px] font-semibold">{q}</h3><p className="mt-1.5 text-sm leading-relaxed text-muted">{a}</p></div>
          ))}
        </div>
      </section>

      {/* Final call */}
      <section className="mx-auto max-w-[1440px] px-5 pb-6 md:px-20 md:pb-10">
        <div className="flex flex-col items-center rounded-[28px] bg-accent px-6 py-10 text-center md:rounded-[36px] md:p-16">
          <h2 className="font-display text-[34px] font-bold leading-[1.1] text-white md:text-[56px]">Your page is two minutes away</h2>
          <p className="mt-4 max-w-xl text-base text-accent-soft md:text-[19px]">Free to start. No card. Made for creators and small businesses in Africa.</p>
          <LinkButton href="/signup" kind="ghost" className="mt-7 !border-0 !px-6 !py-4 !text-base !text-accent">Create your page, free</LinkButton>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:px-20 md:py-14">
        <div>
          <Logo />
          <p className="mt-2 text-[13px] text-muted">© {new Date().getFullYear()} Rink · {BRAND.host}</p>
        </div>
        <nav className="flex gap-5 text-sm font-medium text-muted md:ml-auto md:gap-7">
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
