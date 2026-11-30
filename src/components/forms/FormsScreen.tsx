import Link from "next/link";
import { Eye, Plus } from "lucide-react";
import { DashPage } from "@/components/dashboard/DashPage";
import { FormRowMenu } from "@/components/forms/FormRowMenu";
import { Illustration } from "@/components/Illustration";
import { PageAlert } from "@/components/PageAlert";
import type { FormListItem } from "@/lib/form-data";
import { BRAND } from "@/lib/brand";
import { plural, shortAgo } from "@/lib/utils";
import { cx } from "@/lib/utils";

const card = "rounded-[20px] border border-line bg-surface";

export function NewFormButton({ demo, label = "New form", className }: { demo?: boolean; label?: string; className?: string }) {
  return (
    <Link href={demo ? "/demo/dash/forms" : "/dashboard/forms/new"}
      className={cx("hit inline-flex items-center justify-center gap-[7px] rounded-[11px] bg-accent px-3.5 py-[9px] text-[13px] font-semibold text-white hover:brightness-95", className)}>
      <Plus size={16} /> {label}
    </Link>
  );
}

/** Forms (Figma G1 first time, G4 list). */
export function FormsScreen({ forms, error, notice, demo }: { forms: FormListItem[]; error?: string; notice?: string; demo?: boolean }) {
  const base = demo ? "/demo/dash/forms" : "/dashboard/forms";
  if (notice) {
    return (
      <DashPage demo={demo} title="Forms" tight>
        <p role="status" className="rounded-2xl bg-[#FFF4D6] p-5 text-sm font-medium text-[#7A5A00]">{notice}</p>
      </DashPage>
    );
  }

  if (forms.length === 0) {
    return (
      <DashPage demo={demo} title="Forms" actions={<NewFormButton demo={demo} />}>
        {error && <PageAlert message={error} className="mb-5" />}
        <div className="grid min-h-[calc(100dvh-56px-68px)] place-items-center md:-mb-12 md:-mt-7 md:min-h-[calc(100dvh-64px)]">
          <section className={cx(card, "flex w-full max-w-[680px] flex-col items-center gap-[18px] px-6 py-10 text-center md:px-12 md:py-11")}>
            <Illustration name="form" className="w-[190px] md:w-[210px]" />
            <h2 className="font-display text-[28px] font-bold leading-9">Ask. Get answers.</h2>
            <p className="max-w-[560px] text-sm leading-[22px] text-muted">Make a form for bookings, orders, a waitlist or feedback. Share the link or put it on your page. The answers land here.</p>
            <ol className="grid w-full items-stretch gap-3 text-left sm:grid-cols-3">
              {[["Pick a template", "Contact, waitlist, orders, bookings, feedback or blank."], ["Share it", "Send the link, or add it to your page as a card."], ["Read the answers", "They arrive in your inbox, with a summary."]].map(([t, d], i) => (
                <li key={t} className="flex h-full flex-col gap-2 rounded-[14px] bg-app p-4">
                  <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">{i + 1}</span>
                  <p className="text-sm font-semibold">{t}</p>
                  <p className="text-xs leading-[17px] text-muted">{d}</p>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <NewFormButton demo={demo} label="Make your first form" className="h-10 rounded-[11px] px-[18px] text-[13px]" />
            </div>
            <p className="text-xs text-muted">The person filling it in does not need an account.</p>
          </section>
        </div>
      </DashPage>
    );
  }

  return (
    <DashPage demo={demo} title="Forms" tight actions={<NewFormButton demo={demo} />} phoneActions={<NewFormButton demo={demo} className="w-full" />}>
      {error && <PageAlert message={error} className="mb-5" />}
      <ul className={cx(card, "overflow-hidden")}>
        {forms.map((f, i) => {
          const url = `${BRAND.siteUrl}/f/${f.slug}`;
          return (
            <li key={f.id} className={cx("relative flex items-center gap-3 px-4 py-3.5 hover:bg-app md:px-5", i > 0 && "border-t border-line")}>
              <Link href={`${base}/${f.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-0.5" aria-label={`Open ${f.title}`}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft font-display text-sm font-bold text-accent">{(f.title || "F").slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{f.title}</span>
                    <span className={cx("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", f.status === "open" ? "bg-ok-soft text-ok-ink" : "bg-subtle text-muted")}>{f.status === "open" ? "Open" : "Closed"}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted">rinkbio.com/f/{f.slug}</span>
                </span>
              </Link>
              <Link href={`${base}/${f.id}/responses`} className="hidden shrink-0 items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-right hover:bg-subtle sm:flex" aria-label={`${f.answers} answers`}>
                <span>
                  <span className="block text-sm font-semibold">{plural(f.answers, "answer")}</span>
                  <span className="block text-xs text-muted">{f.last ? `last ${shortAgo(f.last)} ago` : "none yet"}</span>
                </span>
              </Link>
              {f.unread > 0 && <span aria-label={`${f.unread} new`} className="grid h-[22px] min-w-[22px] shrink-0 place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-white">{f.unread}</span>}
              <FormRowMenu id={f.id} title={f.title} url={url} status={f.status} demo={demo} />
            </li>
          );
        })}
      </ul>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted"><Eye size={14} /> Anyone with a form’s link can fill it in. Close a form to stop answers.</p>
    </DashPage>
  );
}
