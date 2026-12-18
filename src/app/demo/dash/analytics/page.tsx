import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { DEMO_BASE } from "@/lib/demo-dash";
import { DIRECT, DIRECT_NOTE } from "@/lib/insights";
import { buildControls, parseFilters, parseSelection, spanLabel, todayIn, type Params } from "@/lib/range";
import type { PlanKey } from "@/lib/plan-limits";

/** Local only: Insights with the numbers from Figma D4. */
export default async function DemoInsights({ searchParams }: { searchParams: Promise<Params & { show?: string; plan?: string; warning?: string }> }) {
  const sp = await searchParams;
  const { show } = sp;
  // ?plan=free|starter|pro shows what each plan can open; ?range=30&country=GH shows a period and a filter
  const plan = (["free", "starter", "pro"].includes(sp.plan ?? "") ? sp.plan : "starter") as PlanKey;
  const today = todayIn("UTC");
  const { sel } = parseSelection(sp, plan, today);
  // Free: no filters (same rule as the real screen)
  const filtersLocked = plan === "free";
  const filters = filtersLocked ? {} : parseFilters(sp);
  const controls = { ...buildControls(`${DEMO_BASE}/analytics`, filtersLocked ? { ...sp, src: undefined, country: undefined, device: undefined, city: undefined, browser: undefined, os: undefined } : sp, sel, plan, today), filtersLocked };
  const on = Object.keys(filters).length > 0;
  const visits = [60, 80, 70, 105, 90, 115, 122];
  return (
    <InsightsScreen demo base={DEMO_BASE} controls={controls} ideasLocked={plan === "free"} qrLocked={plan === "free"} warning={sp.warning ? "Some visits or taps in the last 24 hours may not have been counted (3 counting problems). If it keeps happening, write to support." : undefined} show={show === "taps" || show === "people" || show === "rate" ? show : "views"} d={{
      range: 7, maxDays: 7,
      headline: "This week 1,284 people opened your page and 312 tapped a card.",
      summary: "Up 18% on last week. Most came from Instagram, most are in Ghana, and your new video is the most tapped.",
      views: 1284, taps: 312, people: 903, tappers: 217, rate: 24,
      change: { views: 18, taps: 9, rate: 2 },
      days: Array.from({ length: 7 }, (_, i) => new Date(Date.parse(today) - (6 - i) * 86_400_000).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })).map((label, i) => ({ label, visits: visits[i], taps: Math.round(visits[i] / 4), people: Math.round(visits[i] * 0.7), tappers: [8, 12, 11, 17, 16, 21, 23][i] })),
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
      smart: [
        { id: "r1", label: "TikTok visitors · “Hey TikTok fam”", views: 310, people: 268, taps: 140, tappers: 118, rate: 44 },
        { id: "", label: "No rule (everyone else)", views: 974, people: 820, taps: 172, tappers: 150, rate: 18 },
      ],
      ruleTip: plan === "pro" ? { label: "Instagram", href: "/demo/dash/editor?mode=smart", kind: "rule" } : { label: "Instagram", href: "/demo/dash/editor", kind: "card" },
      ideas: [
        { id: "direct", title: "12% of your visits are \"Direct\"", body: "We can't tell where they came from. Put your tagged link in each bio (rinkbio.com/you/ig for Instagram, /tt for TikTok), so each place is counted on its own and you see which one works." },
        { id: "cold", title: "A card nobody tapped", body: "“Old merch drop” had no taps in this period. Try moving it higher or changing the words.", cta: { label: "Edit page", href: "/demo/dash/editor" } },
        { id: "hour", title: "Most people visit around 8 pm", body: "Share your link a little before then, in your story or a post, so it is fresh when they look." },
      ],
      period: { key: sel.key, label: sel.label, sub: sel.from ? spanLabel(sel.from, sel.to) : "", now: "This week", before: sel.key === "all" ? null : "last week", gran: (sel.days ?? 0) > 93 ? "week" : "day", days: sel.days, endsToday: true },
      filtering: {
        active: [
          ...(sp.src ? [{ key: "src" as const, label: `Source: ${({ "tag:ig": "Instagram bio", "tag:tt": "TikTok bio", qr: "QR code", direct: "Direct or unknown" } as Record<string, string>)[sp.src] ?? sp.src}` }] : []),
          ...(filters.country ? [{ key: "country" as const, label: `Country: ${({ GH: "Ghana", NG: "Nigeria" } as Record<string, string>)[filters.country] ?? filters.country}` }] : []),
          ...(filters.device ? [{ key: "device" as const, label: `Device: ${filters.device === "mobile" ? "Phone" : filters.device === "desktop" ? "Computer" : "Tablet"}` }] : []),
          ...(filters.city ? [{ key: "city" as const, label: `City: ${filters.city}` }] : []),
          ...(filters.browser ? [{ key: "browser" as const, label: `Browser: ${filters.browser}` }] : []),
          ...(filters.os ? [{ key: "os" as const, label: `System: ${filters.os}` }] : []),
        ],
        options: { sources: [{ value: "tag:ig", label: "Instagram bio", n: 600 }, { value: "tag:tt", label: "TikTok bio", n: 300 }, { value: "qr", label: "QR code", n: 62 }, { value: "direct", label: "Direct or unknown", n: 120 }], countries: [{ value: "GH", label: "Ghana", n: 780 }, { value: "NG", label: "Nigeria", n: 282 }], devices: [{ value: "mobile", label: "Phone", n: 1050 }, { value: "desktop", label: "Computer", n: 190 }], cities: [{ value: "Accra", label: "Accra, Ghana", n: 540 }, { value: "Lagos", label: "Lagos, Nigeria", n: 244 }], browsers: [{ value: "Safari", label: "Safari", n: 616 }, { value: "Chrome", label: "Chrome", n: 475 }], systems: [{ value: "iOS", label: "iOS", n: 706 }, { value: "Android", label: "Android", n: 488 }] },
        shown: on ? 412 : 1284, of: 1284,
      },
      extra: {
        lifetime: { total: 12480, views: 12480, taps: 3120, rate: 25, qr: 214 }, qr: 62, via: [], people: 903,
        line: "Most came from Instagram, in Ghana, on phones.", canExport: plan === "pro", exportHref: "#", tz: "Africa/Accra",
        weekdays: [120, 150, 140, 210, 260, 310, 180], bestDay: { label: "Saturday", n: 310, index: 5 },
        hours: [8, 5, 3, 2, 2, 4, 9, 18, 25, 31, 28, 30, 36, 34, 30, 27, 31, 38, 52, 61, 70, 58, 32, 16], bestHour: { label: "8 pm", n: 70, index: 20 },
        cities: [{ label: "Accra, Ghana", n: 540, pct: 42 }, { label: "Lagos, Nigeria", n: 244, pct: 19 }, { label: "Kumasi, Ghana", n: 141, pct: 11 }, { label: "London, UK", n: 103, pct: 8 }],
        browsers: [{ label: "Safari", n: 616, pct: 48 }, { label: "Chrome", n: 475, pct: 37 }, { label: "Instagram app", n: 128, pct: 10 }, { label: "Other", n: 65, pct: 5 }],
        systems: [{ label: "iOS", n: 706, pct: 55 }, { label: "Android", n: 488, pct: 38 }, { label: "Windows", n: 64, pct: 5 }, { label: "macOS", n: 26, pct: 2 }],
        tapSources: [{ label: "Instagram", n: 170, pct: 54 }, { label: "TikTok", n: 80, pct: 26 }, { label: "QR code", n: 38, pct: 12 }, { label: "Direct or unknown", n: 24, pct: 8 }],
      },
    }} />
  );
}
