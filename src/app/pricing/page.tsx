import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BillingPlans } from "@/components/settings/BillingPlans";
import { LinkButton } from "@/components/ui";

export const metadata: Metadata = { title: "Pricing", description: "Simple prices in Ghana cedis. Start free, upgrade when you grow." };

const FAQ = [
  ["Is it really free?", "Yes. The Free plan has unlimited links, every layout, the Playground, short links with click tracking and a QR code. No card needed."],
  ["When do paid plans start?", "Paid plans are coming soon. Until then everything is free. We'll tell you before anything changes."],
  ["How will I pay?", "Mobile money, card or bank transfer, in cedis. Every paid plan starts with a 7-day free trial and you can cancel any time."],
  ["What are tracked clicks?", "Each time someone taps one of your short links, we count it and record where, when and on what device. Visits to your page itself are not counted."],
];

export default function Pricing() {
  return (
    <main>
      <header className="mx-auto flex max-w-6xl items-center px-6 py-6">
        <Logo />
        <nav className="ml-auto flex items-center gap-3">
          <Link href="/login" className="text-sm font-semibold text-muted hover:text-ink">Log in</Link>
          <LinkButton href="/signup" kind="accent">Create your page</LinkButton>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-8 pt-8 text-center">
        <h1 className="font-display text-4xl font-bold md:text-5xl">Simple prices. Start free.</h1>
        <p className="mx-auto mt-3 max-w-lg text-muted">Everything you need to share your links, track the clicks and make your page your own. Upgrade only when you grow.</p>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16"><BillingPlans mode="public" /></section>

      <section className="mx-auto max-w-3xl px-6 pb-24">
        <h2 className="mb-5 font-display text-2xl font-bold">Questions</h2>
        <div className="divide-y divide-line rounded-[20px] border border-line bg-surface">
          {FAQ.map(([q, a]) => (
            <div key={q} className="px-6 py-5"><h3 className="text-sm font-semibold">{q}</h3><p className="mt-1.5 text-sm text-muted">{a}</p></div>
          ))}
        </div>
      </section>
    </main>
  );
}
