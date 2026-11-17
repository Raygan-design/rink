import Link from "next/link";
import { ChevronRight, Lock, Trash2 } from "lucide-react";
import { createShortLink, deleteLink, toggleLink } from "@/app/dashboard/actions";
import { CopyButton } from "@/components/CopyButton";
import { Button, Card, Chip, Empty, Field, PageHeader } from "@/components/ui";
import { shortUrl } from "@/lib/brand";
import { requirePage } from "@/lib/session";
import type { LinkRow } from "@/lib/types";
import { fmtNumber, hostOf } from "@/lib/utils";

export const metadata = { title: "Short links" };

type Row = LinkRow & { clicks: { count: number }[] };

export default async function Links({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase } = await requirePage();
  const { data } = await supabase.from("links").select("*, clicks(count)").order("created_at", { ascending: false });
  const links = (data ?? []) as unknown as Row[];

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
        <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
          <ul className="divide-y divide-line">
            {links.map((l) => {
              const expired = l.expires_at && new Date(l.expires_at).getTime() < Date.now();
              const n = l.clicks?.[0]?.count ?? 0;
              return (
                <li key={l.id} className="group relative flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 hover:bg-app">
                  {/* the whole row opens the stats; the buttons below sit above this layer */}
                  <Link href={`/dashboard/analytics/${l.id}`} aria-label={`View stats for ${l.title || hostOf(l.destination)}`} className="absolute inset-0" />
                  <div className="pointer-events-none min-w-0 flex-1 basis-64">
                    <p className="truncate text-sm font-semibold">{l.title || hostOf(l.destination)}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="pointer-events-auto relative z-10"><Chip>{shortUrl(l.slug).replace(/^https?:\/\//, "")}<CopyButton text={shortUrl(l.slug)} className="-my-1 inline-flex rounded p-1 text-accent" /></Chip></span>
                      <span className="truncate text-xs text-muted">{hostOf(l.destination)}</span>
                      {l.password_hash && <Lock size={13} className="text-muted" aria-label="Password protected" />}
                    </div>
                  </div>
                  <div className="pointer-events-none text-right"><p className="font-display text-xl font-bold leading-none">{fmtNumber(n)}</p><p className="text-[11px] text-muted">{n === 1 ? "click" : "clicks"}</p></div>
                  <Chip tone={expired ? "muted" : l.active ? "ok" : "muted"}>{expired ? "Expired" : l.active ? "Active" : "Paused"}</Chip>
                  <div className="relative z-10 flex items-center gap-1">
                    <form action={toggleLink}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="active" value={String(!l.active)} /><button className="rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-subtle">{l.active ? "Pause" : "Resume"}</button></form>
                    <form action={deleteLink}><input type="hidden" name="id" value={l.id} /><button aria-label="Delete link" className="rounded-lg p-1.5 text-danger hover:bg-subtle"><Trash2 size={15} /></button></form>
                  </div>
                  <ChevronRight size={18} className="pointer-events-none text-muted" />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
