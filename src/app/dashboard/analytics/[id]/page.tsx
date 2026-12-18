import { notFound } from "next/navigation";
import { BRAND, brandKeyForUrl } from "@/components/BrandIcon";
import { LinkDataScreen } from "@/components/links/LinkDataScreen";
import { sinceIso } from "@/lib/analytics";
import { shortUrl } from "@/lib/brand";
import { buildLinkData } from "@/lib/insights";
import { loadLinkStatsFor, loadPlaces, viewerTimeZone } from "@/lib/stats-load";
import { buildControls, limitTable, hasFilters, parseFilters, parseSelection, planNeeded, todayIn, type Params } from "@/lib/range";
import { mapLinkStats, withoutQr } from "@/lib/stats";
import { filtersAllowedFor } from "@/lib/plan-limits";
import { planNow } from "@/lib/plan-switch-server";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { hostOf, shortAgo } from "@/lib/utils";

export const metadata = { title: "Link shortener" };

export default async function LinkAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Params & { error?: string; export?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, user, page } = await requirePage();
  const { plan, on, limits } = await planNow(supabase, user.id);
  const table = limitTable(on); // the same limits the database uses (never the app switch alone)
  const maxDays = limits.historyDays;
  const tz = await viewerTimeZone();
  const today = todayIn(tz);
  // the period asked for in the address; one the plan cannot open becomes the last 7 days, with a note saying why
  const { sel, blocked } = parseSelection(sp, plan, today, table);
  // Free has no filters: any in the address are dropped (the database refuses them too) and the Filter button shows locked
  const filtersLocked = !filtersAllowedFor(plan, on);
  // QR scan numbers are a Pro feature once paid plans are on: no QR filter, no QR counts from the server
  const qrOpen = !on || plan !== "free";
  const askedFilters = parseFilters(sp, qrOpen);
  const qrAsked = sp.src === "qr" && !qrOpen;
  const filters = filtersLocked ? {} : askedFilters;
  const cleanSp = filtersLocked ? { ...sp, src: undefined, country: undefined, device: undefined, city: undefined, browser: undefined, os: undefined } : qrAsked ? { ...sp, src: undefined } : sp;
  const controls = { ...buildControls(`/dashboard/analytics/${id}`, cleanSp, sel, plan, today, undefined, table), filtersLocked };
  const exportNote = sp.export === "plan" ? "Pro feature: downloading your insights. Upgrade to Pro to get the spreadsheet." : sp.export === "empty" ? "No rows for these filters, so there is nothing to download." : undefined;
  const filterNote = filtersLocked && hasFilters(askedFilters) ? "Insight filters come with Starter. Showing everything instead." : qrAsked ? "QR scan numbers come with Starter. Showing everything instead." : undefined;
  const notice = filterNote ?? (blocked ? `${blocked.label} comes with ${planNeeded(blocked, today, table)}. Showing the last 7 days instead.` : exportNote);
  const range = [7, 30, 90].includes(sel.days ?? 0) ? (sel.days as number) : 7;
  // the exact way (migrations 0012 to 0014); null until they have been run
  const rawAll = await loadLinkStatsFor(supabase, id, sel, filters, tz);
  const raw = rawAll && !qrOpen ? withoutQr(rawAll) : rawAll;
  const [{ data }, { count: onPage }, places, events, prev] = await Promise.all([
    supabase.from("links").select("*").eq("id", id).maybeSingle(),
    supabase.from("blocks").select("id", { count: "exact", head: true }).eq("link_id", id),
    loadPlaces(supabase, page.id),
    raw ? Promise.resolve({ clicks: [] as Awaited<ReturnType<typeof loadEvents>>["clicks"], capped: false }) : loadEvents(supabase, range, id),
    // the period before, only to say "+12% vs last week" (older way)
    raw ? Promise.resolve({ count: 0 }) : supabase.from("clicks").select("ts", { count: "exact", head: true }).eq("link_id", id).gte("ts", sinceIso(range * 2)).lt("ts", sinceIso(range)),
  ]);
  if (!data) notFound();
  const link = data as LinkRow;
  const stats = raw
    ? mapLinkStats(raw, { places, ago: shortAgo, canExport: limits.csvExport, exportHref: `/dashboard/analytics/export?${new URLSearchParams({ kind: "link", id, ...Object.fromEntries(((filtersLocked ? ["range", "from", "to"] : ["range", "from", "to", "src", "country", "device", "city", "browser", "os"]) as ("range" | "from" | "to" | "src" | "country" | "device" | "city" | "browser" | "os")[]).filter((k) => sp[k]).map((k) => [k, sp[k]!])) })}`, sel, today, filters })
    : buildLinkData({ clicks: events.clicks, range, prevClicks: range * 2 <= maxDays ? prev.count ?? 0 : null, places: new Map([...places].map(([k, v]) => [k, { label: v.label }])), ago: shortAgo });
  const expired = !!(link.expires_at && new Date(link.expires_at).getTime() < Date.now());
  const made = new Date(link.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz });

  return (
    <LinkDataScreen qrLocked={!qrOpen} error={sp.error} notice={notice ?? (events.capped ? `Showing the newest ${events.clicks.length.toLocaleString("en-US")} taps. Pick a shorter period to see everything.` : undefined)} controls={raw?.options ? controls : undefined} d={{
      id: link.id,
      title: link.title || hostOf(link.destination),
      tile: brandKeyForUrl(link.destination),
      short: shortUrl(link.slug),
      slug: link.slug,
      line: `Goes to ${link.destination.replace(/^https?:\/\/(www\.)?/, "")} · ${onPage ? "On your page · " : ""}Made ${made}`,
      status: expired ? "Expired" : link.active ? "Active" : "Paused",
      protected: !!link.password_hash,
      range, maxDays,
      ...stats,
    }} />
  );
}
