import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";

export const SUPPORT_EMAIL = `support@${BRAND.host}`;
export const LEGAL_UPDATED = "9 December 2026";

export interface LegalSection { title: string; body: ReactNode }

/** Shared layout for Terms and Privacy: one narrow column, plain headings. */
export function LegalPage({ title, intro, sections, dated = true }: { title: string; intro: string; sections: LegalSection[]; dated?: boolean }) {
  return (
    <main>
      <header className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 md:px-20 md:py-6">
        <Logo />
        <nav className="ml-auto flex items-center gap-3">
          <Link href="/login" className="hidden text-sm font-semibold text-muted hover:text-ink sm:block">Log in</Link>
          <LinkButton href="/signup" kind="accent">Create your page</LinkButton>
        </nav>
      </header>

      <article className="mx-auto w-full max-w-[720px] [overflow-wrap:anywhere] px-5 pb-16 pt-8 md:pb-24 md:pt-14">
        <h1 className="font-display text-4xl font-bold leading-[1.05] md:text-[56px]">{title}</h1>
        <p className="mt-3 text-[15px] text-muted">{dated ? `Last updated ${LEGAL_UPDATED}. ` : ""}{intro}</p>

        <div className="mt-8 space-y-7 md:mt-10 md:space-y-8">
          {sections.map((s) => (
            <section key={s.title}>
              <h2 id={s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")} className="font-display text-2xl font-bold">{s.title}</h2>
              <div className="mt-2 space-y-3 text-base leading-relaxed text-[#3c3b36]">{s.body}</div>
            </section>
          ))}
          <div className="rounded-[20px] border border-line bg-surface p-6">
            <p className="font-semibold">Questions?</p>
            <p className="mt-1 text-[15px] text-muted">Write to <a className="font-semibold text-ink underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> and a person will reply.</p>
          </div>
        </div>
      </article>

      <footer className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-8 md:flex-row md:items-center md:px-20 md:py-12">
        <p className="text-[13px] text-muted">© {new Date().getFullYear()} Rink · {BRAND.host}</p>
        <nav className="-my-3 flex flex-wrap gap-x-5 text-sm font-medium text-muted md:ml-auto md:gap-6">
          <Link href="/#pricing" className="py-3 hover:text-ink">Pricing</Link>
          <Link href="/terms" className="py-3 hover:text-ink">Terms</Link>
          <Link href="/privacy" className="py-3 hover:text-ink">Privacy</Link>
          <Link href="/report" className="py-3 hover:text-ink">Report a link</Link>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="py-3 hover:text-ink">Support</a>
        </nav>
      </footer>
    </main>
  );
}
