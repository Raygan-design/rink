import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { DEMO_BASE } from "@/lib/demo-dash";
import { DIRECT, DIRECT_NOTE } from "@/lib/insights";

/** Local only: Insights with the numbers from Figma D4. */
export default async function DemoInsights({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const visits = [60, 80, 70, 105, 90, 115, 122];
  return (
    <InsightsScreen demo base={DEMO_BASE} show={show === "taps" || show === "people" || show === "rate" ? show : "views"} d={{
      range: 7, maxDays: 7,
      headline: "This week 1,284 people opened your page and 312 tapped a card.",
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
      extra: {
        lifetime: { total: 12480, views: 12480, taps: 3120, rate: 25, qr: 214 }, qr: 62, via: [], people: 903,
        line: "Most came from Instagram, in Ghana, on phones.", canExport: false, exportHref: "#", tz: "Africa/Accra",
        weekdays: [120, 150, 140, 210, 260, 310, 180], bestDay: { label: "Saturday", n: 310, index: 5 },
        hours: [8, 5, 3, 2, 2, 4, 9, 18, 25, 31, 28, 30, 36, 34, 30, 27, 31, 38, 52, 61, 70, 58, 32, 16], bestHour: { label: "8 pm", n: 70, index: 20 },
        cities: [{ label: "Accra, Ghana", n: 540, pct: 42 }, { label: "Lagos, Nigeria", n: 244, pct: 19 }, { label: "Kumasi, Ghana", n: 141, pct: 11 }, { label: "London, UK", n: 103, pct: 8 }],
        browsers: [{ label: "Safari", n: 616, pct: 48 }, { label: "Chrome", n: 475, pct: 37 }, { label: "Instagram app", n: 128, pct: 10 }, { label: "Other", n: 65, pct: 5 }],
        systems: [{ label: "iOS", n: 706, pct: 55 }, { label: "Android", n: 488, pct: 38 }, { label: "Windows", n: 64, pct: 5 }, { label: "macOS", n: 26, pct: 2 }],
        tapSources: [{ label: "Instagram", n: 170, pct: 54 }, { label: "TikTok", n: 80, pct: 26 }, { label: "QR code", n: 38, pct: 12 }, { label: "Direct", n: 24, pct: 8 }],
      },
    }} />
  );
}
