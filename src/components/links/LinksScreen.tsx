import { DashPage } from "@/components/dashboard/DashPage";
import { PageAlert } from "@/components/PageAlert";
import { CreateLinkForm, LinksList, ShortenSheet, type LinkItem } from "@/components/links/LinksList";
import { NewLinkCard } from "@/components/links/NewLinkCard";
import { Illustration } from "@/components/Illustration";
import { Copy, Link2 } from "lucide-react";

/** Link shortener (Figma D2). */
export function LinksScreen({
  links, host, protection, error, reported = 0, base = "/dashboard", demo, fresh, cappedAt,
}: {
  /** set when the list was cut at this many links */
  cappedAt?: number;
  links: LinkItem[]; host: string; protection: boolean; error?: string; reported?: number;
  /** the link that was just made: shown at the top with a Copy button */
  fresh?: LinkItem | null;
  base?: string; demo?: boolean;
}) {
  return (
    <DashPage demo={demo} title="Link shortener" sub={<>Turn any long link into a short one, like <a href="/" className="font-semibold text-ink underline-offset-2 hover:underline">rinkbio.com/l/3uegqv</a>. Give it a name, share it anywhere, then tap it to see every click: when, where from and on what.</>}>
      <div className="flex flex-col gap-4 pb-20 md:pb-0">
        {error && <PageAlert message={error} />}
        {reported > 0 && (
          <PageAlert param="reported" message={`${reported === 1 ? "One of your links was" : `${reported} of your links were`} paused after reports from several people. Write to support if you think that is a mistake.`} />
        )}
        {/* a phone with nothing yet shows the whole form on the page (Figma "Phone · nothing yet"); otherwise it opens from the bottom button */}
        <div className={links.length === 0 ? undefined : "hidden md:block"}><CreateLinkForm host={host} protection={protection} demo={demo} /></div>
        {fresh && <NewLinkCard key={fresh.id} short={fresh.short} />}
        {links.length > 0 && <ShortenSheet host={host} protection={protection} demo={demo} />}
        {links.length === 0
          ? <FirstLink host={host} />
          : <LinksList links={links} base={base} demo={demo} freshId={fresh?.id} />}
        {cappedAt !== undefined && <p role="status" className="px-1 text-center text-[13px] text-muted">Showing your newest {cappedAt.toLocaleString("en-US")} links. Delete ones you no longer use to see older ones.</p>}
      </div>
    </DashPage>
  );
}

/** Nothing shortened yet (Figma "Links · Short links · nothing yet"): a drawing, one sentence, and a ghost of the card you will get. */
function FirstLink({ host }: { host: string }) {
  return (
    <section className="flex flex-col items-center rounded-[20px] border border-line bg-surface px-5 py-12 text-center md:min-h-[600px] md:justify-center md:py-16">
      <Illustration name="links" className="w-[190px] md:w-[240px]" />
      <h2 className="mt-4 font-display text-[22px] font-bold leading-tight md:text-2xl">Shorten your first link</h2>
      <p className="mt-2 max-w-[520px] text-sm leading-[21px] text-muted">
        Paste any long link above and you get a short one to share. Later, tap any link here to see its clicks: when, where from and on what.
      </p>
      <div aria-hidden className="mt-5 flex w-full max-w-[420px] items-center gap-3 rounded-xl border border-dashed border-line bg-app px-3.5 py-3 text-left">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted"><Link2 size={16} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Your short link will show up here</span>
          <span className="block truncate text-xs text-muted/70">{host}/l/your-link</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted/60"><Copy size={13} /> Copy</span>
      </div>
      <p className="mt-3 text-xs text-muted">Ready to copy the moment you press Shorten.</p>
    </section>
  );
}
