import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { Shortener } from "@/components/landing/Shortener";
import { BRAND } from "@/lib/brand";
import { socialTags } from "@/lib/seo";
import "@/components/landing/landing.css";

export const metadata = {
  title: "Free link shortener",
  description: `Paste a long link and get a short ${BRAND.host} link. No account needed.`,
  alternates: { canonical: "/shorten" },
  ...socialTags("Free link shortener · Rink", `Paste a long link and get a short ${BRAND.host} link. No account needed.`, "/shorten"),
};

/** The free link shortener (Figma "L3 · Link shortener · desktop" and "Phone · Link shortener"). One section only. */
export default async function ShortenPage({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  // local only: ?sample=result shows the result state without the database
  const sample = process.env.NODE_ENV !== "production" && (await searchParams).sample === "result"
    ? { ok: true as const, slug: "k3x9p", url: `https://${BRAND.host}/l/k3x9p` } : undefined;
  return (
    <main className="flex min-h-dvh flex-col overflow-x-clip bg-surface">
      <MarketingNav page="shorten" />
      <section className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col items-center gap-[18px] px-6 pb-12 pt-7 text-center lg:gap-7 lg:px-[120px] lg:pb-[120px] lg:pt-[72px]">
        <span className="rk-after inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-[5px] text-xs font-semibold text-ok-ink lg:text-xs" style={{ ["--d" as string]: "0ms" }}>
          <i className="block h-[7px] w-[7px] rounded-full bg-ok" /> Free · No account needed
        </span>
        <h1 className="font-display text-[38px] font-bold leading-[41px] tracking-[-0.02em] lg:text-[68px] lg:leading-[70px]">
          {["Shorten any link.", "Share it anywhere."].map((line, l) => (
            <span key={line} className="block">{line.split(" ").map((w, i) => <span key={w}><span className="rk-word mr-[0.24em]" style={{ ["--i" as string]: l * 3 + i }}>{w}</span><span className="sr-only"> </span></span>)}</span>
          ))}
        </h1>
        <p className="rk-after text-base leading-6 text-muted lg:max-w-[620px] lg:text-lg lg:leading-7" style={{ ["--d" as string]: "420ms" }}>Paste a long link and get a short {BRAND.host} link in one tap.</p>
        <div className="rk-after flex w-full justify-center" style={{ ["--d" as string]: "500ms" }}><Shortener sample={sample} /></div>
      </section>
      <MarketingFooter />
    </main>
  );
}
