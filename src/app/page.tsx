import { headers } from "next/headers";
import Link from "next/link";
import { ArrowUpRight, Check, Minus, Plus, ReceiptText } from "lucide-react";
import { PublicPage } from "@/components/public/PublicPage";
import { BrandTile } from "@/components/BrandIcon";
import { ClaimForm } from "@/components/landing/ClaimForm";
import { InvoiceFeatures } from "@/components/landing/InvoiceFeatures";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { BRAND } from "@/lib/brand";
import { currencyForCountry, parseCurrency } from "@/lib/currency";
import { demoBlocks, demoPage } from "@/lib/demo";
import { BillingPlans } from "@/components/settings/BillingPlans";
import { cx } from "@/lib/utils";

const FAQ: [string, string][] = [
  ["Is it really free?", "Yes. The Free plan has your page, unlimited links, themes, invoices, short links with click tracking and a QR code. No card needed."],
  ["When do paid plans start?", "Soon. Until then everything is free, and we will tell you before anything changes."],
  ["How will I pay?", "Mobile money, card or bank transfer, in your own currency. Cancel any time."],
  ["What is a tracked click?", "Each time someone taps one of your short links we count it, with where, when and on what phone. Visits to your page itself are not counted."],
  ["What if I go over my clicks?", "Your links keep working. We email you first, and you can upgrade in one tap."],
  ["Can my clients pay me through Rink?", "Not through Rink itself. Each invoice shows how to pay you, like mobile money, bank or a payment link, and your client pays you directly. You mark it paid when the money lands, so your records stay straight."],
  ["Can I use my own domain?", `It is coming to Pro. For now every page lives at ${BRAND.host}/yourname.`],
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
          <h1 className="font-display text-[38px] font-bold leading-[1.04] tracking-[-0.02em] md:text-[56px] md:leading-[1.04]">One link for everything you do.</h1>
          <p className="max-w-[560px] text-base leading-relaxed text-muted md:text-xl">Put your links, work, socials and bookings on one page that looks like you. Then create, send and track invoices for your clients from the same app.</p>
          <ClaimForm />
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-muted md:text-sm">
            {["Free forever plan", "No card needed", "Set up in 2 minutes"].map((t) => (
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
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-accent"><ReceiptText size={12} /> Invoice · INV-0012</p>
            <p className="mt-2 text-[13px] font-medium leading-snug">Opened by Kwame Studios, 2 min ago. GH₵1,800 · due in 6 days.</p>
          </div>
          <div className="absolute bottom-6 right-0 flex items-center gap-2.5 rounded-[14px] bg-ink px-4 py-3 text-[13px] font-semibold text-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
            <span className="h-2 w-2 rounded-full bg-[#1ed760]" /> {BRAND.host}/l/ayo-tour <span className="text-accent">962 clicks</span>
          </div>
        </div>
      </section>


      {/* How it works */}
      <section id="how" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 py-14 md:px-20 md:py-24">
        <Heading title="Set up in two minutes" sub="No designer, no developer. Claim your name, add your links, and you’re live." />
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

      {/* Invoices */}
      <InvoiceFeatures />

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 pb-6 pt-14 md:px-20 md:pt-24">
        <Heading title="Simple prices. Start free." sub="Your page, links and invoices are free to start. Upgrade when you need more." />
        <div className="mt-8"><BillingPlans mode="public" currency={currency} /></div>
        <p className="mx-auto mt-5 max-w-xl text-center text-sm text-muted">Prices show in your local currency: GH₵ in Ghana, ₦ in Nigeria, US$ everywhere else. Paid plans are coming soon; until then everything is free.</p>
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
          <h2 className="font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] text-white md:text-[56px]">Claim your name before someone else does</h2>
          <p className="max-w-xl text-base text-accent-soft md:text-[19px]">Your link in bio and invoices, free to start. No card needed.</p>
          <ClaimForm dark className="mt-2 border-0" />
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
