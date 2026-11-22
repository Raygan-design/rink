import { DashPage } from "@/components/dashboard/DashPage";
import { LinksExplainer } from "@/components/links/LinksExplainer";
import { LINK_TABS, SectionTabs } from "@/components/dashboard/SectionTabs";
import { CreateLinkForm, LinksList, ShortenSheet, type LinkItem } from "@/components/links/LinksList";
import { PlanNotice } from "@/components/PlanNotice";
import { Empty } from "@/components/ui";
import type { PlanKey } from "@/lib/plan-limits";

/** Links · Short links (Figma D2). */
export function LinksScreen({
  links, host, protection, error, reported = 0, capped, base = "/dashboard", demo,
}: {
  links: LinkItem[]; host: string; protection: boolean; error?: string; reported?: number;
  /** over this month's tracked clicks: links still work, new clicks aren't counted */
  capped?: { plan: PlanKey; title: string; used: number; of: number } | null;
  base?: string; demo?: boolean;
}) {
  return (
    <DashPage demo={demo} title="Links" centre={<SectionTabs items={LINK_TABS("short", base)} />}>
      <div className="flex flex-col gap-4 pb-20 md:pb-0">
        {error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}
        {reported > 0 && (
          <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">
            {reported === 1 ? "One of your links was" : `${reported} of your links were`} paused after reports from several people. Write to support if you think that is a mistake.
          </p>
        )}
        {capped && (
          <PlanNotice plan={capped.plan} title={capped.title} bar={{ used: capped.used, of: capped.of }}>
            Your links keep working for everyone. New clicks are not counted until next month, or until you move to a bigger plan.
          </PlanNotice>
        )}
        <div className="hidden md:block"><LinksExplainer kind="short" base={base} /></div>
        <div className="hidden md:block"><CreateLinkForm host={host} protection={protection} demo={demo} /></div>
        <ShortenSheet host={host} protection={protection} demo={demo} />
        {links.length === 0
          ? <Empty title="No short links yet" body="Paste a web address with the Shorten button. Every link on your page also shows up here." />
          : <LinksList links={links} base={base} demo={demo} />}
      </div>
    </DashPage>
  );
}
