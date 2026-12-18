import { HomeScreen } from "@/components/dashboard/HomeScreen";
import { WelcomeModal } from "@/components/onboarding/WelcomeSteps";
import { demoBlocks, demoPage } from "@/lib/demo";
import { DEMO_BASE, DEMO_PAGE_URL } from "@/lib/demo-dash";

/** Local only: Home with the numbers from Figma D1. */
export default async function DemoHome({ searchParams }: { searchParams: Promise<{ welcome?: string; first?: string; smart?: string }> }) {
  const { welcome, first, smart } = await searchParams;
  const page = demoPage("list");
  const url = DEMO_PAGE_URL;
  return (
    <>
    {welcome && <WelcomeModal url={url} steps={[
      { k: "instagram", title: "Add it to your Instagram bio", body: "Copies your Instagram link", copy: `${url}/ig`, where: "In Instagram: Edit profile → Links." },
      { k: "tiktok", title: "Add it to your TikTok bio", body: "Copies your TikTok link", copy: `${url}/tt`, where: "In TikTok: Edit profile → Website." },
      { k: "whatsapp", title: "Post it on your WhatsApp status", body: "Opens WhatsApp with a message", href: "https://wa.me/" },
    ]} />}
    <HomeScreen demo base={DEMO_BASE} d={{
      // ?first=1 shows Home for a brand-new account
      ...(first ? { first: { igUrl: `${url}/ig`, steps: [
        { key: "live", done: true, title: "Your page is live", body: url.replace(/^https?:\/\//, ""), action: { kind: "copy", label: "Copy my link", text: url } },
        { key: "share", done: false, title: "Share your link", body: "Paste it in your Instagram bio.", action: { kind: "copy", label: "Copy my link", text: url } },
        { key: "invoice", done: false, title: "Make your first invoice", body: "Send it on WhatsApp in a minute.", action: { kind: "link", label: "Make an invoice", href: `${DEMO_BASE}/invoices` } },
        { key: "card", done: false, title: "Add your first card", body: "A video, song or WhatsApp chat.", action: { kind: "link", label: "Add a card", href: `${DEMO_BASE}/editor` } },
      ] } } : {}),
      // ?smart=paused (with ?plan=free) shows the note about Smart rules paused by the plan
      ...(smart === "paused" ? { pausedRules: 3 } : {}),
      title: first ? "Welcome to Rink, Zuri" : "Good afternoon, Zuri", url, name: "Zuri Bloom",
      page, blocks: demoBlocks(), cardsLine: `${demoBlocks().length} cards · Sunrise look`,
      steps: [
        { done: true, label: "Add your photo", action: { kind: "link", label: "Add photo", href: `${DEMO_BASE}/editor` } },
        { done: true, label: "Add at least 3 cards", action: { kind: "link", label: "Add cards", href: `${DEMO_BASE}/editor` } },
        { done: true, label: "Pick a look", action: { kind: "link", label: "Choose", href: `${DEMO_BASE}/editor` } },
        { done: false, label: "Put your link in your Instagram bio", action: { kind: "copy", label: "Copy link", text: `${url}/ig` } },
        { done: false, label: "Get your first click", action: { kind: "share", label: "Share" } },
      ],
      tiles: [
        { label: "Page views", value: "1,284", delta: { text: "+18%", good: true, after: "vs last week" } },
        { label: "Card taps", value: "312", delta: { text: "+9%", good: true, after: "vs last week" } },
        { label: "Money in this month", value: "GH₵4,250", delta: { text: "+18%", good: true, after: "vs last month" } },
        { label: "Waiting to be paid", value: "GH₵2,700", note: "3 invoices · 1 late", noteTone: "bad" },
      ],
      days: Array.from({ length: 30 }, (_, i) => {
        const v = [40, 44, 38, 47, 50, 46, 52, 49, 55, 53, 58, 56, 61, 66, 52, 61, 58, 70, 66, 74, 80, 77, 88, 85, 96, 92, 104, 110, 106, 118][i];
        const day = new Date(Date.now() - (29 - i) * 86_400_000);
        return { label: day.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), visits: v, taps: Math.round(v * 0.26) };
      }),
      topCard: "New video · 128", topPlace: "Instagram · 58%",
      money: first ? { any: false, paid: "—", waiting: "—", late: "—", parts: { paid: 0, waiting: 0, late: 0 }, owing: [] } : {
        any: true, paid: "GH₵4,250", waiting: "GH₵2,100", late: "GH₵600",
        parts: { paid: 4250 / 6950, waiting: 2100 / 6950, late: 600 / 6950 },
        owing: [
          { id: "inv11", name: "Zenith Media", when: "4 days late", late: true, amount: "GH₵600" },
          { id: "inv12", name: "Kwame Studios", when: "Due in 6 days", late: false, amount: "GH₵1,800" },
          { id: "inv13", name: "Serwaa Events", when: "Still a draft", late: false, amount: "GH₵900" },
        ],
      },
      clicks: first ? [] : [
        { title: "Watch the new video", meta: "Accra, Ghana · from TikTok", ago: "2 min", brand: "youtube" },
        { title: "Listen on Spotify", meta: "Lagos, Nigeria · from Instagram", ago: "9 min", brand: "spotify" },
        { title: "Book me on WhatsApp", meta: "Kumasi, Ghana · direct", ago: "14 min", brand: "whatsapp" },
        { title: "Instagram icon", meta: "London, UK · from X", ago: "31 min", brand: "instagram" },
        { title: "Listen on Spotify", meta: "Accra, Ghana · from Instagram", ago: "1 h", brand: "spotify" },
      ],
      idea: { title: "58% of your visitors come from Instagram. Greet them and pin your newest video.", cta: "Set it up in 2 taps", href: `${DEMO_BASE}/editor` },
    }} />
    </>
  );
}
