import { Trash2 } from "lucide-react";
import { createBioLink, deleteBioLink } from "@/app/dashboard/actions";
import { CopyButton } from "@/components/CopyButton";
import { Button, Card, Empty, Field, PageHeader, Select } from "@/components/ui";
import { pct } from "@/lib/analytics";
import { pageUrl } from "@/lib/brand";
import { PLATFORMS } from "@/lib/presets";
import { loadEvents } from "@/lib/queries";
import { requirePage } from "@/lib/session";
import { fmtNumber } from "@/lib/utils";

export const metadata = { title: "Bio links" };

interface Bio { id: string; platform: string; label: string; tag: string }

export default async function BioLinks({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, page } = await requirePage();
  const { data } = await supabase.from("bio_links").select("*").eq("page_id", page.id).order("created_at");
  const bios = (data ?? []) as Bio[];
  const { clicks, views } = await loadEvents(supabase, 30);

  const count = (rows: { bio_tag: string | null }[], tag: string | null) => rows.filter((r) => r.bio_tag === tag).length;
  const tagged = new Set(bios.map((b) => b.tag));
  const untaggedViews = views.filter((r) => !r.bio_tag || !tagged.has(r.bio_tag)).length;
  const untaggedClicks = clicks.filter((r) => !r.bio_tag || !tagged.has(r.bio_tag)).length;
  const maxViews = Math.max(1, untaggedViews, ...bios.map((b) => count(views, b.tag)));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Bio links" sub="Put a different link in each place you share. We tell you which one brings people in." />
      {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

      <div className="mb-5 grid gap-3 md:grid-cols-3">
        {[["1", "Pick where you share", "Instagram bio, TikTok, YouTube, WhatsApp status, email signature…"], ["2", "Copy its own link", `Each place gets a tagged link, like ${pageUrl(page.username, "ig").replace(/^https?:\/\//, "")}`], ["3", "See what it brings", "Visits, link clicks and click rate for every place, side by side"]].map(([n, t, d]) => (
          <div key={n} className="flex gap-3.5 rounded-[18px] bg-accent-soft p-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-white">{n}</span>
            <div><p className="text-sm font-semibold">{t}</p><p className="mt-0.5 text-xs text-muted">{d}</p></div>
          </div>
        ))}
      </div>

      <Card title="Add a place" className="mb-5">
        <form action={createBioLink} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Select label="Where will you put it?" name="platform" defaultValue="instagram">
            {PLATFORMS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </Select>
          <Field label="Name (optional)" name="label" placeholder="Instagram story" />
          <Button kind="accent">Create bio link</Button>
        </form>
      </Card>

      <Card title="Your bio links" sub="Last 30 days">
        {bios.length === 0 ? (
          <Empty title="No bio links yet" body="Add one above, then paste its link where you share your page." />
        ) : (
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="text-xs text-muted"><th className="px-2 py-2 font-medium">Where</th><th className="px-2 font-medium">Your link</th><th className="px-2 text-right font-medium">Visits</th><th className="px-2 text-right font-medium">Link clicks</th><th className="px-2 text-right font-medium">Click rate</th><th className="px-2" /></tr></thead>
              <tbody className="divide-y divide-line">
                {bios.map((b) => {
                  const p = PLATFORMS.find((x) => x.key === b.platform) ?? PLATFORMS[PLATFORMS.length - 1];
                  const v = count(views, b.tag), c = count(clicks, b.tag), url = pageUrl(page.username, b.tag);
                  return (
                    <tr key={b.id}>
                      <td className="px-2 py-3.5"><span className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-[10px] text-xs font-bold text-white" style={{ background: p.color }}>{p.abbr}</span><span className="font-semibold">{b.label}</span></span></td>
                      <td className="px-2"><span className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">{url.replace(/^https?:\/\//, "")}<CopyButton text={url} className="inline-flex rounded p-1" /></span></td>
                      <td className="px-2 text-right"><span className="font-bold">{fmtNumber(v)}</span><span className="ml-2 inline-block h-1.5 w-16 rounded-full bg-subtle align-middle"><i className="block h-full rounded-full bg-accent" style={{ width: `${(v / maxViews) * 100}%` }} /></span></td>
                      <td className="px-2 text-right">{fmtNumber(c)}</td>
                      <td className="px-2 text-right">{v ? `${pct(c, v)}%` : "—"}</td>
                      <td className="px-2 text-right"><form action={deleteBioLink}><input type="hidden" name="id" value={b.id} /><button aria-label="Delete bio link" className="rounded-lg p-1.5 text-danger hover:bg-subtle"><Trash2 size={15} /></button></form></td>
                    </tr>
                  );
                })}
                <tr className="text-muted">
                  <td className="px-2 py-3.5"><span className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#B9B6A8] text-xs font-bold text-white">?</span><span className="font-semibold text-ink">Everything else</span></span></td>
                  <td className="px-2 text-xs">No tag, guessed from the referrer</td>
                  <td className="px-2 text-right font-bold text-ink">{fmtNumber(untaggedViews)}</td>
                  <td className="px-2 text-right">{fmtNumber(untaggedClicks)}</td>
                  <td className="px-2 text-right">{untaggedViews ? `${pct(untaggedClicks, untaggedViews)}%` : "—"}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
