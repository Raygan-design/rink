import Link from "next/link";
import { ArrowUpRight, Check, ChevronRight, MousePointerClick, Palette, Sparkles } from "lucide-react";
import { BrandTile, brandKeyForUrl, PlaceTile } from "@/components/BrandIcon";
import { CopyButton } from "@/components/CopyButton";
import { ShareButton } from "@/components/ShareButton";
import { PublicPage } from "@/components/public/PublicPage";
import { pct, rollup } from "@/lib/analytics";
import { pageUrl } from "@/lib/brand";
import { clicksThisMonth, fmtLimit, getPlan, PLAN_LIMITS, PLAN_NAME } from "@/lib/plan-limits";
import { PLATFORMS } from "@/lib/presets";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import { DEFAULT_THEME, type BlockRow } from "@/lib/types";
import { cx, fmtNumber, hostOf, timeAgo } from "@/lib/utils";

const card = "rounded-[20px] border border-line bg-surface p-5";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const { supabase, page, user } = await requirePage();
  const [{ clicks: allClicks, views: allViews }, { data: blockData }, { data: bioData }, plan, used] = await Promise.all([
    loadEvents(supabase, 14),
    supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position"),
    supabase.from("bio_links").select("platform,label,tag").eq("page_id", page.id),
    getPlan(supabase, user.id),
    clicksThisMonth(supabase, user.id),
  ]);
  const weekAgo = Date.now() - 7 * 86_400_000;
  const inWeek = <T extends { ts: string }>(rows: T[]) => rows.filter((r) => new Date(r.ts).getTime() >= weekAgo);
  const views = inWeek(allViews), clicks = inWeek(allClicks);
  const prevViews = allViews.length - views.length, prevClicks = allClicks.length - clicks.length;
  const blocks = (blockData ?? []) as unknown as BlockRow[];
  const bios = (bioData ?? []) as { platform: string; label: string; tag: string }[];
  const v = rollup(views, 7), c = rollup(clicks, 7);

  const srcCounts = new Map<string, number>();
  for (const r of views) if (r.referrer && !/rinkbio\.com$|vercel\.app$|^localhost$/.test(r.referrer)) srcCounts.set(r.referrer, (srcCounts.get(r.referrer) ?? 0) + 1);
  const topSource = [...srcCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  const tagCounts = new Map<string, number>();
  for (const r of views) if (r.bio_tag) tagCounts.set(r.bio_tag, (tagCounts.get(r.bio_tag) ?? 0) + 1);

  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const delta = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
  const rules = page.smart_rules ?? [];
  const url = pageUrl(page.username);
  const name = page.display_name || page.username;
  const cap = PLAN_LIMITS[plan].clicks;

  const themed = page.theme.bg !== DEFAULT_THEME.bg || page.theme.font !== DEFAULT_THEME.font;
  const steps = [
    { done: Boolean(page.avatar_url), label: "Add your photo", action: <Link href="/dashboard/editor" className="rounded-[10px] bg-subtle px-3 py-1.5 text-xs font-semibold hover:bg-line">Add photo</Link> },
    { done: blocks.length >= 3, label: "Add at least 3 cards", action: <Link href="/dashboard/editor" className="rounded-[10px] bg-subtle px-3 py-1.5 text-xs font-semibold hover:bg-line">Add cards</Link> },
    { done: themed, label: "Pick a look", action: <Link href="/dashboard/editor?mode=design" className="rounded-[10px] bg-subtle px-3 py-1.5 text-xs font-semibold hover:bg-line">Choose</Link> },
    { done: bios.length > 0, label: "Put your link in your Instagram bio", action: <Link href="/dashboard/bio-links" className="rounded-[10px] bg-subtle px-3 py-1.5 text-xs font-semibold hover:bg-line">Get the link</Link> },
    { done: c.total > 0, label: "Get your first click", action: <CopyButton text={url} label="Copy link" className="inline-flex items-center gap-1 rounded-[10px] bg-subtle px-3 py-1.5 text-xs font-semibold hover:bg-line" /> },
  ];
  const doneCount = steps.filter((x) => x.done).length;

  const idea = rules.length === 0 && topSource
    ? { title: `${pct(topSource[1], Math.max(1, v.total))}% of your visitors come from ${topSource[0]}. Greet them and pin what they came for.`, cta: "Set it up", href: "/dashboard/editor?mode=smart" }
    : rules.length === 0
      ? { title: "Show different things to different visitors, like a hello for TikTok fans.", cta: "Try Smart", href: "/dashboard/editor?mode=smart" }
      : !blocks.some((b) => b.kind === "now")
        ? { title: "Tell visitors what you’re up to this week with a Now card.", cta: "Add one", href: "/dashboard/editor" }
        : { title: "Make a link for each place you share, and see which one works.", cta: "Open Links", href: "/dashboard/bio-links" };

  const stats: [string, string, number | null, string][] = [
    ["Page views", fmtNumber(v.total), delta(views.length, prevViews), "people opened your page"],
    ["Link taps", fmtNumber(c.total), delta(clicks.length, prevClicks), "taps on your cards"],
    ["Tap rate", v.total ? `${Math.min(100, pct(c.total, v.total))}%` : "—", null, "of visitors tapped something"],
    ["Top place", topSource?.[0] ?? "—", null, topSource ? `${pct(topSource[1], Math.max(1, v.total))}% of visits` : "shows up after a few visits"],
  ];

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-bold md:text-4xl">{welcome ? `Welcome, ${name}` : `${hello}, ${name}`}</h1>
          <p className="mt-1.5 text-sm text-muted">{welcome ? "Your page is live. Share it to get your first click." : "Here’s how your page did in the last 7 days."}</p>
        </div>
        {cap !== null && (
          <Link href="/dashboard/settings?tab=billing" className="rounded-full bg-subtle px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink">
            {PLAN_NAME[plan]} · {fmtLimit(used)} of {fmtLimit(cap)} clicks this month
          </Link>
        )}
        <ShareButton url={url} name={name} label="Share page" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-5">
          <section className={card}>
            <div className="flex items-center gap-4">
              <div className="relative h-[150px] w-[96px] shrink-0 overflow-hidden rounded-2xl border border-line bg-app">
                <div className="pointer-events-none absolute left-0 top-0 w-[390px] origin-top-left scale-[0.246]" aria-hidden>
                  <PublicPage page={{ id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] }} blocks={blocks} preview />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-0.5 text-[11px] font-semibold text-ok"><i className="block h-1.5 w-1.5 rounded-full bg-ok" /> Live</span>
                <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 block truncate font-display text-lg font-bold hover:underline">{url.replace(/^https?:\/\//, "")}</a>
                <p className="text-xs text-muted">{blocks.length} {blocks.length === 1 ? "card" : "cards"} · {page.layout === "bento" ? "Bento" : page.layout === "list" ? "List" : "Featured"} layout</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Link href="/dashboard/editor" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-[13px] font-semibold text-white hover:opacity-90"><Palette size={15} /> Edit page</Link>
              <CopyButton text={url} label="Copy" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-[13px] font-semibold hover:bg-subtle" />
              <ShareButton url={url} name={name} kind="ghost" label="QR" qr />
            </div>
          </section>

          {doneCount < steps.length && (
            <section className={card}>
              <div className="flex items-center"><h2 className="text-[15px] font-semibold">Finish setting up</h2><span className="ml-auto text-xs text-muted">{doneCount} of {steps.length}</span></div>
              <div className="mb-2 mt-3 h-1.5 rounded-full bg-subtle"><div className="h-full rounded-full bg-accent" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
              <ul>
                {steps.map((s) => (
                  <li key={s.label} className="flex items-center gap-3 py-2">
                    {s.done ? <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-ok text-white"><Check size={13} strokeWidth={3} /></span> : <span className="h-[22px] w-[22px] shrink-0 rounded-full border-2 border-line" />}
                    <span className={cx("min-w-0 flex-1 text-[13px]", s.done ? "text-muted" : "font-semibold")}>{s.label}</span>
                    {!s.done && s.action}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-5">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {stats.map(([label, value, d, note]) => (
              <div key={label} className="rounded-[20px] border border-line bg-surface p-4">
                <p className="text-xs font-medium text-muted">{label}</p>
                <p className="mt-1.5 flex items-center gap-2 truncate font-display text-2xl font-bold">{value}
                  {d !== null && <span className={cx("rounded-full px-2 py-0.5 font-sans text-[11px] font-semibold", d >= 0 ? "bg-ok-soft text-ok" : "bg-[#FEF3F2] text-danger")}>{d >= 0 ? "+" : ""}{d}%</span>}
                </p>
                <p className="mt-1 text-[11px] text-muted">{note}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <section className={card}>
              <div className="mb-2 flex items-center gap-2">
                <h2 className="text-[15px] font-semibold">Live clicks</h2>
                {clicks.length > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-ok-soft px-2 py-0.5 text-[10px] font-semibold text-ok"><i className="block h-1.5 w-1.5 animate-pulse rounded-full bg-ok" /> live</span>}
                <Link href="/dashboard/analytics" className="ml-auto text-xs font-semibold text-muted hover:text-ink">See all in Insights</Link>
              </div>
              {clicks.length === 0 ? (
                <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
                  <MousePointerClick size={26} className="text-muted/60" />
                  <p className="text-sm font-semibold">Clicks will show up here</p>
                  <p className="max-w-xs text-xs text-muted">With where people came from, where they are and when.</p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {clicks.slice(0, 7).map((r, i) => {
                    const brand = r.link?.destination ? brandKeyForUrl(r.link.destination) : null;
                    return (
                      <li key={i} className="flex items-center gap-3 py-2.5">
                        {brand ? <BrandTile k={brand} size={30} radius={9} /> : <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-accent-soft text-accent"><ArrowUpRight size={15} /></span>}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold">{r.link?.title || (r.link?.destination ? hostOf(r.link.destination) : "A link")}</span>
                          <span className="block truncate text-xs text-muted">{[r.city, r.country].filter(Boolean).join(", ") || "Somewhere"} · {r.referrer && !/rinkbio\.com$|vercel\.app$/.test(r.referrer) ? `from ${r.referrer}` : "opened directly"}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted">{timeAgo(r.ts)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <div className="space-y-5">
              <section className="rounded-[20px] bg-ink p-5 text-white">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-accent"><Sparkles size={14} /> Idea for you</p>
                <p className="mt-2.5 font-display text-[17px] font-bold leading-snug">{idea.title}</p>
                <Link href={idea.href} className="mt-4 inline-flex items-center gap-1 rounded-xl bg-accent px-3.5 py-2 text-[13px] font-semibold">{idea.cta} <ChevronRight size={14} /></Link>
              </section>
              <section className={card}>
                <div className="flex items-center"><h2 className="text-sm font-semibold">Where you share</h2><Link href="/dashboard/bio-links" className="ml-auto text-xs font-semibold text-muted hover:text-ink">Open</Link></div>
                {bios.length === 0 ? (
                  <p className="mt-2 text-xs leading-relaxed text-muted">Use a different link in your Instagram, TikTok and YouTube bios to see which place brings people.</p>
                ) : (
                  <ul className="mt-2.5 space-y-2">
                    {bios.slice(0, 4).map((b) => {
                      const p = PLATFORMS.find((x) => x.key === b.platform);
                      return (
                        <li key={b.tag} className="flex items-center gap-2.5">
                          <PlaceTile k={b.platform} size={24} abbr={p?.abbr} color={p?.color} />
                          <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{b.label}</span>
                          <span className="text-[13px] font-semibold">{fmtNumber(tagCounts.get(b.tag) ?? 0)} visits</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
