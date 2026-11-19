import { BioLinksScreen } from "@/components/links/BioLinksScreen";
import { DEMO_BASE } from "@/lib/demo-dash";
import { PLATFORMS } from "@/lib/presets";

/** Local only: Link tracking with the rows from Figma D3. */
export default function DemoBioLinks() {
  return (
    <BioLinksScreen demo base={DEMO_BASE} pageHost="rinkbio.com/zuribloom" platforms={PLATFORMS}
      limit="3 of 3 places used on Free. Starter gives you 10."
      insight="TikTok brings fewer visits than Instagram, but TikTok visitors tap 24% more. Try pinning your video for them."
      places={[
        { id: "1", key: "instagram", label: "Instagram bio", abbr: "IG", color: "#E1306C", url: "https://rinkbio.com/zuribloom/ig", visits: 742, taps: 188, spark: [8, 10, 9, 14, 15, 18, 22] },
        { id: "2", key: "tiktok", label: "TikTok bio", abbr: "TT", color: "#14130F", url: "https://rinkbio.com/zuribloom/tt", visits: 318, taps: 97, spark: [5, 8, 10, 12, 14, 19, 22] },
        { id: "3", key: "youtube", label: "YouTube description", abbr: "YT", color: "#FF0033", url: "https://rinkbio.com/zuribloom/yt", visits: 96, taps: 14, spark: [9, 13, 8, 12, 19, 13, 12] },
      ]} />
  );
}
