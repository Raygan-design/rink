import Link from "next/link";
import { AtSign, Check, ChevronRight, Clock, ExternalLink, MousePointerClick, Sparkles } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { PublicPage } from "@/components/public/PublicPage";
import { Card, Chip, Empty, LinkButton, PageHeader } from "@/components/ui";
import { pct, rollup } from "@/lib/analytics";
import { pageUrl, shortUrl } from "@/lib/brand";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import type { BlockRow } from "@/lib/types";
import { cx, fmtNumber, timeAgo } from "@/lib/utils";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const { supabase, page } = await requirePage();
  const { clicks: allClicks, views: allViews } = await loadEvents(supabase, 14);
  const weekAgo = Date.now() - 7 * 86_400_000;
  const inWeek = <T extends { ts: string }>(rows: T[]) => rows.filter((r) => new Date(r.ts).getTime() >= weekAgo);
  const views = inWeek(allViews), clicks = inWeek(allClicks);
  const prevViews = allViews.length - views.length, prevClicks = allClicks.length - clicks.length;
  const { data: blockData } = await supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position");
  const blocks = (blockData ?? []) as unknown as BlockRow[];
  const [{ count: blockCount }, { count: bioCount }] = await Promise.all([
    supabase.from("blocks").select("id", { count: "exact", head: true }).eq("page_id", page.id),
    supabase.from("bio_links").select("id", { count: "exact", head: true }).eq("page_id", page.id),
  ]);

  const v = rollup(views, 7), c = rollup(clicks, 7);
  const tagCounts = new Map<string, number>();
  for (const r of views) if (r.bio_tag) tagCounts.set(r.bio_tag, (tagCounts.get(r.bio_tag) ?? 0) + 1);
  const topTag = [...tagCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const srcCounts = new Map<string, number>();
  for (const r of views) if (r.referrer) srcCounts.set(r.referrer, (srcCounts.get(r.referrer) ?? 0) + 1);
  const topSource = [...srcCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const delta = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
  const rules = page.smart_rules ?? [];

  const url = pageUrl(page.username);
  const checklist = [
    { done: Boolean(page.avatar_url && page.bio), label: "Add your photo and bio", href: "/dashboard/editor", cta: "Page" },
    { done: (blockCount ?? 0) > 0, label: "Add your first links", href: "/dashboard/editor", cta: "Page" },
    { done: (bioCount ?? 0) > 0, label: "Add your link to your Instagram bio", href: "/dashboard/bio-links", cta: "Bio links" },
    { done: rules.length > 0, label: "Greet visitors with a Smart page rule", href: "/dashboard/smart", cta: "Smart page" },
    { done: c.total > 0, label: "Get your first click", href: "/dashboard/editor", cta: "Share" },
  ];
  const ideas = [
    ...(!blocks.some((b) => b.kind === "now") ? [{ icon: Clock, title: "Add a Now tile", body: "Tell visitors what you're up to this week.", href: "/dashboard/editor" }] : []),
    ...(rules.length === 0 ? [{ icon: Sparkles, title: topSource ? `Greet your ${topSource} visitors` : "Greet visitors differently", body: topSource ? "Show them the thing they came for." : "Show different things to different people.", href: "/dashboard/smart" }] : []),
    ...((bioCount ?? 0) === 0 ? [{ icon: AtSign, title: "Tag your Instagram bio link", body: "See exactly how many people it brings.", href: "/dashboard/bio-links" }] : []),
  ];
  const doneCount = checklist.filter((x) => x.done).length;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={welcome ? `Welcome, ${page.display_name || page.username}` : `${hello}, ${page.display_name || page.username}`}
        sub={welcome ? "Your page is live. Share it to get your first click." : "Here's how your page did in the last 7 days."}
        actions={<LinkButton href={url} kind="ghost"><ExternalLink size={16} /> View my page</LinkButton>}
      />

      {(welcome || (v.total === 0 && c.total === 0)) && (
        <div className="mb-5 flex flex-wrap items-center gap-4 rounded-[20px] bg-gradient-to-br from-accent to-[#C2410C] p-6 text-white">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-bold">Share your link to get your first click</h2>
            <p className="mt-1 text-sm text-white/80">Put it in your Instagram bio, TikTok bio or WhatsApp status. Tag each one under Bio links to see which works.</p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-white p-2 pl-4 text-ink">
            <span className="font-display text-base font-bold">{url.replace(/^https?:\/\//, "")}</span>
            <CopyButton text={url} label="Copy" className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-white" />
          </div>
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {([["Page views", fmtNumber(v.total), delta(views.length, prevViews)], ["Link clicks", fmtNumber(c.total), delta(clicks.length, prevClicks)], ["Click rate", v.total ? `${pct(c.total, v.total)}%` : "—", null], ["Top bio link", topTag ?? "—", null]] as const).map(([label, value, d]) => (
          <div key={label} className="rounded-[20px] border border-line bg-surface p-5">
            <p className="text-[13px] font-medium text-muted">{label}</p>
            <p className="mt-2 flex items-center gap-2 font-display text-3xl font-bold">{value}
              {d !== null && <span className={cx("rounded-full px-2 py-0.5 font-sans text-[11px] font-semibold", d >= 0 ? "bg-ok-soft text-ok" : "bg-[#FEF3F2] text-danger")}>{d >= 0 ? "+" : ""}{d}%</span>}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Get set up" sub={`${doneCount} of ${checklist.length} done`}>
          <div className="mb-4 h-2 rounded-full bg-subtle"><div className="h-full rounded-full bg-accent" style={{ width: `${(doneCount / checklist.length) * 100}%` }} /></div>
          <ul className="space-y-1">
            {checklist.map((i) => (
              <li key={i.label} className="flex items-center gap-3 py-2">
                {i.done ? <span className="grid h-6 w-6 place-items-center rounded-full bg-ok text-white"><Check size={14} strokeWidth={3} /></span> : <span className="h-6 w-6 rounded-full border-2 border-line" />}
                <span className={`flex-1 text-sm ${i.done ? "text-muted" : "font-semibold"}`}>{i.label}</span>
                {!i.done && <Link href={i.href} className="inline-flex items-center gap-1 rounded-[10px] bg-app px-3 py-1.5 text-xs font-semibold">{i.cta} <ChevronRight size={13} /></Link>}
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Your page" sub="Live" action={<Link href="/dashboard/editor" className="text-xs font-semibold text-accent">Edit</Link>} className="row-span-2">
          <div className="relative mx-auto h-[300px] w-full max-w-[300px] overflow-hidden rounded-[20px] bg-app">
            <div className="pointer-events-none absolute left-1/2 top-0 w-[390px] origin-top -translate-x-1/2 scale-[0.74]" aria-hidden>
              <PublicPage page={{ id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] }} blocks={blocks} preview />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-1 rounded-xl bg-app py-2 pl-3.5 pr-1.5">
            <span className="min-w-0 flex-1 truncate font-display text-sm font-bold">{url.replace(/^https?:\/\//, "")}</span>
            <CopyButton text={url} />
          </div>
        </Card>

        <Card title="Latest clicks" sub={clicks.length ? "Live" : "Nothing yet"} action={clicks.length ? <Link href="/dashboard/analytics" className="text-xs font-semibold text-accent">See all</Link> : null}>
          {clicks.length === 0 ? (
            <Empty icon={<MousePointerClick size={28} />} title="Clicks will show up here" body="With where they came from, the device and the time." />
          ) : (
            <ul className="space-y-3">
              {clicks.slice(0, 6).map((r, i) => (
                <li key={i} className="flex items-center gap-3 text-sm">
                  <span className="w-16 shrink-0 text-xs font-semibold">{timeAgo(r.ts)}</span>
                  {r.link && <Chip>{shortUrl(r.link.slug).replace(/^https?:\/\//, "")}</Chip>}
                  <span className="ml-auto truncate text-xs text-muted">{[r.city, r.country].filter(Boolean).join(", ") || "Unknown"} · {r.referrer ?? "Direct"}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {ideas.length > 0 && (
          <Card title="Ideas for you" className="lg:col-span-2">
            <ul className="grid gap-2.5 md:grid-cols-3">
              {ideas.map((i) => (
                <li key={i.title}>
                  <Link href={i.href} className="flex h-full items-center gap-3 rounded-2xl bg-app p-3.5 hover:bg-subtle">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><i.icon size={18} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{i.title}</span><span className="block text-xs text-muted">{i.body}</span></span>
                    <ChevronRight size={16} className="text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
