import Link from "next/link";
import { Menu } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { cx } from "@/lib/utils";

/** The menu on the landing page and the public tools around it (like the link shortener). */
const NAV: [string, string][] = [
  ["/#link-in-bio", "Link in bio"],
  ["/#invoices", "Invoices"],
  ["/#pricing", "Pricing"],
  ["/shorten", "Link shortener"],
  ["/#faq", "Questions"],
];

export function SiteHeader({ active }: { active?: string }) {
  return (
    <header className="mx-auto flex max-w-[1440px] items-center gap-4 px-5 py-4 md:gap-8 md:px-20 md:py-6">
      <Logo />
      <nav className="ml-auto flex items-center gap-4 md:gap-7">
        {NAV.map(([h, l]) => (
          <Link key={h} href={h} aria-current={active === h ? "page" : undefined}
            className={cx("hidden text-[15px] font-medium hover:text-ink lg:block", active === h ? "text-ink underline decoration-accent decoration-2 underline-offset-8" : "text-muted")}>{l}</Link>
        ))}
        <Link href="/login" className="text-sm font-semibold md:text-[15px]">Log in</Link>
        <LinkButton href="/signup" kind="accent"><span className="md:hidden">Start free</span><span className="hidden md:inline">Create your page</span></LinkButton>
        <details className="relative lg:hidden">
          <summary className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-lg hover:bg-subtle [&::-webkit-details-marker]:hidden" aria-label="Menu"><Menu size={20} /></summary>
          <div className="absolute right-0 top-12 z-30 w-56 rounded-2xl border border-line bg-surface p-2 shadow-xl">
            {NAV.map(([h, l]) => (
              <Link key={h} href={h} className={cx("block rounded-xl px-3 py-3 text-[15px] font-medium hover:bg-subtle", active === h && "bg-subtle font-semibold")}>{l}</Link>
            ))}
          </div>
        </details>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:px-20 md:py-12">
      <div>
        <Logo />
        <p className="mt-2 text-[13px] text-muted">© {new Date().getFullYear()} Rink · {BRAND.host}</p>
      </div>
      <nav className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-medium text-muted md:ml-auto md:gap-7">
        <Link href="/#pricing" className="hover:text-ink">Pricing</Link>
        <Link href="/shorten" className="hover:text-ink">Link shortener</Link>
        <Link href="/terms" className="hover:text-ink">Terms</Link>
        <Link href="/privacy" className="hover:text-ink">Privacy</Link>
        <Link href="/report" className="hover:text-ink">Report a link</Link>
        <a href={`mailto:support@${BRAND.host}`} className="hover:text-ink">Support</a>
      </nav>
    </footer>
  );
}
