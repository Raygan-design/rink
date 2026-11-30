import Link from "next/link";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { DashPage } from "@/components/dashboard/DashPage";
import { SectionTabs } from "@/components/dashboard/SectionTabs";
import { BRAND } from "@/lib/brand";
import type { ReactNode } from "react";

export type FormTab = "questions" | "responses" | "look" | "share";

export const formTabs = (id: string, on: FormTab, base = "/dashboard/forms", unread = 0) => [
  { href: `${base}/${id}`, label: "Questions", on: on === "questions" },
  { href: `${base}/${id}/responses`, label: <>Responses{unread > 0 && <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-white">{unread}</span>}</>, on: on === "responses" },
  { href: `${base}/${id}?tab=look`, label: "Look", on: on === "look" },
  { href: `${base}/${id}?tab=share`, label: "Share", on: on === "share" },
];

/** The frame of one form's screens: its name with a way back to Forms, the four tabs, and a link to the live form. */
export function FormPage({ id, slug, title, on, unread, demo, wide, children }: {
  id: string; slug: string; title: string; on: FormTab; unread?: number; demo?: boolean; wide?: boolean; children: ReactNode;
}) {
  const base = demo ? "/demo/dash/forms" : "/dashboard/forms";
  return (
    <DashPage demo={demo} tight max={wide ? "max-w-[1680px]" : "max-w-[1180px]"}
      title={<><Link href={base} className="mr-3 flex shrink-0 items-center gap-1 font-sans text-[13px] font-medium text-muted hover:text-ink"><ChevronLeft size={16} /> Forms</Link><span className="truncate">{title}</span></>}
      centre={<SectionTabs items={formTabs(id, on, base, unread)} />}
      actions={<a href={`${BRAND.siteUrl}/f/${slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app"><ExternalLink size={14} /> View form</a>}>
      {children}
    </DashPage>
  );
}
