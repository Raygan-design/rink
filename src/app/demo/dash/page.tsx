import { HomeScreen } from "@/components/dashboard/HomeScreen";
import { demoBlocks, demoPage } from "@/lib/demo";
import { DEMO_BASE, DEMO_PAGE_URL } from "@/lib/demo-dash";

/** Local only: Home with the numbers from Figma D1. */
export default function DemoHome() {
  const page = demoPage("list");
  const url = DEMO_PAGE_URL;
  return (
    <HomeScreen demo base={DEMO_BASE} d={{
      title: "Good afternoon, Ayo", url, name: "Ayo Rivers",
      planChip: "Free · 312 of 1,000 clicks this month",
      page, blocks: demoBlocks(), cardsLine: "6 cards · Sunrise theme",
      steps: [
        { done: true, label: "Add your photo", action: { kind: "link", label: "Add photo", href: `${DEMO_BASE}/editor` } },
        { done: true, label: "Add at least 3 cards", action: { kind: "link", label: "Add cards", href: `${DEMO_BASE}/editor` } },
        { done: true, label: "Pick a look", action: { kind: "link", label: "Choose", href: `${DEMO_BASE}/editor` } },
        { done: false, label: "Put your link in your Instagram bio", action: { kind: "copy", label: "Copy link", text: `${url}/ig` } },
        { done: false, label: "Get your first click", action: { kind: "share", label: "Share" } },
      ],
      tiles: [
        { label: "Page views", value: "1,284", spark: [8, 13, 11, 16, 21, 19, 24], note: "+18% vs last week", tone: "ok" },
        { label: "Link taps", value: "312", spark: [6, 10, 8, 13, 11, 15, 19], note: "+9% vs last week", tone: "ok" },
        { label: "Tap rate", value: "24%", spark: [18, 20, 19, 21, 20, 22, 24], note: "steady", tone: "muted" },
        { label: "Top place", value: "Instagram", brand: "instagram", note: "58% of visits", tone: "muted" },
      ],
      clicks: [
        { title: "Watch the new video", meta: "Accra, Ghana · from TikTok", ago: "2 min", brand: "youtube" },
        { title: "Listen on Spotify", meta: "Lagos, Nigeria · from Instagram", ago: "9 min", brand: "spotify" },
        { title: "Book me on WhatsApp", meta: "Kumasi, Ghana · direct", ago: "14 min", brand: "whatsapp" },
        { title: "Instagram icon", meta: "London, UK · from X", ago: "31 min", brand: "instagram" },
        { title: "Listen on Spotify", meta: "Accra, Ghana · from Instagram", ago: "1 h", brand: "spotify" },
      ],
      idea: { title: "58% of your visitors come from Instagram. Greet them and pin your newest video.", cta: "Set it up in 2 taps", href: `${DEMO_BASE}/editor` },
      places: [
        { key: "instagram", label: "Instagram bio", abbr: "IG", color: "#E1306C", visits: 742 },
        { key: "tiktok", label: "TikTok bio", abbr: "TT", color: "#14130F", visits: 318 },
        { key: "youtube", label: "YouTube description", abbr: "YT", color: "#FF0033", visits: 96 },
      ],
    }} />
  );
}
