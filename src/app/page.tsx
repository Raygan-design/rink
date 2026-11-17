import Link from "next/link";
import { BarChart3, Link2, Palette, Sparkles } from "lucide-react";
import { PublicPage } from "@/components/public/PublicPage";
import { Logo } from "@/components/Logo";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { demoBlocks, demoPage } from "@/lib/demo";

const FEATURES = [
  { icon: Palette, title: "A page that looks like you", body: "Bento tiles, a simple list, or one big highlight. Colours, fonts and shapes you can change in a tap." },
  { icon: Link2, title: "Short links that track", body: "Every link gets its own short link. See clicks, countries, devices and the exact time." },
  { icon: BarChart3, title: "Know which bio link works", body: "Use a different link in your Instagram, TikTok and YouTube bios and see which one brings people." },
  { icon: Sparkles, title: "Free for creators", body: "Built for people who can't afford a pricey link tool. Local payments and WhatsApp built in." },
];

export default function Landing() {
  return (
    <main>
      <header className="mx-auto flex max-w-6xl items-center px-6 py-6">
        <Logo />
        <nav className="ml-auto flex items-center gap-3">
          <Link href="/pricing" className="text-sm font-semibold text-muted hover:text-ink">Pricing</Link>
          <Link href="/login" className="text-sm font-semibold text-muted hover:text-ink">Log in</Link>
          <LinkButton href="/signup" kind="accent">Create your page</LinkButton>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-20 pt-8 md:grid-cols-2">
        <div>
          <h1 className="font-display text-5xl font-bold leading-[1.02] md:text-6xl">{BRAND.tagline}</h1>
          <p className="mt-5 max-w-md text-lg text-muted">
            One link for everything you share. Short links, click tracking and a page you can make your own, in two minutes.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkButton href="/signup" kind="accent">Create your page, free</LinkButton>
            <LinkButton href="/demo/bento" kind="ghost">See a demo</LinkButton>
          </div>
          <p className="mt-4 text-xs text-muted">Try the layouts: <Link className="font-semibold underline" href="/demo/list">List</Link> · <Link className="font-semibold underline" href="/demo/bento">Bento</Link> · <Link className="font-semibold underline" href="/demo/featured">Featured</Link></p>
        </div>
        <div className="mx-auto w-[340px] overflow-hidden rounded-[44px] border-[8px] border-ink bg-ink shadow-2xl">
          <div className="h-[640px] overflow-hidden rounded-[36px]">
            <PublicPage page={demoPage("bento")} blocks={demoBlocks()} preview />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-24 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-[20px] border border-line bg-surface p-6">
            <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent"><Icon size={20} /></div>
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-1.5 text-sm text-muted">{body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
