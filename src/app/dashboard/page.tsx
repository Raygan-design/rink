import Link from "next/link";
import { Check, ChevronRight, ExternalLink, MousePointerClick } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { Card, Chip, Empty, LinkButton, PageHeader, Stat } from "@/components/ui";
import { pct, rollup } from "@/lib/analytics";
import { pageUrl, shortUrl } from "@/lib/brand";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import { fmtNumber, timeAgo } from "@/lib/utils";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const { supabase, page } = await requirePage();
  const { clicks, views } = await loadEvents(supabase, 7);
  const [{ count: blockCount }, { count: bioCount }] = await Promise.all([
    supabase.from("blocks").select("id", { count: "exact", head: true }).eq("page_id", page.id),
    supabase.from("bio_links").select("id", { count: "exact", head: true }).eq("page_id", page.id),
  ]);

  const v = rollup(views, 7), c = rollup(clicks, 7);
  const tagCounts = new Map<string, number>();
  for (const r of views) if (r.bio_tag) tagCounts.set(r.bio_tag, (tagCounts.get(r.bio_tag) ?? 0) + 1);
  const topTag = [...tagCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  const url = pageUrl(page.username);
  const checklist = [
    { done: Boolean(page.avatar_url && page.bio), label: "Add your photo and bio", href: "/dashboard/editor", cta: "Page" },
    { done: (blockCount ?? 0) > 0, label: "Add your first links", href: "/dashboard/editor", cta: "Page" },
    { done: (bioCount ?? 0) > 0, label: "Add your link to your Instagram bio", href: "/dashboard/bio-links", cta: "Bio links" },
    { done: c.total > 0, label: "Get your first click", href: "/dashboard/editor", cta: "Share" },
  ];
  const doneCount = checklist.filter((x) => x.done).length;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={welcome ? `Welcome, ${page.display_name || page.username}` : `Hi, ${page.display_name || page.username}`}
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
        <Stat label="Page views" value={fmtNumber(v.total)} />
        <Stat label="Link clicks" value={fmtNumber(c.total)} />
        <Stat label="Click rate" value={v.total ? `${pct(c.total, v.total)}%` : "—"} />
        <Stat label="Top bio link" value={topTag ?? "—"} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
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
      </div>
    </div>
  );
}
