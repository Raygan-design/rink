import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { DEMO_BASE } from "@/lib/demo-dash";
import { DIRECT, DIRECT_NOTE } from "@/lib/insights";

/** Local only: Insights with the numbers from Figma D4. */
export default function DemoInsights() {
  const visits = [60, 80, 70, 105, 90, 115, 122];
  return (
    <InsightsScreen demo base={DEMO_BASE} d={{
      range: 7, maxDays: 7,
      headline: "This week 1,284 people opened your page and 312 tapped a link.",
      summary: "Up 18% on last week. Most came from Instagram, most are in Ghana, and your new video is the most tapped.",
      views: 1284, taps: 312, people: 903,
      change: { views: 18, taps: 9, rate: 2 },
      days: ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"].map((label, i) => ({ label, visits: visits[i], taps: Math.round(visits[i] / 4), people: Math.round(visits[i] * 0.7) })),
      top: [
        { id: "l1", title: "Watch the new video", tile: "youtube", taps: 128 },
        { id: "l2", title: "Listen on Spotify", tile: "spotify", taps: 96 },
        { id: "l3", title: "Book me on WhatsApp", tile: "whatsapp", taps: 41 },
        { id: "l4", title: "TikTok icon", tile: "tiktok", taps: 29 },
      ],
      sources: [
        { label: "Instagram", pct: 58, tile: "instagram" },
        { label: "TikTok", pct: 25, tile: "tiktok" },
        { label: DIRECT, pct: 12, note: DIRECT_NOTE },
        { label: "Google", pct: 5 },
      ],
      countries: [{ label: "Ghana", code: "GH", pct: 61 }, { label: "Nigeria", code: "NG", pct: 22 }, { label: "United Kingdom", code: "GB", pct: 9 }, { label: "Elsewhere", pct: 8 }],
      devices: [{ label: "Phone", pct: 82 }, { label: "Computer", pct: 15 }, { label: "Tablet", pct: 3 }],
    }} />
  );
}
