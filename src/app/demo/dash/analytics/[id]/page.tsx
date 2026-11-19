import { CardInsightsScreen } from "@/components/insights/CardInsightsScreen";
import { DEMO_BASE } from "@/lib/demo-dash";

/** Local only: one card's Insights with the numbers from Figma D5. */
export default function DemoCardInsights() {
  const taps = [8, 12, 15, 19, 22, 21, 31];
  return (
    <CardInsightsScreen demo base={DEMO_BASE} slug="reagansbabe-video" d={{
      id: "l1", title: "Watch the new video", tile: "youtube",
      short: "https://rinkbio.com/l/reagansbabe-video",
      line: "Goes to youtube.com/watch?v=9bZkp7q19f0 · On your page · made 12 Nov",
      status: "Active", range: 7,
      taps: 128, people: 97, bestDay: "Monday · 31", topPlace: "TikTok bio",
      days: ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"].map((label, i) => ({ label, visits: 0, taps: taps[i] })),
      latest: [
        { id: "1", when: "2 min", where: "Accra, Ghana", from: "TikTok bio", device: "Phone" },
        { id: "2", when: "9 min", where: "Lagos, Nigeria", from: "Instagram bio", device: "Phone" },
        { id: "3", when: "40 min", where: "London, UK", from: "Direct", device: "Computer" },
      ],
      places: [
        { label: "TikTok bio", pct: 52, tile: "tiktok" },
        { label: "Instagram bio", pct: 31, tile: "instagram" },
        { label: "Direct", pct: 17 },
      ],
    }} />
  );
}
