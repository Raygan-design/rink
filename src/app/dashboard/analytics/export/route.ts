import { NextResponse, type NextRequest } from "next/server";
import { parseRange } from "@/lib/analytics";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { csvLine } from "@/lib/csv";
import { shortSource, sourceLabel, tzFromCookie, withDefaultPlaces, type Places } from "@/lib/stats";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/**
 * Download analytics as a spreadsheet (CSV): one line for every view or click in the chosen period.
 * Safe by design: only a signed-in person gets it, only on a plan that includes it, and it reads through
 * that person's own session, so rows that are not theirs cannot come back whatever is typed in the address.
 */
const MAX_ROWS = 50_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const line = csvLine;

const when = (iso: string, tz: string) => {
  try {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    return f.format(new Date(iso)).replace(",", "");
  } catch { return iso; }
};

export async function GET(req: NextRequest) {
  if (!hasSupabase()) return new NextResponse("Not set up", { status: 503 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new NextResponse("Please sign in", { status: 401 });

  const plan = await getPlan(supabase, auth.user.id);
  if (!PLAN_LIMITS[plan].csvExport) return new NextResponse("Downloads are on the Starter plan and above", { status: 403 });

  const q = req.nextUrl.searchParams;
  const kind = q.get("kind") === "link" ? "link" : "page";
  const range = Math.min(parseRange(q.get("range") ?? undefined), PLAN_LIMITS[plan].historyDays);
  const tz = tzFromCookie(req.cookies.get("rink_tz")?.value);
  const since = new Date(Date.now() - range * 86_400_000).toISOString();

  // your tagged places, to name where each visit came from
  const { data: bios } = await supabase.from("bio_links").select("tag,label,platform");
  const places: Places = withDefaultPlaces(new Map((bios ?? []).map((b) => [b.tag as string, { label: b.label as string, platform: b.platform as string }])));

  const cols = "ts,country,city,device,browser,os,referrer,bio_tag,via";
  let body = "";
  let name = "";

  if (kind === "link") {
    const id = q.get("id") ?? "";
    if (!UUID.test(id)) return new NextResponse("Bad link", { status: 400 });
    const { data: link } = await supabase.from("links").select("id,slug").eq("id", id).maybeSingle();
    if (!link) return new NextResponse("Not found", { status: 404 });
    const { data: rows, error } = await supabase.from("clicks").select(cols).eq("link_id", id).gte("ts", since).order("ts", { ascending: false }).limit(MAX_ROWS);
    if (error) return new NextResponse("Could not read your data", { status: 500 });
    body += line(["Date and time (" + tz + ")", "Country", "City", "Device", "Browser", "System", "How they got here", "Opened by"]);
    for (const r of rows ?? []) body += line([when(r.ts, tz), r.country, r.city, r.device, r.browser, r.os, shortSource(sourceLabel({ tag: r.bio_tag, referrer: r.referrer, via: r.via }, places, "place")), r.via === "qr" ? "QR code" : "Link"]);
    name = `rink-${String(link.slug).replace(/[^a-z0-9_-]/gi, "")}-${range}d`;
  } else {
    const { data: page } = await supabase.from("pages").select("id,username").maybeSingle();
    if (!page) return new NextResponse("Not found", { status: 404 });
    const { data: blocks } = await supabase.from("blocks").select("link_id").eq("page_id", page.id).not("link_id", "is", null);
    const ids = (blocks ?? []).map((b) => b.link_id as string);
    const { data: titles } = ids.length ? await supabase.from("links").select("id,title,destination").in("id", ids) : { data: [] };
    const nameOf = new Map((titles ?? []).map((l) => [l.id as string, (l.title as string) || (l.destination as string)]));
    const [views, taps] = await Promise.all([
      supabase.from("page_views").select(cols).eq("page_id", page.id).gte("ts", since).order("ts", { ascending: false }).limit(MAX_ROWS),
      ids.length ? supabase.from("clicks").select(cols + ",link_id").in("link_id", ids).gte("ts", since).order("ts", { ascending: false }).limit(MAX_ROWS) : Promise.resolve({ data: [], error: null }),
    ]);
    if (views.error || taps.error) return new NextResponse("Could not read your data", { status: 500 });
    body += line(["What", "Date and time (" + tz + ")", "Card", "Country", "City", "Device", "Browser", "System", "Where from", "Opened by"]);
    type Row = { ts: string; country: string | null; city: string | null; device: string | null; browser: string | null; os: string | null; referrer: string | null; bio_tag: string | null; via: string | null };
    const all: (Row & { kind: string; card: string })[] = [
      ...((views.data ?? []) as Row[]).map((r) => ({ ...r, kind: "Page view", card: "" })),
      ...((taps.data ?? []) as unknown as (Row & { link_id: string })[]).map((r) => ({ ...r, kind: "Card tap", card: nameOf.get(r.link_id) ?? "" })),
    ];
    all.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    for (const r of all.slice(0, MAX_ROWS)) body += line([r.kind, when(r.ts, tz), r.card, r.country, r.city, r.device, r.browser, r.os, shortSource(sourceLabel({ tag: r.bio_tag, referrer: r.referrer, via: r.via }, places, "platform")), r.via === "qr" ? "QR code" : "Link"]);
    name = `rink-${String(page.username).replace(/[^a-z0-9_-]/gi, "")}-page-${range}d`;
  }

  return new NextResponse("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
