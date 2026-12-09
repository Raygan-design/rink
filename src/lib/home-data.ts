import { brandKeyForUrl } from "@/components/BrandIcon";
import type { HomeData, HomeMoney } from "@/components/dashboard/HomeScreen";
import type { Summary } from "@/lib/invoice-summary";
import { money, moneyCompact } from "@/lib/invoices";
import { pct, rollup } from "@/lib/analytics";
import { groupSources, MIN_CHANGE_BASE, type HomeStats } from "@/lib/stats";
import { PLATFORMS } from "@/lib/presets";
import type { BlockRow } from "@/lib/types";
import { compactNumber, countryName, fmtNumber, hostOf, shortAgo } from "@/lib/utils";

type Ev = { ts: string; referrer: string | null; bio_tag: string | null; city: string | null; country: string | null };
type Click = Ev & { link?: { title: string; destination?: string } | null };

/** The Invoices card and the two money tiles on Home, from the invoice summary. */
export function homeMoney(s: Summary | null, o: { failed?: boolean; any?: boolean } = {}): { money: HomeMoney; tiles: HomeData["tiles"] } {
  const FAILED = "Couldn't load this right now. Refresh to try again.";
  if (o.failed) {
    return {
      money: { any: false, failed: true, paid: "—", waiting: "—", late: "—", parts: { paid: 0, waiting: 0, late: 0 }, owing: [], others: [] },
      tiles: [
        { label: "Money in this month", value: "—", note: FAILED },
        { label: "Waiting to be paid", value: "—", note: FAILED },
      ],
    };
  }
  const others = s?.others ?? [];
  const m = (n: number) => (s ? money(s.currency, n) : "—");
  const mc = (n: number) => (s ? moneyCompact(s.currency, n) : "—");
  const onTime = s ? Math.max(0, s.waiting - s.overdue) : 0;
  const total = s ? s.paidThisMonth + s.waiting : 0;
  const lateCount = s?.overdueCount ?? 0;
  return {
    money: {
      any: Boolean(s && (o.any || s.allTime > 0 || s.waitingCount > 0 || s.owing.length > 0)), others,
      paid: m(s?.paidThisMonth ?? 0), waiting: m(onTime), late: m(s?.overdue ?? 0),
      parts: total ? { paid: s!.paidThisMonth / total, waiting: onTime / total, late: s!.overdue / total } : { paid: 0, waiting: 0, late: 0 },
      owing: (s?.owing ?? []).map((o) => ({ id: o.id, name: o.name, when: o.when, late: o.late, amount: m(o.amount) })),
    },
    tiles: [
      { label: "Money in this month", value: mc(s?.paidThisMonth ?? 0), full: m(s?.paidThisMonth ?? 0),
        ...(s && s.change !== null
          ? { delta: { text: `${s.change >= 0 ? "+" : ""}${s.change}%`, good: s.change >= 0, after: "vs last month" } }
          : { note: "Marked paid on your invoices" }),
        ...(others.length ? { foot: `+ ${others.join(", ")} in ${others.length === 1 ? "another currency" : "other currencies"}` } : {}) },
      { label: "Waiting to be paid", value: mc(s?.waiting ?? 0), full: m(s?.waiting ?? 0),
        note: s?.waitingCount ? `${s.waitingCount === 1 ? "1 invoice" : `${s.waitingCount} invoices`}${lateCount ? ` · ${lateCount} late` : ""}` : "Nothing out right now",
        noteTone: lateCount ? "bad" : "muted" },
    ],
  };
}

/** Turns the last month of visits and taps into what Home shows. Also used by the sample data. */
export function homeData(x: {
  allViews: Ev[]; allClicks: Click[]; blocks: BlockRow[]; bios: { platform: string; label: string; tag: string }[];
  url: string; everClicked: boolean; avatar: boolean; themed: boolean;
  smartRules: number; themeLabel: string; base?: string;
  /** exact totals from the database (migration 0012); without them Home counts from the recent rows */
  stats?: HomeStats;
  /** how many days back the plan may look (locks the chart tabs); leave out for all open */
  historyDays?: number;
  /** the events could not be loaded: say so instead of showing zeros */
  eventsFailed?: boolean;
}): Omit<HomeData, "title" | "url" | "name" | "page" | "blocks" | "money"> {
  const base = x.base ?? "/dashboard";
  const weekAgo = Date.now() - 7 * 86_400_000;
  const inWeek = <T extends { ts: string }>(rows: T[]) => rows.filter((r) => new Date(r.ts).getTime() >= weekAgo);
  const twoWeeks = Date.now() - 14 * 86_400_000;
  // "Card taps" are taps on the cards on your page; clicks on links you shortened yourself are not card taps
  const cardIds = new Set(x.blocks.map((b) => b.link_id).filter(Boolean));
  const cardClicks = x.allClicks.filter((r) => r.link && cardIds.has((r.link as { id?: string }).id ?? ""));
  const views = inWeek(x.allViews), clicks = inWeek(cardClicks), feed = inWeek(x.allClicks);
  const prevWeek = <T extends { ts: string }>(rows: T[]) => rows.filter((r) => { const t = new Date(r.ts).getTime(); return t < weekAgo && t >= twoWeeks; }).length;
  const prevViews = prevWeek(x.allViews), prevClicks = prevWeek(cardClicks);
  const v = rollup(views as never, 7), c = rollup(clicks as never, 7);

  const S = x.stats;
  // exact numbers when the database has them; otherwise counted from the recent rows
  const viewsTotal = S ? Number(S.week.views) : v.total, tapsTotal = S ? Number(S.week.taps) : c.total;
  const prevViewsN = S ? Number(S.week.previous_views) : prevViews, prevTapsN = S ? Number(S.week.previous_taps) : prevClicks;

  const srcCounts = new Map<string, number>();
  for (const r of views) if (r.referrer) srcCounts.set(r.referrer, (srcCounts.get(r.referrer) ?? 0) + 1);
  // where visitors come from: your tagged links, QR codes and other apps all count (the same as Insights)
  const statTop = S ? groupSources(S.week.sources, S.places, "platform").filter((g) => g.label !== "Opened your link directly" && g.label !== "QR code")[0] : undefined;
  const top = S ? (statTop ? ([statTop.label, statTop.n] as [string, number]) : undefined) : [...srcCounts.entries()].sort((a, b) => b[1] - a[1])[0];

  const change = (now: number, before: number, none = "No visits yet"): Pick<HomeData["tiles"][number], "delta" | "note"> => {
    if (x.eventsFailed && !S) return { note: "Couldn't load this right now. Refresh to try again." };
    if (before <= 0) return { note: now > 0 ? "Your first week" : none };
    // a handful of visits is too few for a percentage: say the plain numbers
    if (before < MIN_CHANGE_BASE) return { note: now === before ? `Same as last week (${before})` : `${now > before ? "Up" : "Down"} from ${before} last week` };
    const p = Math.round(((now - before) / before) * 100);
    return { delta: { text: `${p >= 0 ? "+" : ""}${p}%`, good: p >= 0, after: "vs last week" } };
  };
  // the chart: the last 30 days
  const v30 = rollup(x.allViews as never, 30), c30 = rollup(cardClicks as never, 30);
  const days = S
    ? (S.month.series ?? S.month.days ?? []).map((d) => ({ label: new Date(d.d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }), visits: Number(d.views), taps: Number(d.taps) }))
    : v30.byDay.map((dv, i) => ({ label: dv.label.replace(/^(\w+) (\d+)$/, "$2 $1"), visits: dv.count, taps: c30.byDay[i]?.count ?? 0 }));
  // top card this week
  const perCard = new Map<string, number>();
  for (const r of clicks) { const t = r.link?.title || (r.link?.destination ? hostOf(r.link.destination) : ""); if (t) perCard.set(t, (perCard.get(t) ?? 0) + 1); }
  const topCard = S
    ? (S.week.top_cards[0] ? ([S.cards.get(S.week.top_cards[0].link_id)?.title ?? "A card", Number(S.week.top_cards[0].n)] as [string, number]) : undefined)
    : [...perCard.entries()].sort((a, b) => b[1] - a[1])[0];

  const igTag = PLATFORMS.find((p) => p.key === "instagram")?.tag ?? "ig";
  const steps: HomeData["steps"] = [
    { done: x.avatar, label: "Add your photo", action: { kind: "link", label: "Add photo", href: `${base}/editor` } },
    { done: x.blocks.length >= 3, label: "Add at least 3 cards", action: { kind: "link", label: "Add cards", href: `${base}/editor` } },
    { done: x.themed, label: "Pick a look", action: { kind: "link", label: "Choose", href: `${base}/editor?mode=design` } },
    { done: x.bios.some((b) => b.platform === "instagram") || x.allViews.some((r) => r.bio_tag === igTag) || (S?.month.sources ?? []).some((r) => r.tag === igTag), label: "Put your link in your Instagram bio", action: { kind: "copy", label: "Copy link", text: `${x.url}/${igTag}` } },
    { done: x.everClicked, label: "Get your first click", action: { kind: "share", label: "Share" } },
  ];

  const firstIsVideo = x.blocks[0] && (x.blocks[0].kind === "video" || /youtu|tiktok|vimeo/.test(x.blocks[0].link?.destination ?? ""));
  const idea = x.smartRules === 0 && top
    ? { title: `${pct(top[1], Math.max(1, viewsTotal))}% of your visitors come from ${top[0]}. Greet them and pin your newest ${firstIsVideo ? "video" : "card"}.`, cta: "Set it up in 2 taps", href: `${base}/editor?mode=smart` }
    : x.smartRules === 0
      ? { title: "Show different things to different visitors, like a hello for TikTok fans.", cta: "Try Smart", href: `${base}/editor?mode=smart` }
      : !x.blocks.some((b) => b.kind === "now")
        ? { title: "Tell visitors what you’re up to this week with a Now card.", cta: "Add one", href: `${base}/editor` }
        : { title: "Shorten any link and see who clicks it: when, where from and on what.", cta: "Open Link shortener", href: `${base}/links` };

  return {
    cardsLine: `${x.blocks.length} ${x.blocks.length === 1 ? "card" : "cards"} · ${x.themeLabel} look`,
    topCard: topCard ? `${topCard[0]} · ${fmtNumber(topCard[1])}` : null,
    topPlace: top ? `${top[0]} · ${pct(top[1], Math.max(1, viewsTotal))}%` : null,
    days,
    maxDays: x.historyDays,
    steps,
    tiles: [
      { label: "Page views", value: x.eventsFailed && !S ? "—" : compactNumber(viewsTotal), full: fmtNumber(viewsTotal), ...change(viewsTotal, prevViewsN) },
      { label: "Card taps", value: x.eventsFailed && !S ? "—" : compactNumber(tapsTotal), full: fmtNumber(tapsTotal), ...change(tapsTotal, prevTapsN, "No taps yet") },
    ],
    clicksFailed: Boolean(x.eventsFailed),
    fresh: Boolean(feed[0] && Date.now() - new Date(feed[0].ts).getTime() < 10 * 60_000),
    clicks: feed.slice(0, 5).map((r) => ({
      title: r.link?.title || (r.link?.destination ? hostOf(r.link.destination) : "A link"),
      meta: `${[r.city, r.country ? countryName(r.country) : null].filter(Boolean).join(", ") || "Somewhere"} · ${r.referrer ? `from ${r.referrer}` : "direct"}`,
      ago: shortAgo(r.ts),
      brand: r.link?.destination ? brandKeyForUrl(r.link.destination) : null,
    })),
    idea,
  };
}
