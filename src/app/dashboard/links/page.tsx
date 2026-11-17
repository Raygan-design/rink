import { createShortLink } from "@/app/dashboard/actions";
import { LinksList, type LinkItem } from "@/components/links/LinksList";
import { Button, Card, Empty, Field, PageHeader } from "@/components/ui";
import { shortUrl } from "@/lib/brand";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { hostOf } from "@/lib/utils";

export const metadata = { title: "Short links" };

type Row = LinkRow & { clicks: { count: number }[] };

export default async function Links({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase } = await requirePage();
  const { data } = await supabase.from("links").select("*, clicks(count)").order("created_at", { ascending: false });
  const links = (data ?? []) as unknown as Row[];
  // when was each link last clicked? one query, newest first
  const { data: recent } = await supabase.from("clicks").select("link_id,ts").order("ts", { ascending: false }).limit(3000);
  const last = new Map<string, string>();
  for (const r of recent ?? []) if (!last.has(r.link_id as string)) last.set(r.link_id as string, r.ts as string);
  const items: LinkItem[] = links.map((l) => ({
    id: l.id, title: l.title || hostOf(l.destination), host: hostOf(l.destination), short: shortUrl(l.slug), slug: l.slug,
    clicks: l.clicks?.[0]?.count ?? 0, active: l.active, expired: !!(l.expires_at && new Date(l.expires_at).getTime() < Date.now()),
    locked: !!l.password_hash, lastClicked: last.get(l.id) ?? null, created: l.created_at,
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Short links" sub="Shorten any web address and see every click. Tap a link to see its stats." />
      {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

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
            <summary className="cursor-pointer text-xs font-semibold text-muted">Expiry and password</summary>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <Field label="Turn off on" name="expires_at" type="datetime-local" />
              <Field label="Ask for a password" name="password" type="password" autoComplete="new-password" />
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
    </div>
  );
}
