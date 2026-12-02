import { FinalCall, Pricing, Questions } from "@/components/landing/Closing";
import { BuiltFor, Everything } from "@/components/landing/Everything";
import { Hero } from "@/components/landing/Hero";
import { Forms } from "@/components/landing/Forms";
import { Invoicing } from "@/components/landing/Invoicing";
import { LinkInBio } from "@/components/landing/LinkInBio";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { authSample } from "@/lib/demo";
import "@/components/landing/landing.css";

/**
 * The landing page (Figma V2 "L1 · Landing · desktop" and "L2 · Landing · phone").
 * Motion and interactions follow the yellow notes beside those frames.
 */
export default function Landing() {
  const hero = authSample();
  const editor = authSample();
  return (
    <main className="overflow-x-clip bg-surface">
      <MarketingNav page="landing" />
      <Hero sample={hero} />
      <BuiltFor />
      <div className="bg-app"><Everything /></div>
      <LinkInBio sample={editor} />
      <div className="bg-app"><Invoicing /></div>
      <Forms />
      <div className="border-t border-line"><Pricing /></div>
      <Questions />
      <FinalCall />
      <MarketingFooter />
    </main>
  );
}
