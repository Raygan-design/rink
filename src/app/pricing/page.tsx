import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BillingPlans } from "@/components/settings/BillingPlans";
import { LinkButton } from "@/components/ui";
import { SUPPORT_EMAIL } from "@/components/legal/LegalPage";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Pricing", description: "Simple prices in Ghana cedis. Start free, upgrade when you grow." };

const FAQ = [
  ["Is it really free?", "Yes. The Free plan has unlimited links, every layout, the Playground, short links with click tracking and a QR code. No card needed."],
  ["When do paid plans start?", "Paid plans are coming soon. Until then everything is free. We'll tell you before anything changes."],
  ["How will I pay?", "Mobile money, card or bank transfer, in cedis. Every paid plan starts with a 7-day free trial and you can cancel any time."],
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

export default function Pricing() {
  return (
    <main>
      <header className="mx-auto flex max-w-[1440px] items-center gap-6 px-5 py-4 md:px-20 md:py-6">
        <Logo />
        <nav className="ml-auto flex items-center gap-4 md:gap-6">
          <Link href="/login" className="hidden text-[15px] font-semibold md:block">Log in</Link>
          <LinkButton href="/signup" kind="accent"><span className="md:hidden">Start free</span><span className="hidden md:inline">Create your page</span></LinkButton>
        </nav>
      </header>

      <section className="mx-auto flex max-w-[1440px] flex-col items-center gap-4 px-5 pb-6 pt-6 text-center md:px-20 md:pb-8 md:pt-12">
        <span className="rounded-full bg-accent-soft px-3.5 py-1.5 text-[13px] font-semibold text-[#c2371a]">Prices in Ghana cedis</span>
        <h1 className="font-display text-[40px] font-bold leading-[1.1] md:text-[64px] md:leading-[1.03]">Simple prices. Start free.</h1>
        <p className="max-w-[620px] text-base leading-relaxed text-muted md:text-[19px]">Everything you need to share your links, count the clicks and make your page your own. Upgrade only when you grow.</p>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 pb-4 pt-4 md:px-20"><BillingPlans mode="public" /></section>
      <p className="mx-auto max-w-xl px-5 pb-16 pt-2 text-center text-sm text-muted md:pb-20">Paid plans are coming soon. Until then everything is free, and we will tell you before anything changes.</p>

      <section className="mx-auto max-w-[1440px] px-5 pb-16 md:px-20 md:pb-20">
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

      <section className="mx-auto max-w-[760px] px-5 pb-16 md:pb-24">
        <h2 className="mb-6 text-center font-display text-[30px] font-bold md:mb-8 md:text-[40px]">Questions</h2>
        <div className="divide-y divide-line rounded-[20px] border border-line bg-surface">
          {FAQ.map(([q, a]) => (
            <div key={q} className="px-6 py-5"><h3 className="text-[15px] font-semibold">{q}</h3><p className="mt-1.5 text-sm leading-relaxed text-muted">{a}</p></div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 pb-6 md:px-20 md:pb-10">
        <div className="flex flex-col items-center gap-5 rounded-[28px] bg-accent px-6 py-10 text-center md:rounded-[36px] md:p-14">
          <h2 className="font-display text-[32px] font-bold leading-[1.1] text-white md:text-5xl">Start free. Upgrade when you grow.</h2>
          <LinkButton href="/signup" kind="ghost" className="!border-0 !px-6 !py-4 !text-base !text-accent">Create your page, free</LinkButton>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-8 md:flex-row md:items-center md:px-20 md:py-12">
        <p className="text-[13px] text-muted">© {new Date().getFullYear()} Rink · {BRAND.host}</p>
        <nav className="flex gap-5 text-sm font-medium text-muted md:ml-auto md:gap-6">
          <Link href="/pricing" className="hover:text-ink">Pricing</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-ink">Support</a>
        </nav>
      </footer>
    </main>
  );
}
