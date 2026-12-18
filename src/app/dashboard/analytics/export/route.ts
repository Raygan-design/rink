import { NextResponse, type NextRequest } from "next/server";
import { getPlan } from "@/lib/plan-limits";
import { effectiveLimits } from "@/lib/plan-switch-server";
import { csvLine } from "@/lib/csv";
import { addDays, parseFilters, parseSelection, startOfDayIso, todayIn, type Filters, type Params } from "@/lib/range";
import { shortSource, sourceLabel, tzFromCookie, withDefaultPlaces, type Places } from "@/lib/stats";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/**
 * Download analytics as a spreadsheet (CSV): one line for every view or click in the chosen period.
 * Safe by design: only a signed-in person gets it, only on a plan that includes it, and it reads through
 * that person's own session, so rows that are not theirs cannot come back whatever is typed in the address.
 */
const MAX_ROWS = 50_000;
const PAGE = 1000; // the database hands back at most 1,000 rows at a time, so read in pages until all of it (or MAX_ROWS) is in

/** Reads newest-first rows page by page. `make` gives a fresh, ordered query that takes a row range. */
async function readAll<T>(make: () => { range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }> }): Promise<{ data: T[]; error: unknown }> {
  const all: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await make().range(from, Math.min(from + PAGE, MAX_ROWS) - 1);
    if (error) return { data: all, error };
    all.push(...(data ?? []));
    if ((data ?? []).length < PAGE) break;
  }
  return { data: all, error: null };
}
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
  const q = req.nextUrl.searchParams;
  /** back to the screen the owner came from, with a plain-words note, instead of saving an error message as a file */
  const backWith = (why: "plan" | "empty") => {
    const id = q.get("id") ?? "";
    const base = q.get("kind") === "link" && UUID.test(id) ? `/dashboard/analytics/${id}` : "/dashboard/analytics";
    const keep = new URLSearchParams();
    for (const k of ["range", "from", "to", "src", "country", "device", "city", "browser", "os"]) { const v = q.get(k); if (v) keep.set(k, v); }
    keep.set("export", why);
    return NextResponse.redirect(new URL(`${base}?${keep}`, req.url), 303);
  };
  if (!(await effectiveLimits(plan)).csvExport) return backWith("plan");

  const kind = q.get("kind") === "link" ? "link" : "page";
  const tz = tzFromCookie(req.cookies.get("rink_tz")?.value);
  const params: Params = Object.fromEntries(["range", "from", "to", "src", "country", "device", "city", "browser", "os"].map((k) => [k, q.get(k) ?? undefined]));
  // the same period and filters as on screen, and the plan decides how far back (a refused period becomes 7 days)
  const { sel } = parseSelection(params, plan, todayIn(tz));
  const filters = parseFilters(params);
  const since = sel.from ? startOfDayIso(sel.from, tz) : null;
  const until = startOfDayIso(addDays(sel.to, 1), tz);
  const range = sel.days ?? 0;
  /** the period and the filters, as conditions on a query of clicks or page views */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const within = <Q extends { gte: any; lt: any; eq: any; is: any }>(query: Q, f: Filters): Q => {
    let x = query.lt("ts", until);
    if (since) x = x.gte("ts", since);
    if (f.country) x = x.eq("country", f.country);
    if (f.device) x = x.eq("device", f.device);
    if (f.city) x = x.eq("city", f.city);
    if (f.browser) x = x.eq("browser", f.browser);
    if (f.os) x = x.eq("os", f.os);
    if (f.via) x = x.eq("via", f.via);
    if (f.tag) x = x.eq("bio_tag", f.tag);
    if (f.referrer) x = x.eq("referrer", f.referrer);
    if (f.direct) x = x.is("bio_tag", null).is("referrer", null).eq("via", "link");
    return x;
  };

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
    const { data: rows, error } = await readAll<Record<string, string | null>>(() => within(supabase.from("clicks").select(cols).eq("link_id", id), filters).order("ts", { ascending: false }) as never);
    if (error) return new NextResponse("Could not read your data", { status: 500 });
    if (!(rows ?? []).length) return backWith("empty");
    body += line(["Date and time (" + tz + ")", "Country", "City", "Device", "Browser", "System", "Source", "Opened by"]);
    for (const r of rows ?? []) body += line([when(r.ts as string, tz), r.country, r.city, r.device, r.browser, r.os, shortSource(sourceLabel({ tag: r.bio_tag, referrer: r.referrer, via: r.via }, places, "place")), r.via === "qr" ? "QR code" : "Link"]);
    name = `rink-${String(link.slug).replace(/[^a-z0-9_-]/gi, "")}-${range ? range + "d" : "all-time"}`;
    if ((rows ?? []).length >= MAX_ROWS) body += line(["Note", "Only the newest " + MAX_ROWS.toLocaleString("en-US") + " rows are included. Pick a shorter period for the rest."]);
  } else {
    const { data: page } = await supabase.from("pages").select("id,username").maybeSingle();
    if (!page) return new NextResponse("Not found", { status: 404 });
    const [views, taps] = await Promise.all([
      readAll<Record<string, string | null>>(() => within(supabase.from("page_views").select(cols).eq("page_id", page.id), filters).order("ts", { ascending: false }) as never),
      // by the page the tap came from (like the screen), so a card that was removed or moved still counts its taps
      readAll<Record<string, string | null>>(() => within(supabase.from("clicks").select(cols + ",link_id").eq("page_id", page.id), filters).order("ts", { ascending: false }) as never),
    ]);
    if (views.error || taps.error) return new NextResponse("Could not read your data", { status: 500 });
    const ids = [...new Set(((taps.data ?? []) as { link_id?: string | null }[]).map((r) => r.link_id).filter((x): x is string => !!x))];
    const { data: titles } = ids.length ? await supabase.from("links").select("id,title,destination").in("id", ids.slice(0, 500)) : { data: [] };
    const nameOf = new Map((titles ?? []).map((l) => [l.id as string, (l.title as string) || (l.destination as string)]));
    if (!(views.data ?? []).length && !(taps.data ?? []).length) return backWith("empty");
    body += line(["What", "Date and time (" + tz + ")", "Card", "Country", "City", "Device", "Browser", "System", "Source", "Opened by"]);
    type Row = { ts: string; country: string | null; city: string | null; device: string | null; browser: string | null; os: string | null; referrer: string | null; bio_tag: string | null; via: string | null };
    const all: (Row & { kind: string; card: string })[] = [
      ...((views.data ?? []) as Row[]).map((r) => ({ ...r, kind: "Page view", card: "" })),
      ...((taps.data ?? []) as unknown as (Row & { link_id: string })[]).map((r) => ({ ...r, kind: "Card tap", card: nameOf.get(r.link_id ?? "") ?? "" })),
    ];
    all.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    for (const r of all.slice(0, MAX_ROWS)) body += line([r.kind, when(r.ts, tz), r.card, r.country, r.city, r.device, r.browser, r.os, shortSource(sourceLabel({ tag: r.bio_tag, referrer: r.referrer, via: r.via }, places, "platform")), r.via === "qr" ? "QR code" : "Link"]);
    name = `rink-${String(page.username).replace(/[^a-z0-9_-]/gi, "")}-page-${range ? range + "d" : "all-time"}`;
    if (all.length > MAX_ROWS) body += line(["Note", "Only the newest " + MAX_ROWS.toLocaleString("en-US") + " rows are included. Pick a shorter period for the rest."]);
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
