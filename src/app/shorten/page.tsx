import { BarChart3, QrCode, ShieldCheck } from "lucide-react";
import { Shortener } from "@/components/landing/Shortener";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: "Free link shortener",
  description: `Paste a long link and get a short ${BRAND.host} link. No account needed.`,
};

/** A simple public tool: paste a link, get a short one. No account needed. */
export default function ShortenPage() {
  return (
    <main className="flex min-h-dvh flex-col overflow-x-clip">
      <SiteHeader active="/shorten" />
      <section className="mx-auto flex w-full max-w-[760px] flex-1 flex-col items-center px-5 pb-16 pt-8 text-center md:pt-20">
        <span className="inline-flex items-center gap-2 rounded-full bg-ok-soft px-3.5 py-1.5 text-[13px] font-semibold text-ok">
          <span className="h-[7px] w-[7px] rounded-full bg-ok" /> No account needed
        </span>
        <h1 className="mt-5 font-display text-[38px] font-bold leading-[1.05] tracking-[-0.02em] md:text-[60px]">Shorten a link</h1>
        <p className="mt-3 max-w-[560px] text-base leading-relaxed text-muted md:text-lg">
          Paste any long link and get a short {BRAND.host} link in one tap. Free.
        </p>
        <Shortener className="mt-8" />
        <ul className="mt-12 grid w-full gap-3 text-left sm:grid-cols-3">
          {[
            [ShieldCheck, "Safe", "We check every link and block scams."],
            [QrCode, "Easy to share", "Short enough for a bio, a flyer or a WhatsApp message."],
            [BarChart3, "See the clicks", "Make a free account to see who taps, from where and when."],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof ShieldCheck;
            return (
              <li key={t as string} className="rounded-2xl border border-line bg-surface p-4">
                <I size={20} className="text-accent" />
                <p className="mt-2 text-sm font-bold">{t as string}</p>
                <p className="mt-0.5 text-[13px] text-muted">{d as string}</p>
              </li>
            );
          })}
        </ul>
      </section>
      <SiteFooter />
    </main>
  );
}
