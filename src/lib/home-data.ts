import { brandKeyForUrl } from "@/components/BrandIcon";
import type { HomeData } from "@/components/dashboard/HomeScreen";
import { pct, rollup } from "@/lib/analytics";
import { PLATFORMS } from "@/lib/presets";
import type { BlockRow } from "@/lib/types";
import { countryName, fmtNumber, hostOf, shortAgo } from "@/lib/utils";

const BRANDS = new Set(["instagram", "tiktok", "youtube", "whatsapp", "x", "facebook", "linkedin", "snapchat", "threads", "pinterest", "spotify", "telegram"]);

type Ev = { ts: string; referrer: string | null; bio_tag: string | null; city: string | null; country: string | null };
type Click = Ev & { link?: { title: string; destination?: string } | null };

/** Turns the last two weeks of visits and taps into what Home shows. Also used by the sample data. */
export function homeData(x: {
  allViews: Ev[]; allClicks: Click[]; blocks: BlockRow[]; bios: { platform: string; label: string; tag: string }[];
  url: string; cap: number | null; used: number; planName: string; everClicked: boolean; avatar: boolean; themed: boolean;
  smartRules: number; themeLabel: string; base?: string;
}): Omit<HomeData, "title" | "url" | "name" | "page" | "blocks"> {
  const base = x.base ?? "/dashboard";
  const weekAgo = Date.now() - 7 * 86_400_000;
  const inWeek = <T extends { ts: string }>(rows: T[]) => rows.filter((r) => new Date(r.ts).getTime() >= weekAgo);
  const views = inWeek(x.allViews), clicks = inWeek(x.allClicks);
  const prevViews = x.allViews.length - views.length, prevClicks = x.allClicks.length - clicks.length;
  const v = rollup(views as never, 7), c = rollup(clicks as never, 7);

  const srcCounts = new Map<string, number>();
  for (const r of views) if (r.referrer) srcCounts.set(r.referrer, (srcCounts.get(r.referrer) ?? 0) + 1);
  const top = [...srcCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  const tagCounts = new Map<string, number>();
  for (const r of views) if (r.bio_tag) tagCounts.set(r.bio_tag, (tagCounts.get(r.bio_tag) ?? 0) + 1);

  const change = (now: number, before: number) => {
    if (before <= 0) return { note: now > 0 ? "first week" : "no visits yet", tone: "muted" as const };
    const p = Math.round(((now - before) / before) * 100);
    return { note: `${p >= 0 ? "+" : ""}${p}% vs last week`, tone: p >= 0 ? "ok" as const : "bad" as const };
  };
  const rate = v.total ? Math.min(100, pct(c.total, v.total)) : null;
  const prevRate = prevViews ? Math.min(100, pct(prevClicks, prevViews)) : null;
  const rateNote = rate === null || prevRate === null ? { note: rate === null ? "no visits yet" : "first week", tone: "muted" as const }
    : rate - prevRate >= 2 ? { note: `up ${rate - prevRate} points`, tone: "ok" as const }
    : prevRate - rate >= 2 ? { note: `down ${prevRate - rate} points`, tone: "bad" as const }
    : { note: "steady", tone: "muted" as const };
  const dailyRate = v.byDay.map((day, i) => (day.count ? Math.round((c.byDay[i].count / day.count) * 100) : 0));
  const topKey = top ? top[0].toLowerCase() : null;

  const igTag = PLATFORMS.find((p) => p.key === "instagram")?.tag ?? "ig";
  const steps: HomeData["steps"] = [
    { done: x.avatar, label: "Add your photo", action: { kind: "link", label: "Add photo", href: `${base}/editor` } },
    { done: x.blocks.length >= 3, label: "Add at least 3 cards", action: { kind: "link", label: "Add cards", href: `${base}/editor` } },
    { done: x.themed, label: "Pick a look", action: { kind: "link", label: "Choose", href: `${base}/editor?mode=design` } },
    { done: x.bios.some((b) => b.platform === "instagram") || x.allViews.some((r) => r.bio_tag === igTag), label: "Put your link in your Instagram bio", action: { kind: "copy", label: "Copy link", text: `${x.url}/${igTag}` } },
    { done: x.everClicked, label: "Get your first click", action: { kind: "share", label: "Share" } },
  ];

  const firstIsVideo = x.blocks[0] && (x.blocks[0].kind === "video" || /youtu|tiktok|vimeo/.test(x.blocks[0].link?.destination ?? ""));
  const idea = x.smartRules === 0 && top
    ? { title: `${pct(top[1], Math.max(1, v.total))}% of your visitors come from ${top[0]}. Greet them and pin your newest ${firstIsVideo ? "video" : "card"}.`, cta: "Set it up in 2 taps", href: `${base}/editor?mode=smart` }
    : x.smartRules === 0
      ? { title: "Show different things to different visitors, like a hello for TikTok fans.", cta: "Try Smart", href: `${base}/editor?mode=smart` }
      : !x.blocks.some((b) => b.kind === "now")
        ? { title: "Tell visitors what you’re up to this week with a Now card.", cta: "Add one", href: `${base}/editor` }
        : { title: "Make a link for each place you share, and see which one works.", cta: "Open Links", href: `${base}/bio-links` };

  return {
    planChip: x.cap !== null ? `${x.planName} · ${fmtNumber(x.used)} of ${fmtNumber(x.cap)} clicks this month` : null,
    cardsLine: `${x.blocks.length} ${x.blocks.length === 1 ? "card" : "cards"} · ${x.themeLabel} theme`,
    steps,
    tiles: [
      { label: "Page views", value: fmtNumber(v.total), spark: v.byDay.map((b) => b.count), ...change(views.length, prevViews) },
      { label: "Link taps", value: fmtNumber(c.total), spark: c.byDay.map((b) => b.count), ...change(clicks.length, prevClicks) },
      { label: "Tap rate", value: rate === null ? "—" : `${rate}%`, spark: dailyRate, ...rateNote },
      { label: "Top place", value: top?.[0] ?? "—", brand: topKey && BRANDS.has(topKey) ? topKey : null,
        note: top ? `${pct(top[1], Math.max(1, v.total))}% of visits` : "shows after a few visits", tone: "muted" },
    ],
    clicks: clicks.slice(0, 5).map((r) => ({
      title: r.link?.title || (r.link?.destination ? hostOf(r.link.destination) : "A link"),
      meta: `${[r.city, r.country ? countryName(r.country) : null].filter(Boolean).join(", ") || "Somewhere"} · ${r.referrer ? `from ${r.referrer}` : "direct"}`,
      ago: shortAgo(r.ts),
      brand: r.link?.destination ? brandKeyForUrl(r.link.destination) : null,
    })),
    idea,
    places: x.bios
      .map((b) => { const p = PLATFORMS.find((q) => q.key === b.platform); return { key: b.platform, label: b.label, abbr: p?.abbr ?? "?", color: p?.color ?? "#6B6A63", visits: tagCounts.get(b.tag) ?? 0 }; })
      .sort((a, b) => b.visits - a.visits).slice(0, 4),
  };
}
