import { LinkDataScreen } from "@/components/links/LinkDataScreen";
import { DEMO_BASE } from "@/lib/demo-dash";
import type { LinkData } from "@/lib/insights";

/** Local only: one short link's own page with the numbers from Figma "One link · data". ?empty=1 shows "No clicks yet". */
export default async function DemoLinkData({ searchParams }: { searchParams: Promise<{ empty?: string }> }) {
  const { empty } = await searchParams;
  const base = {
    id: "dec", title: "Flyer · December show", tile: null, short: "https://rinkbio.com/l/dec-show", slug: "dec-show",
    line: "Goes to tickets.example.com/dec-show · Made 12 Nov", status: "Active" as const, range: 14, maxDays: 90,
  };
  const vals = [11, 17, 8, 24, 30, 20, 14, 28, 36, 22, 12, 31, 42, 18];
  const labels = ["10 Nov", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "Today"];
  const d: LinkData = empty ? {
    ...base, clicks: 0, change: null, today: 0, todayChange: null, topSource: null, topDevice: null,
    days: labels.map((label) => ({ label, visits: 0, taps: 0 })), where: [], how: [], devices: [], recent: [],
  } : {
    ...base, clicks: 63, change: 12, today: 5, todayChange: 2,
    topSource: { label: "Instagram bio", pct: 52 }, topDevice: { label: "Phone", pct: 84 },
    days: labels.map((label, i) => ({ label, visits: 0, taps: vals[i] })),
    where: [{ label: "Accra, Ghana", n: 38, pct: 60 }, { label: "Lagos, Nigeria", n: 14, pct: 22 }, { label: "London, UK", n: 6, pct: 10 }, { label: "Nairobi, Kenya", n: 3, pct: 5 }],
    how: [{ label: "Instagram bio", n: 33, pct: 52 }, { label: "TikTok bio", n: 18, pct: 29 }, { label: "WhatsApp status", n: 8, pct: 13 }, { label: "Direct", n: 4, pct: 6 }],
    devices: [{ label: "Phone", n: 53, pct: 84 }, { label: "Computer", n: 8, pct: 13 }, { label: "Tablet", n: 2, pct: 3 }],
    recent: [
      { id: "1", when: "2 min ago", where: "Accra, Ghana", how: "Instagram bio", device: "Phone" },
      { id: "2", when: "9 min ago", where: "Lagos, Nigeria", how: "TikTok bio", device: "Phone" },
      { id: "3", when: "40 min ago", where: "London, UK", how: "Direct", device: "Computer" },
      { id: "4", when: "1 h ago", where: "Accra, Ghana", how: "WhatsApp status", device: "Phone" },
      { id: "5", when: "2 h ago", where: "Nairobi, Kenya", how: "Instagram bio", device: "Tablet" },
    ],
  };
  return <LinkDataScreen demo base={DEMO_BASE} d={d} />;
}
