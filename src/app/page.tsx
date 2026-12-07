import { FinalCall, Pricing, Questions } from "@/components/landing/Closing";
import { BuiltFor, Everything } from "@/components/landing/Everything";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { QS } from "@/components/landing/faq";
import { BRAND } from "@/lib/brand";
import { SITE_DESCRIPTION, SITE_TITLE, siteJsonLd, socialTags } from "@/lib/seo";
import { Hero } from "@/components/landing/Hero";
import { Forms } from "@/components/landing/Forms";
import { Invoicing } from "@/components/landing/Invoicing";
import { LinkInBio } from "@/components/landing/LinkInBio";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MockupLandmarks } from "@/components/landing/MockupLandmarks";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { authSample } from "@/lib/demo";
import "@/components/landing/landing.css";

export const metadata: Metadata = { alternates: { canonical: "/" }, ...socialTags(`${BRAND.displayName} · ${SITE_TITLE}`, SITE_DESCRIPTION, "/") };

/**
 * The landing page (Figma V2 "L1 · Landing · desktop" and "L2 · Landing · phone").
 * Motion and interactions follow the yellow notes beside those frames.
 */
export default function Landing() {
  const hero = authSample();
  const editor = authSample();
  return (
    <div className="overflow-x-clip bg-surface">
      <a href="#main" className="skip-link">Skip to content</a>
      <JsonLd data={siteJsonLd(QS)} />
      <MockupLandmarks />
      <MarketingNav page="landing" />
      <main id="main" className="rk-fit">
      <Hero sample={hero} />
      <BuiltFor />
      <div className="bg-app"><Everything /></div>
      <LinkInBio sample={editor} />
      <div className="bg-app"><Invoicing /></div>
      <Forms />
      <div className="border-t border-line"><Pricing /></div>
      <Questions />
      <FinalCall />
      </main>
      <MarketingFooter />
    </div>
  );
}
