import { createShortLink } from "@/app/dashboard/actions";
import { LinksList, type LinkItem } from "@/components/links/LinksList";
import { DashPage } from "@/components/dashboard/DashPage";
import { Button, Card, Empty, Field } from "@/components/ui";
import { LINK_TABS, SectionTabs } from "@/components/dashboard/SectionTabs";
import { shortUrl } from "@/lib/brand";
import { PlanNotice, PlanTag } from "@/components/PlanNotice";
import { clicksThisMonth, fmtLimit, getPlan, PLAN_LIMITS, PLAN_NAME } from "@/lib/plan-limits";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { hostOf } from "@/lib/utils";

export const metadata = { title: "Short links" };

type Row = LinkRow & { clicks: { count: number }[] };

export default async function Links({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, user } = await requirePage();
  const plan = await getPlan(supabase, user.id);
  const limits = PLAN_LIMITS[plan];
  const used = await clicksThisMonth(supabase, user.id);
  const capped = limits.clicks !== null && used >= limits.clicks;
  const { data } = await supabase.from("links").select("*, clicks(count)").order("created_at", { ascending: false });
  const all = (data ?? []) as unknown as Row[];
  // links made for cards on the page come first, then the ones made by hand
  const { data: onPageRows } = await supabase.from("blocks").select("link_id").not("link_id", "is", null);
  const onPage = new Set((onPageRows ?? []).map((r) => r.link_id as string));
  const links = [...all.filter((l) => onPage.has(l.id)), ...all.filter((l) => !onPage.has(l.id))];
  // when was each link last clicked? one query, newest first
  const { data: recent } = await supabase.from("clicks").select("link_id,ts").order("ts", { ascending: false }).limit(3000);
  const last = new Map<string, string>();
  for (const r of recent ?? []) if (!last.has(r.link_id as string)) last.set(r.link_id as string, r.ts as string);
  const reported = links.filter((l) => l.locked && l.disabled_reason === "reported").length;
  const items: LinkItem[] = links.map((l) => ({
    id: l.id, title: l.title || hostOf(l.destination), host: hostOf(l.destination), short: shortUrl(l.slug), slug: l.slug,
    clicks: l.clicks?.[0]?.count ?? 0, active: l.active, expired: !!(l.expires_at && new Date(l.expires_at).getTime() < Date.now()),
    locked: !!l.password_hash, lastClicked: last.get(l.id) ?? null, created: l.created_at,
    onPage: onPage.has(l.id), destination: l.destination,
  }));

  return (
    <DashPage title="Links" sub="Short links that count clicks, and a link for each place you share your page." actions={<SectionTabs items={LINK_TABS("short")} />}>
      {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

      {reported > 0 && (
        <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">
          {reported === 1 ? "One of your links was" : `${reported} of your links were`} paused after reports from several people. Write to support if you think that is a mistake.
        </p>
      )}
      {capped ? (
        <PlanNotice plan={plan} className="mb-5" title={`${fmtLimit(used)} of ${fmtLimit(limits.clicks)} tracked clicks used this month`} bar={{ used, of: limits.clicks ?? 1 }}>
          Your links keep working for everyone. New clicks are not counted until next month, or until you move to a bigger plan.
        </PlanNotice>
      ) : limits.clicks !== null ? (
        <p className="mb-3 text-xs text-muted">{fmtLimit(used)} of {fmtLimit(limits.clicks)} tracked clicks used this month on the {PLAN_NAME[plan]} plan.</p>
      ) : null}

      <Card className="mb-5">
        <form action={createShortLink} className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr]">
            <Field label="Paste a long web address" name="destination" placeholder="https://…" required />
            <Field label="Name (just for you)" name="title" placeholder="Campaign · IG story" />
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold">Custom ending (optional)</span>
              <span className="flex items-center rounded-xl border border-line bg-surface px-3.5 py-3 text-sm">
                <span className="text-muted">/l/</span>
                <input name="slug" placeholder="story-nov" pattern="[A-Za-z0-9_-]{1,40}" className="min-w-0 flex-1 bg-transparent outline-none" />
              </span>
            </label>
          </div>
          <details>
            <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-muted">Expiry and password {!limits.linkProtection && <PlanTag plan="starter" />}</summary>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <Field label="Turn off on" name="expires_at" type="datetime-local" disabled={!limits.linkProtection} hint={limits.linkProtection ? undefined : "Available on Starter and up"} />
              <Field label="Ask for a password" name="password" type="password" autoComplete="new-password" disabled={!limits.linkProtection} hint={limits.linkProtection ? undefined : "Available on Starter and up"} />
            </div>
          </details>
          <Button kind="accent">Shorten</Button>
        </form>
      </Card>

      {links.length === 0 ? (
        <Empty title="No short links yet" body="Paste a web address above. Every link on your page also shows up here." />
      ) : (
        <LinksList links={items} />
      )}
    </DashPage>
  );
}
